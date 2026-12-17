// Local UI exercise. The only images are synthetic fixtures, and all model
// requests are intercepted. Also validate the actual browser JPEG at the API.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const transcription='设实数 $x>0$，证明 $x^2>0$。'
const proof={verdict:'proof',transcription,title:'正数的平方',subject:'代数',steps:[
  {id:1,type:'hypothesis',title:'假设',text:'$x>0$。',from:[]},
  {id:2,type:'conclusion',title:'正数相乘',text:'$x^2=x\\cdot x>0$。',from:[1]}
]}
async function check(browser,url){
  const {payload}=await import('./server/provider.mjs')
  const page=await browser.newPage({viewport:{width:1366,height:820}})
  page.setDefaultTimeout(8000)
  const errors=[],calls=[],queue=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
    const req=route.request(),to=new URL(req.url())
    if(to.origin===url.origin){
      if(req.method()==='GET'&&to.pathname==='/api/prooflab/status')
        return route.fulfill({json:{enabled:true,model:'deepseek-flash',vision:true}})
      if(req.method()==='GET'&&!to.pathname.startsWith('/api/'))return route.continue()
      if(req.method()==='POST'&&to.pathname==='/api/prooflab/prove'){
        calls.push(req.postDataJSON())
        if(queue.length)return route.fulfill({json:queue.shift()})
      }
    }
    errors.push('Unexpected '+req.method()+' '+to.pathname)
    return route.abort()
  })
  const $=selector=>page.locator(selector)
  const click=key=>$('[data-act="'+key+'"]:visible').first().click()
  const input=$('#pl-input'),preview=$('#pl-photo-preview')
  const choose=$('[data-photo=choose]'),camera=$('[data-photo=camera]')
  const remove=$('[data-photo=remove]')
  async function select(button,photo){
    const [dialog]=await Promise.all([page.waitForEvent('filechooser'),button.click()])
    assert.equal(dialog.isMultiple(),false)
    assert.equal(await dialog.element().getAttribute('accept'),'image/*')
    assert.equal(await dialog.element().getAttribute('capture'),button===camera?'environment':null)
    await dialog.setFiles(photo)
  }
  async function ready(){
    await preview.waitFor()
    const size=await preview.evaluate(async el=>{
      await el.decode()
      return [el.naturalWidth,el.naturalHeight]
    })
    assert.deepEqual(size,[2048,512])
  }
  function submitted(note='',given=''){
    assert.equal(calls.length,1)
    const request=calls.pop()
    assert.equal(request.problem,note)
    assert.equal(request.given,given)
    assert.equal(request.section,undefined)
    assert.match(request.image,/^data:image\/jpeg;base64,/)
    assert(Buffer.from(request.image.split(',')[1],'base64').length<=1024*1024)
    assert(!JSON.stringify(request).includes('private-test-name'))
    const blocks=payload(request,false).messages.at(-1).content
    assert.equal(blocks[1].image_url.url,request.image)
  }
  try{
    url.searchParams.set('lang','zh')
    await page.goto(url.href)
    await choose.waitFor()
    const base64=await page.evaluate(()=>{
      const canvas=document.createElement('canvas')
      canvas.width=2560;canvas.height=640
      const g=canvas.getContext('2d')
      g.font='130px serif'
      g.fillText('x > 0   ⇒   x² > 0',100,340)
      return canvas.toDataURL('image/png').split(',')[1]
    })
    const photo={name:'private-test-name.png',mimeType:'image/png',buffer:Buffer.from(base64,'base64')}
    await select(choose,{...photo,buffer:Buffer.from('corrupt')})
    await $('#pl-photo-status.pp-error').waitFor()
    assert(!await preview.isVisible())
    await select(choose,photo)
    await ready()
    const zoom=$('[data-photo=zoom]')
    await zoom.click()
    assert.equal(await zoom.getAttribute('aria-expanded'),'true')
    await remove.click()
    assert(!await preview.isVisible())
    // Paste and drop are equivalent to choosing the image. Neither sends it.
    for(const kind of ['paste','drop']){
      await input.evaluate((el,{kind,base64})=>{
        const data=new DataTransfer()
        const bytes=Uint8Array.from(atob(base64),ch=>ch.charCodeAt(0))
        data.items.add(new File([bytes],'paste.png',{type:'image/png'}))
        const event=kind==='paste'?new ClipboardEvent(kind,{clipboardData:data,bubbles:true}):
          new DragEvent(kind,{dataTransfer:data,bubbles:true})
        el.dispatchEvent(event)
      },{kind,base64})
      await ready()
      if(kind==='paste')await remove.click()
    }
    assert.equal(calls.length,0)
    queue.push(proof)
    await click('start')
    await $('#pl-canvas .pfc-node.pfc-type-conclusion').waitFor()
    submitted()
    assert.match(await $('#pl-left').innerText(),/设实数/)
    assert.match(await $('#pl-canvas').textContent(),/正数相乘/)
    const projects=await page.evaluate(()=>window.ProofCore.storage()('getAll'))
    assert.equal(projects.length,1)
    assert.match(JSON.stringify(projects),/设实数/)
    assert.doesNotMatch(JSON.stringify(projects),/data:image|base64|private-test-name/)
    await click('photoEdit')
    await choose.waitFor()
    assert.equal(await input.inputValue(),transcription)
    assert(!await preview.isVisible())

    // Preserve typed context without splitting a photo into separate calls.
    const note='(1) 写出已知条件。\n(2) 给出证明。',given='使用实数的性质。'
    await input.fill(note)
    await $('.pl-given summary').click()
    await $('#pl-given').fill(given)
    await select(choose,photo)
    await ready()
    queue.push({verdict:'explanation',transcription,message:'正数的乘积为正。'})
    await click('start')
    await $('dialog[open] [data-act=photoEdit]').waitFor()
    submitted(note,given)
    assert.match(await $('dialog').innerText(),/设实数/)
    await click('photoEdit')
    assert((await input.inputValue()).includes(transcription))
    assert((await input.inputValue()).includes(note))
    assert.equal(await $('#pl-given').inputValue(),given)
    assert(!await preview.isVisible())

    // An unreadable photo must never yield a local solution for the note alone.
    await $('#pl-given').fill('')
    await input.fill('证明 √13 是无理数')
    await select(choose,photo)
    await ready()
    queue.push({verdict:'unresolved',message:'字迹模糊，请重新拍摄。',transcription:''})
    await click('start')
    await $('dialog[open]').filter({hasText:'字迹模糊'}).waitFor()
    submitted('证明 √13 是无理数')
    await click('close')
    await ready()
    await remove.click()
    await input.fill('')

    const original='证明每个实数的平方都为正。'
    await select(choose,photo)
    await ready()
    queue.push({verdict:'counterexample',transcription:original,message:'取 $x=0$，则 $x^2=0$。',
      correction:{change:'把正改为非负。',statement:'实数的平方非负。',proof:'若为零则显然，否则两个同号数相乘为正。'}})
    await click('start')
    await $('dialog [data-act=viewRepair]').waitFor()
    submitted()
    assert((await $('dialog').innerText()).includes(original))
    await click('viewRepair')
    await $('#pl-canvas .pfc-node.pfc-type-conclusion').waitFor()
    assert.doesNotMatch(JSON.stringify(await page.evaluate(()=>window.ProofCore.storage()('getAll'))),/data:image|base64/)
    await click('photoEdit')
    assert.equal(await input.inputValue(),original)
    await input.fill('')

    await page.setViewportSize({width:375,height:812})
    const labels={zh:['从相册选择','拍照'],en:['Photos','Camera'],ja:['写真を選択','撮影']}
    for(const [lang,[gallery,take]] of Object.entries(labels)){
      await page.selectOption('.lang-select',lang)
      await choose.waitFor()
      assert.equal((await choose.innerText()).trim(),gallery)
      assert.equal((await camera.innerText()).trim(),take)
      for(const button of [choose,camera]){
        await select(button,photo)
        await ready()
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
        await remove.click()
      }
    }
    assert.equal(calls.length,0)
    assert.equal(queue.length,0)
    assert.deepEqual(errors,[])
    console.log('Photo upload, JPEG, solving, OCR correction, gallery and camera controls passed.')
  }finally{await page.close()}
}

;(async()=>{
  const url=new URL(process.env.PROOFLAB_URL)
  assert.equal(url.hostname,'127.0.0.1')
  const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,headless:true})
  try{await check(browser,url)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})

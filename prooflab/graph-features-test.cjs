// Run via test-ui.cjs. All AI responses are fixtures, including on file://.
const assert=require('node:assert/strict')
const {readFile,writeFile}=require('node:fs/promises')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')

const manifold='设M是一个联通拓扑流行，证明任何两点p，q之间一定存在autohomeo满足f(p)=q'
const integral='如果 f 在从0到1上的导函数连续的，它在0到1上积分是0，那么证明存在一个0到1之间的数，使得0到C的积分也是0。'

// Decode the actual downloaded file. Checking the PNG signature alone would
// let exports containing an empty canvas or just the header pass.
async function inspect(page,bytes){
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
  const image=await page.evaluate(async base64=>{
    const png=Uint8Array.from(atob(base64),c=>c.charCodeAt(0))
    const bitmap=await createImageBitmap(new Blob([png],{type:'image/png'}))
    const {width,height}=bitmap
    const canvas=document.createElement('canvas')
    canvas.width=128
    canvas.height=192
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='white'
    ctx.fillRect(0,0,128,192)
    ctx.drawImage(bitmap,0,0,128,192)
    bitmap.close()
    const data=ctx.getImageData(0,0,128,192).data
    const samples=[]
    for(let i=0;i<data.length;i+=4)samples.push((data[i]+data[i+1]+data[i+2])/3)
    return {width,height,samples}
  },bytes.toString('base64'))
  const third=image.samples.length/3
  for(let i=0;i<3;i++){
    const band=image.samples.slice(i*third,(i+1)*third)
    assert(band.filter(x=>Math.abs(x-image.samples[0])>32).length>15,'Missing ink in band '+i)
  }
  return image
}

async function check(browser,url){
  const online=new URL(url).protocol==='http:'
  const page=await browser.newPage({viewport:{width:1366,height:820},acceptDownloads:true})
  const calls=[],replies=[],errors=[]
  page.setDefaultTimeout(8000)
  page.on('pageerror',err=>errors.push(err.message))
  await page.route('**/*',route=>{
    const req=route.request(),target=new URL(req.url())
    if(target.pathname==='/api/prooflab/status'&&req.method()==='GET'){
      return route.fulfill({json:{enabled:online,model:'deepseek-flash'},headers:{'Access-Control-Allow-Origin':'*'}})
    }
    if(target.origin===new URL(url).origin){
      if(req.method()==='GET'&&!target.pathname.startsWith('/api/'))return route.continue()
      if(online&&req.method()==='POST'&&target.pathname==='/api/prooflab/prove'){
        calls.push(req.postDataJSON())
        if(replies.length)return route.fulfill({json:replies.shift()})
      }
    }
    errors.push('Unexpected request '+req.method()+' '+target.pathname)
    return route.abort()
  })
  const $=selector=>page.locator(selector)
  const act=key=>$('[data-act="'+key+'"]:visible').first()
  const click=key=>act(key).click()
  async function ask(problem){
    await $('#pl-input').fill(problem)
    await click('start')
  }
  async function graph(label){
    await act('viewRepair').waitFor()
    assert.match(await act('viewRepair').innerText(),label)
    const count=calls.length
    await click('viewRepair')
    await $('#pl-canvas .pfc-type-conclusion').first().waitFor()
    assert.equal(await $('dialog[open]').count(),0)
    assert(await $('#pl-canvas .pfc-node').count()>=2)
    assert(await $('#pl-canvas .pfc-stroke').count()>0)
    assert.equal(await $('.katex-error').count(),0)
    assert.equal(calls.length,count,'Opening a graph must not ask AI to regenerate it')
  }
  async function png(label,sample=false){
    await click('export')
    assert.match(await act('png').innerText(),label)
    const [file]=await Promise.all([page.waitForEvent('download',{timeout:20000}),click('png')])
    assert.match(file.suggestedFilename(),/\.png$/i)
    const bytes=await readFile(await file.path())
    if(sample&&process.env.PROOFLAB_PNG_SAMPLE)await writeFile(process.env.PROOFLAB_PNG_SAMPLE,bytes)
    if(await $('dialog[open]').count())await click('close')
    return inspect(page,bytes)
  }
  try{
    await page.goto(url+'?lang=zh')
    await ask(manifold)
    await graph(/逻辑链/)
    assert.match(await $('#pl-left').innerText(),/无边界/)
    await page.evaluate(()=>document.fonts.ready.then(()=>true))
    const original=await png(/逻辑链.*PNG/,online)
    assert(original.width>=300&&original.height>=700)
    const transform=()=>$('#pl-canvas .pfc-world').evaluate(el=>el.style.transform)
    const before=await transform()
    for(let i=0;i<3;i++)await $('#pl-canvas .pfc-plus').click()
    const zoomed=await transform()
    assert.notEqual(zoomed,before)
    const box=await $('#pl-canvas .pfc-root').boundingBox()
    await page.mouse.move(box.x+60,box.y+90)
    await page.mouse.down({button:'middle'})
    await page.mouse.move(box.x+220,box.y+280,{steps:6})
    await page.mouse.up({button:'middle'})
    const panned=await transform()
    assert.notEqual(panned,zoomed)
    const moved=await png(/PNG/)
    assert.equal(await transform(),panned,'Export changed the interactive view')
    assert.equal(moved.width,original.width)
    assert.equal(moved.height,original.height)
    const delta=moved.samples.reduce((sum,n,i)=>sum+Math.abs(n-original.samples[i]),0)
    assert(delta/moved.samples.length<2.5,'The image changed after pan or zoom')
    await click('home')
    await ask(integral)
    await graph(/逻辑链/)
    await click('whole')
    assert.match(await $('dialog').innerText(),/介值定理/)
    await click('close')
    await click('home')
    assert.equal(calls.length,0)

    if(online){
      const pair='设 $x$ 为实数。\n(1) 求零的平方。\n(2) 证明若 $x^2=1$ 则 $x=1$。'
      replies.push({verdict:'explanation',message:'零的平方为零。'},{
        verdict:'counterexample',message:'取 $x=-1$，平方为一，但结论不成立。',
        correction:{statement:'若非负实数 $x$ 满足 $x^2=1$，则 $x=1$。',change:'补充非负条件。',
          proof:'将等式因式分解，得 $(x-1)(x+1)=0$。\n\n第二个因子严格为正，故 $x=1$。'}
      })
      await ask(pair)
      await $('[data-part="1"][data-state=done]').waitFor()
      assert.deepEqual(calls.map(x=>x.section.id),['(1)','(2)'])
      assert.equal(await $('.pl-part-view [data-act=viewRepair]').count(),1)
      await $('[data-part="1"]').click()
      await graph(/逻辑链/)
      assert.match(await $('#pl-left').innerText(),/非负实数/)
      assert.match(await $('#pl-canvas').textContent(),/第二个因子/)
      await click('returnParts')
      await $('[data-part="-1"]').click()
      assert.match(await $('dialog').innerText(),/零的平方为零[\s\S]*第二个因子/)
      await click('close')
      if(await act('home').isVisible())await click('home')
      assert.equal(calls.length,2)

      await page.selectOption('.lang-select','en')
      replies.push({verdict:'counterexample',message:'Take $x=-1$.',
        correction:{statement:'Every positive real number has a positive reciprocal.',
          change:'Require positivity.',proof:'Let $x>0$.\n\nDivide both sides of $1>0$ by $x$.\n\nThe reciprocal $1/x$ is positive.'}})
      await ask('Prove that every nonzero real number has a positive reciprocal.')
      await graph(/corrected proof graph/i)
      assert.match(await $('#pl-left').innerText(),/Every positive real number/)
      assert.match(await $('#pl-canvas').textContent(),/The reciprocal/)
      await png(/proof graph.*PNG/i)
      await click('home')
      await page.selectOption('.lang-select','ja')
      await page.setViewportSize({width:375,height:800})
      replies.push({verdict:'counterexample',message:'$n=3$ とする。\n\nこの整数は奇数である。'})
      await ask('すべての整数は偶数であることを示せ。')
      await graph(/反例の論理図/)
      assert.match(await $('#pl-canvas').textContent(),/奇数/)
      await png(/証明図.*PNG/)
      assert.deepEqual(calls.map(x=>x.language),['zh','zh','en','ja'])
      assert.equal(replies.length,0)
    }
    assert.deepEqual(errors,[])
    console.log('Proof graph images and correction links passed for '+new URL(url).protocol)
  }finally{await page.close()}
}

;(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,headless:true})
  try{
    await check(browser,pathToFileURL(resolve(__dirname,'../index.html')).href)
    if(process.env.PROOFLAB_URL)await check(browser,process.env.PROOFLAB_URL)
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})

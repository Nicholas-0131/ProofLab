// Run via test-ui.cjs, or directly for file://. Only status checks are mocked.
const assert=require('node:assert/strict')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')

const labels={
  zh:['练习教程','添加推论','连接到目标','标为已完成','检查结构','用这道题练习'],
  en:['Practice tutorial','Add consequence','Link to goal','Mark complete','Check structure','Try this example'],
  ja:['練習ガイド','推論を追加','目標に接続','完了にする','構造を確認','この問題で練習する']
}
const desktop={width:1366,height:820},mobile={width:375,height:812}
async function check(browser,entry,lang,sample){
  // A new browser context gives each language its own first visit.
  const page=await browser.newPage({viewport:desktop})
  const errors=[]
  page.setDefaultTimeout(8000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
    const req=route.request(),url=new URL(req.url())
    if(req.method()==='GET'&&url.pathname==='/api/prooflab/status'){
      return route.fulfill({json:{enabled:entry.protocol==='http:',model:'deepseek-flash'},
        headers:{'Access-Control-Allow-Origin':'*'}})
    }
    if(req.method()==='GET'&&url.origin===entry.origin&&!url.pathname.startsWith('/api/'))return route.continue()
    errors.push(req.method()+' '+url.pathname)
    return route.abort()
  })
  const $=selector=>page.locator(selector)
  const guide=$('[data-id=guide]'),tour=$('dialog[open] .pl-tour')
  const next=tour.locator('[data-tour-next]')
  const draft='$(u+1)^2>1$',given='$u>0$'
  async function step(i){
    await $('dialog[open] .pl-tour[data-step="'+i+'"]').waitFor()
    assert.equal(await $('#dialog-title').innerText(),labels[lang][0])
    const button=i===4?tour.locator('[data-tour-try]'):next
    assert.equal((await button.innerText()).trim(),labels[lang][i+1])
    assert.equal(await tour.locator('.pt-joined').count(),Math.min(i,2))
    assert.equal(await tour.locator('.pt-blank').count(),i===0?1:0)
    assert.equal(await tour.locator('.katex-error').count(),0)
    if(page.viewportSize().width===mobile.width){
      await page.evaluate(()=>document.fonts.ready.then(()=>true))
      const overflow=await page.evaluate(()=>[document.documentElement,document.querySelector('dialog'),
        document.querySelector('.pl-body'),document.querySelector('.pl-tour'),document.querySelector('.pt-actions')]
        .filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className||el.tagName))
      assert.deepEqual(overflow,[],lang+' mobile step '+i+' has horizontal overflow')
    }
  }
  async function unchanged(){
    await $('dialog[open]').waitFor({state:'detached'})
    assert.equal(await guide.getAttribute('aria-pressed'),'true')
    assert.equal(await $('#pl-input').inputValue(),draft)
    assert.equal(await $('#pl-given').inputValue(),given)
    assert.equal(await $('.pfc-node').count(),0)
  }
  async function exercise(){
    await $('#pl-canvas .pfc-type-goal .pfc-pending').waitFor()
    assert.equal(await $('dialog[open]').count(),0)
    assert.equal(await $('#pl-canvas .pfc-node').count(),2)
    assert.equal(await $('#pl-canvas .pfc-stroke').count(),0)
    assert.equal(await $('.pfc-chosen.pfc-type-hypothesis annotation').textContent(),'x>2')
    assert.equal(await $('.pfc-type-goal annotation').textContent(),'(x-2)^2>0')
  }
  try{
    const url=new URL(entry)
    url.searchParams.set('lang',lang)
    await page.goto(url.href)
    await $('#pl-input').fill(draft)
    await $('.pl-given summary').click()
    await $('#pl-given').fill(given)
    await guide.click()
    await step(0)
    if(sample)await page.screenshot({path:sample})
    await $('dialog .pl-bar [data-act=close]').click()
    await unchanged()
    await $('[data-id=tree]').click()
    await guide.click()
    await unchanged()
    const reopen=$('#pl-help [data-act=tutorial]')
    await reopen.click()
    await step(0)
    await next.click()
    await step(1)
    await tour.locator('[data-tour-back]').click()
    await step(0)
    await page.keyboard.press('Escape')
    await unchanged()

    await page.setViewportSize(mobile)
    await reopen.click()
    for(let i=0;i<4;i++){
      await step(i)
      if(sample&&i===2)await page.screenshot({path:sample.replace(/\.png$/i,'-mobile.png')})
      await next.click()
    }
    await step(4)
    await tour.locator('[data-tour-try]').click()
    await exercise()
    await $('#pl-mobile [data-act=tutorial]').click()
    await step(0)
    await page.keyboard.press('Escape')
    await exercise()
    await page.setViewportSize(desktop)
    await $('#pl-left [data-act=tutorial]').click()
    await step(0)
    await $('dialog .pl-bar [data-act=close]').click()
    await exercise()
    // Carry out the same four actions on the real canvas, including offline hints.
    const small=entry.protocol==='http:'
    if(small){
      await page.setViewportSize(mobile)
      await $('#pl-mobile [data-act=right]').click()
    }
    await $('#pl-right [data-act=forward]').click()
    await $('#pl-statement').fill('$x-2>0$')
    await $('#pl-form button[type=submit]').click()
    if(small)await $('#pl-mobile [data-act=right]').click()
    await $('#pl-right [data-act=connect]').click()
    assert.equal(await $('#pl-canvas .pfc-stroke').count(),2)
    for(let n=1;n<=4;n++){
      await $('#pl-right [data-act=hint]').click()
      assert.equal(await $('.pl-hints details').count(),n)
    }
    await $('#pl-right [data-act=hint]').click()
    await $('dialog[open] .pl-list').waitFor()
    assert.equal(await $('dialog .pl-list li').count(),3)
    assert.equal(await $('dialog .katex-error').count(),0)
    await page.keyboard.press('Escape')
    await $('#pl-right [data-act=done]').click()
    await $('#pl-tools [data-act=check]').click()
    const success={zh:'未发现结构缺口',en:'No structural gaps found',ja:'構造上の不足は見つかりません'}
    assert.equal(await $('dialog[open] .pl-body strong').innerText(),success[lang])
    await page.keyboard.press('Escape')
    await $('[data-act=home]').click()
    await unchanged()
    // Check persistence across a new page load, separately from the in-memory flag.
    await page.reload()
    await guide.click()
    await reopen.waitFor()
    assert.equal(await $('dialog[open]').count(),0,'Tour should not reopen after reload')
    assert.deepEqual(errors,[])
    console.log('Practice tour passed for '+lang+' on '+entry.protocol)
  }finally{await page.close()}
}

;(async()=>{
  const entries=[pathToFileURL(resolve(__dirname,'../index.html'))]
  if(process.env.PROOFLAB_URL){
    const url=new URL(process.env.PROOFLAB_URL)
    assert(['localhost','127.0.0.1','[::1]'].includes(url.hostname),'Use a local ProofLab URL')
    entries.push(url)
  }
  const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,headless:true})
  try{
    const sample=process.env.PROOFLAB_TOUR_SAMPLE
    for(const entry of entries)for(const lang of Object.keys(labels)){
      await check(browser,entry,lang,entry===entries[0]&&lang==='zh'&&/\.png$/i.test(sample)?sample:null)
    }
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})

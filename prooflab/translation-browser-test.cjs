// Reproduce changing the UI language after solving a problem in Japanese.
// All scripts and fonts come from disk. No requests leave this fixture.
const assert=require('node:assert/strict')
const {resolve}=require('node:path')
const {chromium}=require('playwright')
const site='http://127.0.0.1:42302'
const problem='任意の実数 $\\alpha$ に対して $1^\\alpha=1$ を示せ。'
const proof={verdict:'proof',title:'実数乗の計算',subject:'実解析',steps:[
  {id:1,type:'definition',title:'実数乗の定義',text:'正の実数では $b^\\alpha=\\exp(\\alpha\\log b)$ である。',from:[]},
  {id:2,type:'deduction',title:'自然対数を求める',text:'逆関数の性質より $\\log 1=0$ が分かる。',
    detail:'指数関数は単射である。',from:[1]},
  {id:3,type:'conclusion',title:'等式を得る',text:'したがって $1^\\alpha=1$ が成り立つ。',from:[1,2]}
]}
const terms=[
  ['実数乗の計算','计算实数次幂','Evaluating a real power'],
  ['実解析','实分析','Real analysis'],
  ['実数乗の定義','实数次幂的定义','Definition of a real power'],
  ['正の実数では','对正实数','For a positive real number'],
  ['である。','。','.'],
  ['自然対数を求める','计算自然对数','Compute the natural logarithm'],
  ['逆関数の性質より','由反函数的性质','By the inverse function property'],
  ['が分かる。','可知。','follows.'],
  ['指数関数は単射','指数函数是单射','The exponential function is injective'],
  ['等式を得る','得到等式','Obtain the identity'],
  ['したがって','因此','Therefore'],
  ['が成り立つ。','成立。','holds.'],
  ['任意の実数','对任意实数','For any real number'],
  ['に対して','有','we have'],
  ['を示せ。','请证明。','as claimed.']
]
function translate(text,language){
  // Match the source wording, independently of the order in the batch.
  for(const [ja,zh,en] of terms){
    const target=language==='zh'?zh:en
    text=text.replaceAll(ja,target)
    if(language==='en')text=text.replaceAll(zh,en)
  }
  return text
}

async function check(browser){
  const page=await browser.newPage({viewport:{width:1366,height:820}})
  const errors=[],proofs=[],calls=[]
  let breakNext=false,hold=null
  page.setDefaultTimeout(6500)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',async route=>{
    const request=route.request(),{origin,pathname}=new URL(request.url())
    if(origin!==site){errors.push(origin);return route.abort()}
    if(!pathname.startsWith('/api/'))return route.fulfill({
      path:resolve(__dirname,'..','.'+(pathname==='/'?'/index.html':pathname))
    })
    const body=request.postDataJSON()
    if(pathname==='/api/prooflab/status')
      return route.fulfill({json:{enabled:true,accounts:true,vision:true,classroom:true,model:'deepseek-flash'}})
    if(pathname==='/api/prooflab/account/me')
      return route.fulfill({json:{user:null,enabled:true,classroom:true,limits:{used:0,limit:5,photos:0,photoLimit:2}}})
    if(pathname==='/api/prooflab/prove'){
      proofs.push(body)
      return route.fulfill({json:proof})
    }
    if(pathname==='/api/prooflab/assist'&&body.task==='translate'){
      calls.push(body)
      const translations=body.lines.map(line=>translate(line,body.language))
      if(breakNext){
        breakNext=false
        // Simulate a model which dropped some mathematical expressions.
        translations.forEach((line,i)=>{translations[i]=line.replaceAll('[[M0]]','')})
      }
      if(hold)await hold.promise
      return route.fulfill({json:{translations}}).catch(()=>{}) // superseded request
    }
    errors.push(pathname)
    return route.abort()
  })
  const $=selector=>page.locator(selector)
  const lang=value=>page.selectOption('.lang-select',value)
  const wait=(selector,text)=>$(selector).filter({hasText:text}).first().waitFor()
  const expectedMath=()=>$('#pl-canvas .pfc-node annotation').allTextContents()
  const firstTitle='#pl-canvas .pfc-node[data-id="1"] .pfc-title'
  const begin=async()=>{
    await page.goto(site+'/?lang=ja')
    await page.waitForFunction(()=>window.ProofAI?.classroom)
    await $('#pl-input').fill(problem)
    await $('[data-act=start]').first().click()
    await $('#pl-consent [data-account=agree]').click()
    await wait(firstTitle,'実数乗の定義')
  }
  try{
    await begin()
    const project=new URL(page.url()).hash
    const formulas=await expectedMath()
    const edges=await $('.pfc-stroke').count()
    assert(formulas.includes('1^\\alpha=1'))
    assert(edges>0)
    assert.equal(proofs.length,1)
    assert.equal(proofs[0].language,'ja')
    assert.equal(calls.length,0)
    await lang('zh')
    await wait(firstTitle,'实数次幂的定义')
    assert.equal(calls.length,1)
    assert.equal(calls[0].language,'zh')
    assert.equal(calls[0].reviewNotice,'classroom-1')
    assert(calls[0].lines.some(line=>line.includes('[[M0]]')))
    assert(calls[0].lines.every(line=>!/[\\$]/.test(line)))
    assert.equal(await $('#pl-canvas .pfc-node').count(),3)
    assert.equal(await $('.pfc-stroke').count(),edges)
    assert.deepEqual(await expectedMath(),formulas)
    await wait('#pl-canvas .pfc-type-conclusion .pfc-prose','因此')
    await wait('#pl-left .pl-steps','计算自然对数')
    await wait('#pl-right .pl-node h3','计算自然对数')
    await wait('#pl-right .pl-reason','指数函数是单射')
    await $('#pl-left [data-act=whole]').click()
    await wait('#pl-dialog .pl-list','指数函数是单射')
    assert.match(await $('#pl-dialog .pl-list').innerText(),/得到等式/)
    assert.equal(await $('#pl-dialog .katex-error').count(),0)
    await page.keyboard.press('Escape')
    await lang('ja')
    await wait(firstTitle,'実数乗の定義')
    await lang('zh')
    await wait(firstTitle,'实数次幂的定义')
    assert.equal(calls.length,1,'revisiting a language should be free')

    breakNext=true
    await lang('en')
    const retry=$('#pl-translation [data-act=translate]')
    await retry.waitFor()
    assert.equal(calls.length,2)
    assert.deepEqual(await expectedMath(),formulas)
    assert.doesNotMatch(await $('#pl-canvas').innerText(),/Definition of a real power/)
    await retry.click()
    await wait(firstTitle,'Definition of a real power')
    await wait('#pl-right .pl-reason','The exponential function is injective')
    assert.deepEqual(calls.map(c=>c.language),['zh','en','en'])
    assert.equal(new URL(page.url()).hash,project)
    assert.deepEqual(await expectedMath(),formulas)
    await page.reload()
    await wait(firstTitle,'Definition of a real power')
    await page.waitForFunction(()=>window.ProofAI?.classroom)
    await lang('zh')
    await wait(firstTitle,'实数次幂的定义')
    await lang('ja')
    await wait(firstTitle,'実数乗の定義')
    assert.equal(await $('#pl-consent').count(),0)
    assert.equal(calls.length,3,'saved translations must survive reload')
    assert.equal(proofs.length,1,'switching languages must not regenerate a proof')

    // Returning to the source language while waiting must win over a late reply.
    await begin()
    hold=Promise.withResolvers()
    const pending=page.waitForRequest('**/api/prooflab/assist')
    await lang('zh')
    await pending
    await lang('ja')
    hold.resolve()
    await wait(firstTitle,'実数乗の定義')
    await page.waitForLoadState('networkidle')
    assert.equal(await $(firstTitle).textContent(),'実数乗の定義')
    assert.deepEqual(await expectedMath(),formulas)
    assert.equal(proofs.length,2)

    // Folding cards changes the view, not the translation task.
    hold=Promise.withResolvers()
    const work=page.waitForRequest('**/api/prooflab/assist')
    await lang('zh')
    await work
    await $('#pl-right [data-act=fold]').click()
    await $('#pl-right [data-act=fold]').click()
    hold.resolve()
    await wait(firstTitle,'实数次幂的定义')
    const prior=calls.length
    // A private edit (even to a recently generated graph) needs explicit
    // authorization. The rest of the proof is already available in Japanese.
    await $('#pl-right [data-act=edit]').click()
    await $('#pl-dialog [name=detail]').fill('私人笔记测试')
    await $('#pl-dialog [type=submit]').click()
    await lang('ja')
    await retry.waitFor()
    assert.equal(calls.length,prior)
    await wait('#pl-right .pl-reason','私人笔记测试')
    await lang('zh')
    await wait('#pl-right .pl-reason','私人笔记测试')
    assert.equal(calls.length,prior)
    assert.deepEqual(errors,[])
  }finally{hold?.resolve();await page.close()}
}
;(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined})
  try{await check(browser);console.log('Proof translation, formula preservation, retry, cache and language races passed.')}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

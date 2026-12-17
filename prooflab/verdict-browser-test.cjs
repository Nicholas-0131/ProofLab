// Run through test-ui.cjs. All proof requests are intercepted, including reviews.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const problem='证明 $x^2>0$。',given='$x$ 是正实数。'
const conflict={verdict:'counterexample',message:'候选反例取零，但零不满足已知条件。',
  correction:{statement:'若 $x>0$ 则 $x^2>0$。',change:'原命题无需修改，可以直接证明。',proof:'正数的平方为正。'}}
const proof={verdict:'proof',title:'正数的平方',subject:'代数',steps:[
  {id:1,type:'hypothesis',title:'已知',text:given,from:[]},
  {id:2,type:'conclusion',title:'正数相乘',text:'两个正数相乘仍为正，故 $x^2>0$。',from:[1]}
]}
const rejected=/候选反例取零|无需修改，可以直接证明/

async function check(browser,url){
  const page=await browser.newPage({viewport:{width:1366,height:820}})
  page.setDefaultTimeout(8000)
  const errors=[],calls=[],queue=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
    const req=route.request(),to=new URL(req.url())
    if(to.origin===url.origin){
      if(req.method()==='GET'&&to.pathname==='/api/prooflab/status'){
        return route.fulfill({json:{enabled:true,model:'deepseek-flash'}})
      }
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
  const saved=()=>page.evaluate(()=>window.ProofCore.storage()('getAll'))
  async function load(){
    await page.goto(url.href)
    await $('#pl-help').filter({hasText:'DeepSeek Flash'}).waitFor()
  }
  async function ask(value,assumptions,...answers){
    assert.equal(queue.length,0)
    calls.length=0
    queue.push(...answers)
    await $('#pl-input').fill(value)
    if(assumptions&&!await $('#pl-given').isVisible())await $('.pl-given summary').click()
    if(await $('#pl-given').isVisible())await $('#pl-given').fill(assumptions)
    await click('start')
  }
  try{
    await load()
    // Only the independent proof may reach the canvas or the user's library.
    await ask(problem,given,conflict,proof)
    await $('#pl-canvas .pfc-node.pfc-type-conclusion').waitFor()
    assert.match(await $('#pl-canvas').textContent(),/正数相乘/)
    assert.equal(await $('dialog[open]').count(),0)
    assert.deepEqual(calls.map(c=>[c.problem,c.given]),[[problem,given],[problem,given]])
    assert.doesNotMatch(JSON.stringify(calls[1]),rejected)
    const projects=await saved()
    assert.deepEqual(projects.map(p=>p.title),[proof.title])
    assert.doesNotMatch(JSON.stringify(projects),rejected)
    await click('home')

    // A second contradiction is terminal and preserves the user's input.
    await ask(problem,given,conflict,conflict)
    await $('#dialog-title').filter({hasText:'暂未判定'}).waitFor()
    assert.equal(calls.length,2)
    assert.doesNotMatch(await $('dialog').innerText(),rejected)
    assert.equal(await $('[data-act=viewRepair], .pfc-node').count(),0)
    await click('close')
    assert.equal(await $('#pl-input').inputValue(),problem)
    assert.equal(await $('#pl-given').inputValue(),given)
    const remaining=await saved()
    assert.deepEqual(remaining.map(p=>p.id),projects.map(p=>p.id))
    assert.doesNotMatch(JSON.stringify(remaining),rejected)

    await ask('证明任意实数的平方都严格大于零。','',{
      verdict:'counterexample',message:'取 $x=0$，则 $x^2=0$，不满足严格不等式。',
      correction:{statement:'对于所有实数 $x$，有 $x^2\\ge 0$。',change:'允许等号成立。',
        proof:'当 $x=0$ 时取等号，否则实数与自身相乘为正。'}
    })
    await $('dialog [data-act=viewRepair]').waitFor()
    assert.match(await $('dialog').innerText(),/允许等号成立/)
    assert.equal(calls.length,1)
    await click('close')

    // A rejected subanswer is neither a completed part nor context for later parts.
    await ask('设 $x>0$。\n(1) 证明 $x^2>0$。\n(2) 求零的平方。','',
      conflict,conflict,{verdict:'explanation',message:'零的平方是零。'})
    await $('[data-part="1"][data-state=done]').waitFor()
    assert.equal(await $('[data-part="0"]').getAttribute('data-state'),'failed')
    assert.deepEqual(calls.map(c=>c.section.id),['(1)','(1)','(2)'])
    assert.deepEqual(calls[2].section.previous,[])
    assert.doesNotMatch(await $('dialog').innerText(),rejected)
    assert.match(await $('dialog').innerText(),/零的平方是零/)
    assert.equal(await $('dialog [data-act=viewRepair]').count(),0)
    await click('close')

    await load()
    await ask('证明R^3中二维可定向紧致曲面上面\\int_S|K|dA\\geq4\\pi(1+g)','')
    await $('#pl-canvas .pfc-node.pfc-type-conclusion').waitFor()
    assert.match(await $('#pl-canvas').textContent(),/4\s*\\pi/)
    assert.equal(await $('dialog[open], [data-act=viewRepair], .katex-error').count(),0)
    assert.equal(calls.length,0)
    assert.deepEqual(errors,[])
    console.log('ProofLab verdict review, multipart isolation and surface proof passed.')
  }finally{await page.close()}
}

;(async()=>{
  const url=new URL(process.env.PROOFLAB_URL)
  assert.equal(url.hostname,'127.0.0.1')
  url.searchParams.set('lang','zh')
  const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,headless:true})
  try{await check(browser,url)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})

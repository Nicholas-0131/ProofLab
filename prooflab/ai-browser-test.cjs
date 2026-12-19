// Browser integration with simulated responses. Never makes a paid API call.
const assert=require('node:assert/strict')
module.exports=async function checkAI(browser,url){
  const page=await browser.newPage({viewport:{width:1366,height:820}})
  page.setDefaultTimeout(5000)
  const calls=[],errors=[]
  const proof={verdict:'proof',title:'平方非负',subject:'代数',steps:[
    {id:1,type:'hypothesis',title:'实数',text:'$x$ 为实数。',from:[]},
    {id:2,type:'conclusion',title:'非负性',text:'实数的平方非负。',latex:'x^2\\ge 0',from:[1]}
  ]}
  let next={json:proof}
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',async r=>{
    const req=r.request(),to=new URL(req.url())
    if(to.origin!==new URL(url).origin){errors.push('External request');return r.abort()}
    if(to.pathname==='/api/prooflab/status')return r.fulfill({json:{enabled:true,model:'deepseek-flash'}})
    if(req.method()!=='POST')return r.continue()
    assert.equal(req.headers()['x-prooflab-client'],'1')
    assert.equal(req.headers().authorization,undefined)
    calls.push({path:to.pathname,...req.postDataJSON()})
    if(next==='hold'){
      await new Promise(resolve=>setTimeout(resolve,400))
      return r.fulfill({json:proof}).catch(()=>{})
    }
    return r.fulfill(Array.isArray(next)?next.shift():next)
  })
  const $=selector=>page.locator(selector).first()
  const click=action=>$('[data-act="'+action+'"]:visible').click()
  const submit=()=>$('#pl-form [type=submit]').click()
  const text=async(selector,part)=>page.locator(selector).filter({hasText:part}).first().waitFor()
  try{
    await page.goto(url+'?lang=zh')
    await text('#pl-help','DeepSeek Flash')
    assert.equal(await page.locator('#pl-provider').count(),0)
    for(const lang of ['en','ja','zh']){
      await page.selectOption('.lang-select',lang)
      await text('#pl-help','DeepSeek Flash')
      assert.equal((await page.locator('body').innerText()).match(/DeepSeek/gi)?.length,1)
      assert.equal(await page.locator('#pl-provider').count(),0)
      await page.setViewportSize({width:320,height:780})
      assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth+1))
    }
    await page.setViewportSize({width:1366,height:820})
    await click('quickSample')
    await $('.pfc-node').waitFor()
    await click('home')
    assert.equal(calls.length,0)
    await $('#pl-input').fill('证明 x²≥0')
    await click('start')
    await text('#pl-left','AI 草稿')
    assert(!/DeepSeek/i.test(await page.locator('body').innerText()))
    assert.equal(calls.length,1)
    assert.equal(calls[0].path,'/api/prooflab/prove')
    assert.equal(calls[0].language,'zh')
    assert.equal(calls[0].problem,'证明 x²≥0')
    await click('aiNode')
    assert(!/DeepSeek/i.test(await $('dialog').innerText()))
    await $('#pl-ai-question').fill('为什么？')
    next={json:{message:'这是对选中步骤的说明。'}}
    await submit()
    await text('dialog','选中步骤')
    assert.equal(calls[1].path,'/api/prooflab/assist')
    assert.equal(calls[1].target,'2')
    assert.equal(calls[1].question,'为什么？')
    await submit()
    await text('#pl-right','本步记录')
    assert(!/DeepSeek/i.test(await $('#pl-right').textContent()))
    await click('home')
    next={status:503,json:{error:'aiUpstream'}}
    await $('#pl-input').fill('证明 √13 是无理数')
    await click('start')
    await text('#pl-left','本地推导')
    assert.equal(calls.length,3)
    await click('home')
    for(const [original,term] of [['H^0\\_{dR}(Z)无穷维','整数集'],['对于连通无边界拓扑流形M和任何两点p,q证明存在同胚使得f(p)=q','无边界']]){
      const before=calls.length
      await $('#pl-input').fill(original)
      await click('start')
      await text('#pl-left',term)
      assert.equal(calls.length,before+1)
      assert.equal(calls.at(-1).brief,true)
      assert.equal(calls.at(-1).problem,original)
      assert(calls.at(-1).interpretation.includes(term))
      assert(!calls.at(-1).nodes)
      await click('home')
    }
    const originalClaim='设M是一个联通拓扑流行，证明任何两点p，q之间一定存在autohomeo满足f(p)=q'
    await $('#pl-input').fill(originalClaim)
    const countBefore=calls.length
    await click('start')
    await text('dialog','允许边界时的反例')
    assert.equal(calls.length,countBefore)
    assert((await $('dialog').textContent()).includes(originalClaim))
    await click('viewRepair')
    await text('#pl-left','无边界')
    await click('whole')
    await text('dialog','每条轨道都是开集')
    await click('close')
    await click('home')
    // A recognized problem keeps the independent proof next to the AI draft.
    next={json:proof}
    const beforePair=calls.length
    await $('#pl-input').fill('H^0\\_{dR}(Z)无穷维')
    await click('start')
    await text('#pl-left','AI 草稿')
    assert(!/DeepSeek/i.test(await page.locator('body').innerText()))
    await click('whole')
    await text('dialog','内置参考证明')
    await text('dialog','构造指示函数')
    assert.equal(await page.locator('dialog .pl-list').count(),2)
    assert.equal(calls.length,beforePair+1)
    await click('close')
    await click('home')
    const question='证明这是一道未被内置规则覆盖的测试题'
    await $('#pl-input').fill(question)
    next={json:{verdict:'counterexample',message:'这个例子满足假设。',correction:{statement:'修正命题',change:'补上缺少的条件',proof:'这是修正证明。'}}}
    await click('start')
    await text('dialog','这是修正证明。')
    assert.match(await $('dialog').innerText(),/原命题的反例[\s\S]*补上缺少的条件[\s\S]*修正命题/)
    await click('close')
    for(const response of [
      {verdict:'proof',title:'说明',steps:[
        {title:'前提',text:'取实数 $x$。',type:'hypothesis',id:'a',from:[]},
        {title:'计算',text:'文字解答依然可读。',type:'conclusion',id:'b',from:['missing']}
      ]},
      {verdict:'explanation',message:'文字解答依然可读。 <img src=x onerror=alert(1)> $x^2$'}
    ]){
      const previous=calls.length
      next={json:response}
      await click('start')
      await text('dialog','文字解答依然可读')
      assert.equal(calls.length,previous+1)
      assert.equal(calls.at(-1).problem,question)
      assert.equal(calls.at(-1).interpretation,undefined)
      assert.equal(await page.locator('dialog img, .pfc-node').count(),0)
      await click('close')
      assert.equal(await $('#pl-input').inputValue(),question)
    }
    for(const [mock,expected] of [
      [{status:402,json:{error:'aiFunds'}},'证明服务暂时不可用'],
      [{json:{verdict:'proof',steps:[]}},'证明服务暂时不可用'],
      [{status:429,json:{error:'aiQuota'}},'北京时间零点恢复'],
      [{json:{verdict:'counterexample',message:'反例见此'}},'反例见此'],
      [{json:{verdict:'unresolved',message:'缺少条件'}},'缺少条件']
    ]) {
      next=mock
      await click('start')
      await text('dialog',expected)
      await click('close')
      assert.equal(await $('#pl-input').inputValue(),question)
    }
    const previous=calls.length
    await $('#pl-input').fill('证明 √13 是无理数')
    next={status:502,json:{error:'aiFormat'}}
    await click('start')
    await text('#pl-left','本地推导')
    assert.equal(calls.length,previous+2)
    await click('home')
    await $('#pl-input').fill(question)
    next='hold'
    await click('start')
    await $('#pl-elapsed').waitFor()
    assert.equal(await $('#dialog-title').innerText(),'正在推导')
    assert(!/DeepSeek/i.test(await $('dialog').innerText()))
    await click('close')
    await page.waitForTimeout(550)
    assert.equal(await $('#pl-input').inputValue(),question)
    assert.equal(await page.locator('.pfc-node').count(),0)
    const halting="设\n```math\nH={⟨M,w⟩∣图灵机 M 在输入 w 上停机}\n```\n\n是停机问题。证明语言\n```math\nL={⟨M⟩∣图灵机 M 在空串 ε 上停机}\n```\n\n是不可判定的。"
    await $('#pl-input').fill(halting)
    next=[{status:502,json:{error:'aiEmpty'}},{json:{verdict:'explanation',message:'从停机问题作归约。'}}]
    const h=calls.length
    await click('start')
    await text('dialog','正在重新推导')
    await text('dialog','从停机问题作归约')
    assert.equal(calls.length,h+2)
    assert.equal(calls.at(-1).problem,halting)
    assert.equal(calls.at(-1).brief,true)
    await click('close')
    const ellipse="设椭圆 `C:x2a2+y2b2=1 (a>b>0)` 的离心率为 `223`，下顶点为 `A`，右顶点为 `B`，`∣AB∣=10`。\n\n(1) 求椭圆 `C` 的标准方程；\n\n(2) 已知动点 `P` 不在 `y` 轴上，点 `R` 在射线 `AP` 上，且满足 `∣AR∣⋅∣AP∣=3`。\n\n(i) 设 `P(m,n)`，求点 `R` 的坐标（用 `m,n` 表示）；\n\n(ii) 设 `O` 为坐标原点，`Q` 是椭圆上的动点，直线 `OR` 的斜率为直线 `OP` 的斜率的 3 倍，求 `∣PQ∣` 的最大值。"
    await $('#pl-input').fill(ellipse)
    const reply=message=>({json:{verdict:'explanation',message}})
    next=[reply('第一步确定椭圆。'),{status:502,json:{error:'aiLength'}},reply('第二步计算坐标。'),reply('最后求最大值。 $a^2$ 和 $\\unknowncommand{z}$')]
    const j=calls.length
    await click('start')
    await text('dialog','第一步确定椭圆')
    await text('dialog','正在重新推导')
    await text('dialog','最后求最大值')
    assert.deepEqual(calls.slice(j).map(c=>c.section.id),['(1)','(2)(i)','(2)(i)','(2)(ii)'])
    assert.equal(calls.at(-1).section.previous.length,2)
    assert(calls.at(-1).section.question.includes('射线'))
    assert.equal(calls.at(-1).problem,ellipse)
    assert(calls.at(-1).interpretation.includes('223'))
    assert.equal(await page.locator('dialog .katex-error').count(),0)
    assert.equal(await page.locator('dialog section:last-of-type .pl-part-answer .katex').count(),1)
    await $('[data-part="1"]').click()
    assert.equal(await page.locator('dialog section:visible').count(),1)
    await text('dialog section:visible','第二步计算坐标')
    await $('[data-part="-1"]').click()
    assert.equal(await page.locator('dialog section:visible').count(),3)
    assert.equal(calls.length,j+4)
    for(const width of [320,375,768,1366]){
      await page.setViewportSize({width,height:790})
      assert(await page.evaluate(()=>{const d=document.querySelector('dialog');return d.scrollWidth<=d.clientWidth+1}))
    }
    await click('close')
    await click('start')
    await text('dialog','最后求最大值')
    assert.equal(calls.length,j+4)
    await click('close')
    // Each subquestion can retain its own dependencies. Switching from
    // the graph to the menu and back must not spend more requests.
    const partsCount=calls.length
    await $('#pl-input').fill('设实数 x。\n(1) 证明平方非负。\n(2) 总结推导。')
    next=[{json:proof},reply('取 $x=0$。代入平方，得到 $0$。')]
    await click('start')
    await text('dialog','代入平方')
    await $('[data-part="0"]').click()
    await click('viewAnswer')
    await text('#pl-left','平方非负')
    await text('#pl-left > .pl-copy','设实数 x')
    assert.equal(await page.locator('.pfc-node').count(),2)
    assert.equal(await $('#pl-reading').isVisible(),false)
    await click('returnParts')
    await text('dialog section:visible','实数的平方非负')
    assert.equal(await page.locator('dialog section:visible').count(),1)
    await $('[data-part="1"]').click()
    await click('viewAnswer')
    await text('#pl-reading','箭头只表示原文顺序')
    await click('returnParts')
    await text('dialog section:visible','代入平方')
    assert.equal(calls.length,partsCount+2)
    await click('close')
    await click('home')
    const long='设 $x$ 为实数。'+'首先利用平方运算的定义，并对正负两种情形分别计算。\n\n'.repeat(8)+'因此实数的平方非负。'
    next=reply(long)
    await $('#pl-input').fill(question)
    await click('start')
    await text('#pl-reading','箭头只表示原文顺序')
    assert(await page.locator('.pfc-node').count()>=3)
    await text('.pfc-node','段落')
    await click('whole')
    await text('dialog','因此实数的平方非负')
    assert.equal(((await $('dialog').innerText()).match(/首先利用/g)||[]).length,8)
    await click('close')
    await click('check')
    await text('dialog','未核实逻辑依赖')
    await click('close')
    await page.reload()
    await text('#pl-reading','箭头只表示原文顺序')
    await page.setViewportSize({width:375,height:810})
    assert(await $('#pl-reading').isVisible())
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth+1))
    await page.setViewportSize({width:1366,height:820})
    await click('home')
    const degreeCount=calls.length
    await $('#pl-input').fill('设 A 是正交变换，证明 A 限制在单位球面 S^M 上的映射度等于 det A。')
    await click('start')
    await text('#pl-left','比较两组定向基')
    assert.equal(await page.locator('.pfc-node').count(),9)
    await click('whole')
    await text('dialog','反射')
    assert.equal(await page.locator('dialog .katex-error').count(),0)
    await click('close')
    for(const [language,label] of [['en','Compare orientations'],['ja','向きの比較'],['zh','比较两组定向基']]){
      await page.selectOption('.lang-select',language)
      await text('#pl-left',label)
    }
    assert.equal(calls.length,degreeCount)
    await click('home')
    const pair='(1) 求平方。\n(2) 求立方。'
    await $('#pl-input').fill(pair)
    next=[reply('保留这问。'),{status:502,json:{error:'aiLength'}},{status:502,json:{error:'aiLength'}}]
    await click('start')
    await text('dialog','这问的推导超出了长度限制')
    const retry=calls.length
    next=reply('已解决立方。')
    await $('[data-retry]').click()
    await text('dialog','已解决立方')
    assert.equal(calls.length,retry+1)
    await text('dialog','保留这问')
    await click('close')
    await $('#pl-input').fill(pair+'再试一次')
    next='hold'
    await click('start')
    await $('.pl-part-view').waitFor()
    await $('[data-pause]').click()
    await text('[data-pause]','继续解答')
    const pausedCount=calls.length
    await page.waitForTimeout(550)
    assert.equal(calls.length,pausedCount)
    next=[reply('继续第一问。'),reply('继续第二问。')]
    await $('[data-pause]').click()
    await text('dialog','继续第二问')
    await click('close')
    await $('#pl-input').fill(question)
    await page.click('[data-id=guide]')
    await $('dialog .pl-tour').waitFor()
    await page.keyboard.press('Escape')
    const exercise=question+'\n\n另问：哪些条件是必要的？'
    await $('#pl-input').fill(exercise)
    await $('#pl-attempt').fill('不外发的尝试')
    await click('start')
    await click('hint')
    await click('close')
    assert.equal(await page.locator('.pl-meter .on').count(),0)
    await click('hint')
    next={json:{message:'提示示例'}}
    await submit()
    await text('dialog','提示示例')
    assert.equal(calls.at(-1).hintLevel,1)
    assert.equal(calls.at(-1).task,'hint')
    assert.equal(calls.at(-1).problem,exercise)
    assert(!JSON.stringify(calls.at(-1)).includes('不外发的尝试'))
    assert.equal(await page.locator('.pl-meter .on').count(),1)
    await click('close')
    for(let level=2;level<=5;level++){
      await click('hint')
      next={json:{message:'第'+level+'条提示'}}
      await submit()
      await text('dialog','第'+level+'条提示')
      await click('close')
      assert.equal(calls.at(-1).hintLevel,level)
    }
    const afterHints=calls.length
    await page.reload()
    await $('#pl-right [data-act=aiNode]').waitFor()
    await $('.pl-hints details summary').click()
    await text('.pl-hints details','提示示例')
    await click('hint')
    await text('dialog','第5条提示')
    await click('close')
    assert.equal(calls.length,afterHints)
    await click('checkOne')
    await text('dialog','数学正确性未核验')
    await $('dialog [data-act=review]').click()
    assert.equal(await $('#pl-ai-task').inputValue(),'review')
    assert.equal(calls.length,afterHints)
    next={json:{message:'建议先核对定义。'}}
    await submit()
    await text('dialog','建议先核对定义')
    await text('dialog','仍未核验')
    assert.equal(calls.at(-1).task,'review')
    assert.equal(calls.at(-1).target,calls.at(-2).target)
    assert(!JSON.stringify(calls.at(-1)).includes('不外发的尝试'))
    assert(!JSON.stringify(calls.at(-1)).includes('条提示'))
    await submit()
    await text('#pl-right .pl-flag','结构缺口')
    await $('#pl-right > details summary').click()
    await text('#pl-right > details','仍未核验')
    await page.goto(url+'?lang=zh')
    await text('#pl-help','DeepSeek Flash')
    assert.equal(await page.locator('#pl-provider').count(),0)
    await page.goto(url+'?lang=zh&example=1#sphere-degree')
    await text('#pl-left','比较两组定向基')
    assert.equal(await page.locator('.pfc-node').count(),9)
    assert.deepEqual(errors,[])
    console.log('ProofLab simulated DeepSeek browser checks passed.')
  }finally{await page.close()}
}

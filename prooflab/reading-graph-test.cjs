// Run directly with Node. No provider calls or browser state.
'use strict'
const assert=require('node:assert/strict')
globalThis.window={katex:require('../universe/vendor/katex.min.js')}
for(const name of ['core','ai-result','reading-graph'])require('./'+name+'.js')
const {ProofCore:C,ProofAIResult:AI,ProofReadingGraph:{build}}=window
const original='证明 $f=A|_{S^M}$ 的映射度为 $\\det A$。'
const graph=(message,lang='zh')=>build({verdict:'explanation',message},original,lang)
function check(message,lang){
  const result=graph(message,lang)
  assert.ok(result?.reading)
  assert.equal(result.source,'ai')
  assert.equal(result.statement,original)
  const {nodes}=result
  assert.equal(nodes.map(n=>n.text).join(''),message)
  assert.equal(nodes.at(-1).type,'conclusion')
  assert.equal(nodes.filter(n=>n.type==='conclusion').length,1)
  assert.deepEqual(C.order(nodes),nodes)
  assert.ok(nodes.length<=30)
  nodes.forEach((node,i)=>{
    assert.ok(node.text.length<=16000&&node.title.trim())
    assert.deepEqual(node.from,i?[nodes[i-1].id]:[])
    for(const value of [node.text,node.title,result.title,result.statement]){
      C.parts(value).forEach((s,i)=>{
        if(i%2)assert.ok(AI.readableFormula(s))
        else assert.doesNotMatch(s,/\$|\\[()[\]]/)
      })
    }
  })
  const restored=C.read(JSON.stringify({...result,problem:result.statement}))
  assert.deepEqual(restored.nodes,nodes)
  C.tex(restored,lang||'zh',true,true)
  return nodes
}
const claim='设 $A$ 将球面映入自身。由线性性，$A$ 保范数。\n\n'+
  '证明。先取正向切基；再把外法向量放在最前面。\n'+
  '当 $\\det A=1$ 时，正向基变为正向基。\n'+
  '当 $\\det A=-1$ 时，正向基变为负向基。\n'+
  '综上，$\\deg f=\\det A$。'
const ordered=check(claim)
assert.equal(ordered[0].type,'hypothesis')
assert.match(ordered[2].title,/正向切基/)
assert.equal(ordered.filter(n=>n.title.startsWith('当')).length,2)
assert.equal(ordered.at(-1).text,'综上，$\\deg f=\\det A$。')
const display='\\[\\begin{aligned} x&=1.5\\\\\n y&=x+1 \\end{aligned}\\]'
const inline='$\\text{a; b. c}$'
const english=check('1. The first step\nBy Eq. 1.5, e.g. '+inline+' works. Next apply '+display+'.\n\n2. Result\nIt follows.','en')
assert.equal(english[0].title,'The first step')
assert.ok(english[0].text.includes('1.5, e.g. '+inline))
assert.ok(english.some(n=>n.text.includes(display)))
assert.equal(english.at(-1).title,'Result')
assert.equal(check('証明。$x$ を固定する。定義から $x=1$、よって $x^2=1$。','ja').length,3)
assert.equal(check('原式的值是 $3$。').length,1)
assert.equal(check('The answer is 1.25.','en').length,1)
check('条件成立。'.repeat(12000))
check('a'.repeat(64000))
check('a'.repeat(15999)+'$\\det A=1$'+'𝑥'.repeat(17000))
const fallback=AI.forReading({verdict:'proof',steps:[
  {id:1,title:'已知条件',text:'$x>0$',from:[8]},
  {id:2,title:'正数的平方',text:'$x^2>0$',from:[1]}
]})
const recovered=build(fallback,'test','zh')
assert.deepEqual(recovered.nodes.map(n=>n.title),['已知条件','正数的平方'])
assert.equal(recovered.nodes.map(n=>n.text).join(''),fallback.message)
const unsafe=graph('Safe $x=1$. $\\input{file}$, \\(\\href{a}{b}\\), then $y=2$.','en')
const tex=C.tex({...unsafe,problem:original},'en',true,true)
assert.ok(!tex.includes('begin{proof}')&&tex.includes('Logical dependencies are unverified'))
assert.equal(C.read(JSON.stringify({...unsafe,problem:original,mode:'tree'})).reading,true)
assert.match(tex,/\\\(x=1\\\)/)
assert.ok(!tex.includes('begin{proof}')&&tex.includes('Logical dependencies are unverified'))
assert.equal(C.read(JSON.stringify({...unsafe,problem:original,mode:'tree'})).reading,true)
assert.match(tex,/\\\(y=2\\\)/)
assert.doesNotMatch(tex,/\\(?:input|href)\{/)
assert.equal(graph('有 $\\\\|Ax\\\\|=\\\\|x\\\\|$。').nodes[0].text,'有 $\\|Ax\\|=\\|x\\|$。')
for(const message of ['',false,' '.repeat(12),'x'.repeat(64001),'原命题不成立。','暂时无法推导。',
  'I cannot give a proof.','Please clarify the assumptions.','申し訳ありません。'])assert.equal(graph(message),null)
for(const verdict of ['proof','counterexample','unresolved','assist'])assert.equal(build({verdict,message:claim},original,'zh'),null)
console.log('ProofLab reading graphs passed for prose, long answers, damaged graphs and TeX.')

// node prooflab/repair-graph-test.cjs — no DOM, provider or network.
'use strict'
const assert=require('node:assert/strict')
globalThis.window={katex:require('../universe/vendor/katex.min.js')}
for(const name of ['core','solver','ai-result','repair-graph'])require('./'+name+'.js')
const {ProofCore:C,ProofAIResult:AI,ProofRepairGraph:{build}}=window
const original='若 $A^2=I$，证明 $A=I$。'
const reply={
  verdict:'counterexample',message:'取 $A=-I$。它满足 $A^2=I$，但 $A\\ne I$。',
  correction:{
    statement:'设 $A$ 为实对称正定矩阵，若 $A^2=I$，则 $A=I$。',
    change:'加上实对称正定这一条件。',
    proof:'由谱定理，$A$ 可以正交对角化。\n\n任一特征值 $\\lambda$ 满足 $\\lambda^2=1$。又 $\\lambda>0$，故所有特征值为 $1$。所以 $A=I$。'
  }
}
function check(result,lang){
  const {nodes,title,subject,statement,source}=result
  assert.ok(title.trim()&&subject.trim()&&statement.trim())
  assert.equal(source,'ai')
  assert.ok(nodes.length>=2&&nodes.length<=30)
  assert.equal(nodes.at(-1).type,'conclusion')
  assert.equal(nodes.filter(n=>n.type==='conclusion').length,1)
  assert.deepEqual(C.order(nodes),nodes)
  assert.ok(![...C.audit(nodes).values()].some(Boolean))
  nodes.forEach((n,i)=>{
    assert.equal(n.title.length,3)
    assert.ok(n.title.every(t=>t.trim()))
    assert.deepEqual(n.from,i?[nodes[i-1].id]:[])
    for(const text of [n.text,n.detail,title,statement]){
      C.parts(text).forEach((s,i)=>{if(i%2)assert.ok(AI.readableFormula(s))})
    }
  })
  const restored=C.read(JSON.stringify({...result,problem:statement}))
  assert.deepEqual(restored.nodes,nodes)
  return C.tex(restored,lang,true,true)
}
for(const [lang,prefix,target] of [
  ['zh','修正后的证明','下列命题存在反例'],
  ['en','Proof of the corrected statement','The following claim has a counterexample'],
  ['ja','修正後の証明','次の命題には反例']
]){
  const result=build(AI.parse(reply),original,lang)
  check(result,lang)
  assert.ok(result.title.startsWith(prefix))
  assert.ok(result.title.includes('$A$'))
  assert.equal(result.statement,reply.correction.statement)
  assert.equal(result.nodes[0].text,reply.correction.change)
  assert.equal(result.nodes[0].detail,reply.message)
  assert.equal(result.nodes.slice(1).map(n=>n.text).join(''),reply.correction.proof)
  const alone=build({...reply,correction:null},original,lang)
  check(alone,lang)
  assert.ok(alone.statement.startsWith(target))
  assert.ok(alone.statement.includes(original))
  assert.equal(alone.nodes.slice(0,-1).map(n=>n.text).join(''),reply.message)
  assert.ok(!alone.nodes.some(n=>n.text===original))
}
function make(proof){
  return build(AI.forReading({...reply,correction:{...reply.correction,proof}}),original,'en')
}
const display='\\[\\begin{aligned} x&=1.5\\\\\n y&=x+1 \\end{aligned}\\]'
const formula='$\\text{a; b. c}$'
for(const proof of [
  '1. Take $x=0.5$. It works, so the result follows.',
  'Take $x=1$. '+display+'\n\nUse '+formula+'. Thus \\(z=2.5\\).',
  'これを代入すると $x=1$、よって成立する。',
  '由此得证。','甲。'.repeat(8000),'a'.repeat(16000),'$x$。'.repeat(150)
]){
  const result=make(proof)
  check(result,'en')
  assert.equal(result.nodes.slice(1).map(n=>n.text).join(''),proof)
  for(const item of [display,formula])if(proof.includes(item))
    assert.ok(result.nodes.some(n=>n.text.includes(item)))
}
const witness='$P=\\top,\\quad Q=\\bot$'
const logic=build({verdict:'counterexample',message:witness},'P → Q','zh')
assert.equal(logic.nodes[0].text,witness)
assert.notEqual(logic.title,build(reply,original,'zh').title)
check(logic,'zh')
const unsafe=make('Safe $x=1$. $\\input{file}$, \\(\\href{a}{b}\\) and $\\badcmd{z}$, then $y=2$.')
const output=check(unsafe,'en')
assert.ok(output.includes('\\(x=1\\)')&&output.includes('\\(y=2\\)'))
assert.ok(!/\\(?:input|badcmd|href)\{/.test(output))
assert.throws(()=>build({verdict:'unresolved',message:'No proof.'},original,'en'))
console.log('ProofLab counterexample and corrected proof graphs passed.')

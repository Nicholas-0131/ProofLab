// Run with node prooflab/curvature-test.cjs. No network or API needed.
const assert=require('node:assert/strict')
global.window={katex:require('../universe/vendor/katex.min.js')}
for(const name of ['core','solver','rules-curvature'])require('./'+name+'.js')
const {proveCurvature,ProofCore,ProofSolver,katex}=window

const problem='证明R^3中二维可定向紧致曲面上面\\int_S|K|dA\\geq4\\pi(1+g)'
const tex='设 $S\\subset\\mathbb{R}^{3}$ 是连通、紧致、可定向的无边界曲面，证明 $\\int_{S}\\left|K\\right|\\,\\mathrm{d}A\\ge 4\\pi(1+g)$。'
const bound='∫_S|K|dA≥4π(1+g)'
const en='Let S be a connected compact orientable surface of genus g in ℝ³. Prove that '+bound+'.'
const ja='R^3 内の境界のないコンパクトで向き付け可能な曲面 S に対して '+bound+' を示せ。'
const examples=[
  problem,tex,en,ja,
  '请证明 ℝ³ 中的可定向紧致曲面 S 上 '+bound+'，其中 g 为 S 的亏格。',
  '设 S 是 R^3 中的紧致可定向无边界曲面，求证 '+bound,
  '证明 R³ 中二维可定向紧致曲面上有 '+bound,
  '证明 R³ 中二维光滑可定向紧致曲面上 '+bound.replace('1+g','g+1'),
  en.replace('compact','closed'),en.replace('surface','surface without boundary'),
  problem.replace('_S','\\_S'),problem.replace('|K|','\\lvert K\\rvert '),
  tex.replace('\\int','\\iint'),tex.replace('无边界','不带边界')
]
const misses=[
  '',null,undefined,{},'证明'+bound,'a'.repeat(701)+problem,
  problem.replace('紧致','非紧致'),problem.replace('紧致',''),problem.replace('可定向','不可定向'),
  problem.replace('二维','三维'),problem.replace('R^3','R^4'),problem.replace('R^3中',''),
  problem.replace('曲面','带边界曲面'),problem.replace('曲面','不连通曲面'),
  problem.replace('证明','证明不成立'),problem.replace('证明','不用高斯博内定理证明'),
  problem.replace('|K|','K'),problem.replace('|K|','|H|'),problem.replace('dA','dV'),
  problem.replace('\\geq','\\leq'),problem.replace('\\geq','>'),problem.replace('\\geq','='),
  problem.replace('_S','_T'),problem.replace('4\\pi','8\\pi'),problem.replace('1+g','1-g'),
  problem+'，并刻画等号成立的情形。',problem+'，其中 g 是曲率。',
  en.replace('compact','noncompact'),en.replace('orientable','nonorientable'),
  en.replace('surface','surface with boundary'),en.replace('surface','surface of constant curvature'),
  ja.replace('境界のない','境界付きの'),ja.replace('向き付け可能','向き付け不可能'),
  tex.replace('无边界','带边界'),tex.replace('无边界','允许有边界')
]
for(const q of misses)assert.equal(proveCurvature(q),null,String(q))
const proof=proveCurvature(problem)
assert(proof)
for(const q of examples)assert.deepEqual(proveCurvature(q),proof,q)
assert.equal(proof.review,undefined)
assert.equal(proof.counterexample,undefined)
const nodes=ProofSolver.checked(proof.nodes)
assert.deepEqual(nodes,proof.nodes)
assert.deepEqual(nodes.map(ProofCore.cleanNode).map(n=>n.from),nodes.map(n=>n.from))
const map=Object.fromEntries(nodes.map(n=>[n.id,n]))
assert.deepEqual(map.bound.from,['lower','signed'])
assert.match(map.count.latex,/m\(v\)\+m\(-v\)/)
assert.match(map.signed.latex,/4\\pi\(1-g\)/)
assert.match(map.bound.latex,/4\\pi\(1\+g\)/)
assert.match(map.surface.detail[0],/若允许边界.*圆盘/)
let formulas=0
function verify(tex){
  katex.renderToString(tex,{throwOnError:true,strict:'error',trust:false})
  formulas++
}
for(const n of nodes)verify(n.latex)
for(const field of [proof.title,proof.subject,proof.statement,...nodes.flatMap(n=>[n.title,n.text,n.detail].filter(Boolean))]){
  assert.equal(field.length,3)
  for(const text of field){
    assert(text.trim())
    ProofCore.parts(text).forEach((part,i)=>i%2?verify(ProofCore.mathSource(part)):assert(!part.includes('$')))
  }
}
for(const lang of ['zh','en','ja']){
  const src=ProofCore.tex({...proof,problem:proof.statement},lang,true,true)
  assert(src.includes(map.bound.latex))
}
console.log('Curvature proof passed:',examples.length,'matches,',misses.length,'rejections,',formulas,'KaTeX checks.')

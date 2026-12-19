// Offline regression for the sphere-degree proof and its domain assumptions.
const assert=require('node:assert/strict')
global.window={katex:require('../universe/vendor/katex.min.js')}
for(const name of ['core','solver','rules-degree'])require('./'+name+'.js')
const {proveSphereDegree:solve,ProofCore:C,ProofSolver,katex}=window
const formula='\\deg(A|_{S^M})=\\det A'
const condition='A(S^M)\\subset S^M'
const given='设 $A:\\mathbb R^{M+1}\\to\\mathbb R^{M+1}$ 是线性变换'
const claim=given+'，且 $'+condition+'$。证明 $'+formula+'$。'
const zh='设 A 是正交变换，证明 A 限制在单位球面 S^M 上的映射度等于 det A。'
const en='Let A be an orthogonal matrix. Show that the degree of A|_{S^n} is det A.'
const ja='A を直交変換とする。$\\deg(A|_{S^n})=\\det A$ を示せ。'
const matches=[
  claim,zh,en,ja,formula,claim.replaceAll('M','n'),
  claim.replace('A|_', 'A|\\_'),claim.replace('\\subset','\\subseteq'),
  claim.replaceAll('\\mathbb R','\\mathbb{R}').replace('A|_', '\\left.A\\right|_'),
  claim.replace('A|_','A\\vert_').replace('\\deg','\\operatorname{deg}'),
  claim.replaceAll('S^M','S^{M}').replace('\\to','\\rightarrow'),
  given+'，证明 $'+formula+'$。',given+'，且 A 将单位球面映入自身，证明 '+formula,
  '求证 A 在单位球面上的限制映射的映射度等于 A 的行列式。',
  '线性变换限制在单位球面上的映射度等于行列式',
  '若 '+condition+'，证明 '+formula,
  '对于正交矩阵 A，证明 A|_{S^m} 的映射度是 det(A)。',
  'Let A be a linear map with A(S^n) ⊆ S^n. Prove that deg(A|_{S^n}) = det(A).'
]
const misses=[
  null,false,[],{},42,'',formula+'?','证明 deg A=det A',
  claim.replace('线性变换','非线性变换'),
  claim.replace('M+1','M+2'),claim.replace('S^M','S^m'),claim.replace('A(S^M)','B(S^M)'),
  claim.replace('\\subset','\\not\\subset'),claim.replace('A|','B|'),
  ...['-\\det A','|\\det A|','1','\\det B','\\det A+1','\\operatorname{sgn}\\det A']
    .map(x=>claim.replace('\\det A',x)),
  zh.replace('证明','用同伦方法证明'),zh.replace('证明','不用微分证明'),
  zh.replace('正交','非正交'),zh.replace('正交','可逆'),zh.replace('单位球面','椭球面'),
  '非线性变换限制在单位球面上的映射度等于行列式',
  claim+' 再求它的同伦类。',claim+' 且证明其逆命题。',claim.replace('A|_','A^2|_'),
  en.replace('orthogonal','invertible'),en.replace('Show','Using only homology show'),
  ja.replace('直交変換','非線形写像'),ja.replace('det A','det B'),
  '设 A 可逆，证明 x ↦ Ax/||Ax|| 从 S^M 到 S^M 的映射度是 det A。',
  'A|_{S^M} 的映射度与 det A 有什么关系？','@goal','@A@goal'
]
const draft=given+'。只有当 A 把单位球面 $S^M$ 映入自身时，才有球面自映射。结论是 $'+formula+
  '$。\n证明。'+'由正交性计算。'.repeat(80)+'综上，$A|\\_{S^M}$ 的映射度等于 $\\det A$。'
assert(solve(draft))
assert(!solve(draft+'请评价。'))
assert(!solve(draft.replace('映入自身','映入别处')))
for(const value of misses)assert.equal(solve(value),null,String(value))
const proof=solve.example()
for(const value of matches){assert(solve(value),value);assert.deepEqual(solve(value),proof,value)}
assert.notEqual(solve.example().nodes,proof.nodes)
const ordered=ProofSolver.checked(proof.nodes)
assert.deepEqual(ordered,proof.nodes)
const byId=Object.fromEntries(ordered.map(n=>[n.id,n]))
assert.deepEqual(byId.sign.from,['orthogonal','boundary'])
assert.deepEqual(byId.local.from,['fiber','sign'])
assert.deepEqual(byId.degree.from,['local','zero'])
assert.match(byId.local.detail[0],/唯一原像为 \$e_1\$.*局部度是 \$-1\$/)
assert.match(byId.sphere.detail[0],/A=2I/)
assert.match(byId.zero.text[0],/约化同调/)
assert.match(byId.degree.detail[0],/sgn.*det B/)
let formulas=0
function checkMath(tex){
  katex.renderToString(tex,{throwOnError:true,strict:'error',trust:false})
  formulas++
}
for(const n of ordered){
  C.cleanNode(n)
  checkMath(n.latex)
}
for(const field of [proof.title,proof.subject,proof.statement,...ordered.flatMap(n=>[n.title,n.text,n.detail].filter(Boolean))]){
  assert.equal(field.length,3)
  for(const text of field){
    assert(text.trim())
    C.parts(text).forEach((part,i)=>i%2?checkMath(C.mathSource(part)):assert(!part.includes('$')))
  }
}
for(const lang of ['zh','en','ja']){
  const src=C.tex({...proof,problem:proof.statement},lang,true,true)
  assert(src.includes(byId.degree.latex))
}
console.log('Sphere degree:',matches.length,'matches,',misses.length,'rejections,',formulas,'KaTeX checks.')

// Run with node prooflab/validate.mjs. Uses the site's bundled browser scripts and KaTeX.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const katex = require('../universe/vendor/katex.min.js')
globalThis.window = {}
for (const name of ['core', 'words', 'examples']) require('./' + name + '.js')
const { ProofCore: core, ProofWords: words, ProofExamples: examples } = window
const languages = ['zh', 'en', 'ja']

function localized(values, label) {
  assert(Array.isArray(values) && values.length === languages.length, label)
  values.forEach((s, i) => assert(typeof s === 'string' && s.trim(), label + ' ' + languages[i]))
}
for (const [key, value] of Object.entries(words)) localized(value.split('|'), key)
for (const type of core.types) assert(Object.hasOwn(words, type), type)

// A shared lemma, two independent uses and a conclusion requiring both.
function step(id, type, ...from) {
  return { id, type, from, title: 'Node ' + id, text: 'Claim ' + id }
}
const nodes = [
  step('result', 'conclusion', 'left', 'right'),
  step('left', 'deduction', 'shared', 'extra'),
  step('right', 'deduction', 'shared'),
  { ...step('shared', 'lemma', 'given'), detail: 'Additional explanation' },
  step('extra', 'hypothesis'),
  step('given', 'hypothesis')
]
function checkOrder(graph) {
  const visited = new Set()
  for (const node of core.order(graph)) {
    assert(!visited.has(node.id), 'Repeated step ' + node.id)
    for (const premise of node.from) assert(visited.has(premise), premise + ' must precede ' + node.id)
    visited.add(node.id)
  }
  assert.equal(visited.size, graph.length)
}
checkOrder(nodes)
assert(![...core.audit(nodes).values()].some(Boolean))
assert.deepEqual([...core.audit(nodes, 'right').keys()].sort(), ['given', 'right', 'shared'])
assert.equal(core.audit([step('x', 'lemma')]).get('x'), 'missing')
assert.equal(core.audit([step('x', 'definition')]).get(''), 'noGoal')
assert.equal(core.audit([step('x', 'hypothesis')]).get(''), 'noGoal')
assert.equal(core.audit([step('x', 'hypothesis')],'x').get(''), 'noGoal')
assert.equal(core.audit(nodes,'unknown').get(''), 'noGoal')
assert.equal(core.audit([step('a', 'hypothesis'), step('b', 'theorem'), step('c', 'goal', 'b')]).get(''), 'noPath')
const separateGoals=[
  step('ok','conclusion','given'),step('other','goal','independent'),step('later','conclusion','other'),
  step('independent','theorem'),step('given','hypothesis')
]
const mixed=core.audit(separateGoals)
assert.equal(mixed.get('ok'),'')
assert.equal(mixed.get('other'),'noPath')
assert.equal(mixed.get('later'),'gap')
for(const n of separateGoals) assert.equal(core.audit(separateGoals,n.id).get(n.id),mixed.get(n.id))
assert.deepEqual([...core.audit(separateGoals,'ok').keys()],['given','ok'])
assert.equal(core.audit([step('only','goal','fact'),step('fact','theorem')]).get('only'),'')
assert.equal(core.tex({problem:'Check both goals',nodes:separateGoals},'en').split('Proof gap').length-1,2)
assert.equal(core.audit([step('a', 'theorem'), step('b', 'hypothesis', 'a')]).get('b'), 'derived')
for (const flag of [{ pending: true }, { branch: 'flaw' }]) {
  const issues = core.audit(nodes.map(n => n.id === 'shared' ? { ...n, ...flag } : n))
  assert.equal(issues.get('shared'), 'unfinished')
  for (const id of ['left', 'right', 'result']) assert.equal(issues.get(id), 'gap')
}
function checkStale(changed, affected) {
  const graph = nodes.map(n => ({ ...n, status: 'plausible', report: 'Previous check' }))
  core.invalidate(graph, [changed])
  for (const n of graph) {
    const stale = affected.includes(n.id)
    assert.equal(n.status, stale ? 'stale' : 'plausible', n.id)
    assert.equal(n.report, stale ? undefined : 'Previous check', n.id)
  }
}
checkStale('given', ['given', 'shared', 'left', 'right', 'result'])
checkStale('extra', ['extra', 'left', 'result'])

const project = { problem: 'For $x>0$, prove $x^2>0$.', nodes }
const json = value => JSON.stringify({ ...project, ...value })
const fence = String.fromCharCode(96).repeat(3)
const imported = core.read(fence + 'json\n' + json({ mode: 'guide' }) + '\n' + fence)
const hinted=core.read(json({nodes:[{...step('h','goal'),hint:2,hintHistory:['one','two','unopened'],
  notes:[{q:'Check this',a:'Example',kind:'review'}]}]})).nodes[0]
assert.deepEqual(hinted.hintHistory,['one','two'])
assert.equal(hinted.notes[0].kind,'review')
assert.equal(core.cleanNode({...hinted,hint:0}).hintHistory,undefined)
assert.throws(()=>core.cleanNode({...hinted,hintHistory:['x'.repeat(16001)]}),/invalid/)
assert.equal(imported.mode, 'guide')
checkOrder(imported.nodes)
assert.throws(() => core.read('{'), /invalid/)
for (const invalid of [
  { nodes: [] }, { problem: ['one', 'two'] }, { nodes: [{ ...nodes[0], title: '' }] },
  { nodes: [step('__proto__', 'lemma')] }, { nodes: [step('a', 'unknown')] }
]) assert.throws(() => core.read(json(invalid)), /invalid/)
for (const [bad, expected] of [
  [[...nodes, nodes[0]], /duplicate/],
  [[step('x', 'lemma', 'x')], /cycle/],
  [[step('x', 'lemma', 'y'), step('y', 'lemma', 'x')], /cycle/],
  [[step('x', 'lemma', 'missing')], /badLink/],
  [[...nodes, step('x', 'lemma', 'given', 'given')], /badLink/]
]) assert.throws(() => core.read(json({ nodes: bad })), expected)

const fragment = core.tex(project, 'en', false, false)
assert(!fragment.includes('\\documentclass') && !fragment.includes('Additional explanation'))
assert.equal(fragment.split('\\begin{lemma}').length - 1, 1)
for (const node of nodes) {
  assert.equal(fragment.split(node.text).length - 1, 1)
  for (const premise of node.from) assert(fragment.indexOf('Claim ' + premise) < fragment.indexOf(node.text))
}
const full = core.tex(project, 'en', true, true)
assert(full.includes('Additional explanation') && full.includes('\\(x^2>0\\)'))
assert(core.tex({ ...project, problem: '50% & 1_2' }, 'en').includes('50\\% \\& 1\\_2'))
assert.throws(() => core.tex({ ...project, problem: '$\\input{file}$' }, 'en'), /unsafe/)

let formulas = 0
function render(formula) {
  katex.renderToString(formula, { throwOnError: true, strict: 'error', trust: false })
  formulas++
}
function checkText(values, label) {
  localized(values, label)
  for (const text of values) core.parts(text).forEach((part, i) => {
    if (i % 2) render(core.mathSource(part))
    else assert(!part.includes('$'), label + ' unmatched math delimiter')
  })
}

// Exercise data must be usable before any reference script is loaded.
assert(!window.ProofSolutions)
assert.equal(new Set(examples.map(e => e.id)).size, examples.length)
for (const id of ['compact', 'linear', 'projective', 'forms', 'lie', 'heat']) {
  assert(examples.some(e => e.id === id), 'Missing example ' + id)
}
for (const e of examples) {
  for (const key of ['problem', 'title', 'subject']) checkText(e[key], e.id + ' ' + key)
  assert.equal(e.hints.length, 4, e.id)
  e.hints.forEach((hint, i) => checkText(hint, e.id + ' hint ' + i))
  assert(e.nodes.every(n => !n.from.length && ['hypothesis', 'goal'].includes(n.type)), e.id)
  assert.deepEqual(e.nodes.filter(n => n.type === 'goal').map(n => n.id), ['g'])
  assert(core.audit(e.nodes).get('g'), e.id + ' exercise should be incomplete')
}
for (const e of examples) {
  require('./solutions/' + e.id + '.js')
  const solution = window.ProofSolutions[e.id]
  checkText(solution.mistake, e.id + ' mistake')
  for (const n of [...e.nodes, ...solution.nodes]) {
    for (const key of ['title', 'text']) checkText(n[key], [e.id, n.id, key].join(' '))
    if (n.detail || n.type !== 'goal') checkText(n.detail, e.id + ' details ' + n.id)
    if (n.latex) render(n.latex)
  }
  const graph = e.nodes.filter(n => n.type !== 'goal').concat(solution.nodes)
  const proof = core.read(JSON.stringify({ ...e, nodes: graph }))
  assert(graph.some(n => n.id === 'g' && n.type === 'conclusion'), e.id)
  checkOrder([...proof.nodes].reverse())
  assert(![...core.audit(proof.nodes).values()].some(Boolean), e.id + ' proof has gaps')
  assert.equal(core.audit(proof.nodes, 'g').size, graph.length, e.id + ' disconnected step')
  for (const [i, lang] of languages.entries()) {
    const gap = ['证明缺口', 'Proof gap', '未証明'][i]
    const doc = core.tex(proof, lang, true, true)
    assert(doc.includes('\\begin{theorem}') && doc.includes('\\begin{proof}') && doc.includes('\\end{document}'))
    assert(!doc.includes(gap) && !doc.includes('undefined'), e.id + ' ' + lang)
    assert(core.tex(e, lang, false, false).includes(gap), e.id + ' unmarked incomplete exercise')
  }
}
console.log('ProofLab checks passed for graph operations, imports, exports, ' +
  examples.length + ' examples, ' + languages.length + ' languages and ' + formulas + ' formulas.')

// An input statement by itself must produce a proof, never a disconnected goal.
globalThis.window.katex=katex
for(const name of ['rules-classic','rules-algebra','rules-analysis','rules-quadratic','rules-group','rules-matrix','rules-identity','rules-logic','rules-sets','derham-input','rules-derham','rules-manifold','rules-integral','solver'])require('./'+name+'.js')
const solver=window.ProofSolver
for(const problem of [
  '设M是连通的拓扑流形，证明任意两点p,q之间存在自动胚f使f(p)=q',
  '连通的拓扑流形任何两个点之间一定存在自动胚，就是转移自动胚',
  ...solver.samples.flatMap(([,inputs])=>inputs),
  '设M是一个联通拓扑流行，证明任何两点p，q之间一定存在autohomeo满足f(p)=q',
  '设 M 为连通的拓扑流形，对任两点 p 与 q，都存在 auto-homeomorphism f 使 f(p)=q。',
  '设 M 是连通无边界拓扑流形，给定 x、y，一定有 self-homeo g:M→M 满足 g(x)=y。',
  '设 M 是连通拓扑流形，对任意 p,q ∈ M，∃ f ∈ Homeo(M) 满足 f(p)=q。',
  'Let M be a connected topological manifold. For any two points p,q there exists an autohomeomorphism f with f(p)=q.',
  '对于联通拓扑流行M和任何两点p,q证明存在同胚使得f(p)=q',
  '对于连通拓扑流形M和任何两点p,q证明存在同胚使得f(p)=q',
  'H^0\\_{dR}(Z)无穷维','H^0_{dR}(Z)无穷维','证明 $H^{0}_{\\mathrm{dR}}(\\mathbb Z)$ 是无限维的',
  '证明 H^0_{dR}(Z)无穷维，其中Z是整数集','帮我解决一个H^0\\_{dR}(Z)无穷维',
  '证明整数集的零阶德拉姆上同调无穷维','H⁰_dR(ℤ) が無限次元であることを示せ。',
  '设 M 是有无穷多个连通分支的光滑流形，证明 H^0_{dR}(M) 无穷维。',
  '设 X 有3个连通分支。证明dim H^0_{dR}(X)=3','设 M 是紧致光滑流形。证明 H^0_{dR}(M) 有限维。',
  '计算 H^0_{dR}(S^0)','H^0_{dR}(R^n)','H^0_{dR}(R\\setminus Z)','H^0_{dR}(M)无穷维',
  "证明 A''=A", "证明 (A∪B)'=A'∩B'", '证明 A∩B⊆A','P → Q, P ⊢ Q',
  '证明 (AB)^T=B^TA^T','证明 (ABC)^{-1}=C^{-1}B^{-1}A^{-1}',
  '证明 a³+b³+c³−3abc=(a+b+c)(a²+b²+c²−ab−bc−ca)',
  '证明 √13 是无理数','Prove that √13 is irrational','√13 が無理数であることを示せ',
  '证明 n³−n 能被 6 整除','证明 x²+y²≥2xy','证明：任意收敛数列都有界。',
  '证明每个紧致度量空间都是完备的。','证明素数有无穷多个','证明有限整环是域',
  '设 G 是群，且对每个元素 a 都有 a²=e。证明 G 是阿贝尔群。',
  '证明 1+2+…+n=n(n+1)/2','证明 (x+y)²=x²+2xy+y²','证明实对称矩阵可正交对角化'
]) {
  const proof=solver.local(problem)
  assert(proof?.nodes?.length>=3,problem)
  checkOrder(proof.nodes)
  assert.equal(proof.nodes.at(-1).type,'conclusion')
  assert(![...core.audit(proof.nodes).values()].some(Boolean))
  for(const n of proof.nodes) {
    for(const key of ['title','text','detail'])checkText(n[key],problem+' '+key)
    if(n.latex)render(n.latex)
  }
  if(proof.statement)checkText(proof.statement,problem+' statement')
  for(const lang of languages)assert(core.tex({...proof,problem:proof.statement||problem},lang,true,true).includes('\\end{proof}'))
}
const original=solver.local('H^0\\_{dR}(Z)无穷维')
const mixedClaim='设M是一个联通拓扑流行，证明任何两点p，q之间一定存在autohomeo满足f(p)=q'
const understood=solver.local(mixedClaim)
assert.match(understood.statement[0],/无边界.*自同胚/)
assert.equal(understood.nodes.at(-1).type,'conclusion')
assert(solver.local(mixedClaim.replace('拓扑流行','带边界拓扑流形')).counterexample.includes('[0,1]'))
for(const [part,replacement] of [
  ['联通','不连通'],['联通',''],['拓扑流行','拓扑空间'],['一定存在','不存在'],
  ['一定存在','存在唯一的'],['autohomeo','diffeomorphism'],['autohomeo','autohomeo g'],
  ['f(p)=q','f(q)=q'],['f(p)=q','f(p)=q且f(q)=p']
])assert.equal(solver.local(mixedClaim.replace(part,replacement)),null,replacement)
const boundary=solver.local('对于连通带边界拓扑流形M和任何两点p,q证明存在同胚使得f(p)=q')
assert(understood.review.conditional)
assert.equal(boundary.conditional,false)
assert(boundary.correction.nodes.length>2)
assert(!solver.local(mixedClaim.replace('拓扑流行','无边界拓扑流形')).review)
assert(boundary.counterexample.includes('[0,1]'))
checkText(boundary.explanation,'manifold with boundary')
render(boundary.counterexample)
assert.equal(solver.local('对于连通拓扑空间M和任何两点p,q证明存在同胚使得f(p)=q'),null)
assert.equal(solver.local('对于不连通拓扑流形M和任何两点p,q证明存在同胚使得f(p)=q'),null)
assert(original.nodes.some(n=>n.latex.includes('\\prod_{n\\in \\mathbb{Z}}')))
assert.match(original.nodes.at(-1).latex,/=\\infty$/)
assert.match(solver.local('H^0_{dR}(Z)无穷维','设 Z 是连通光滑流形。').nodes.at(-1).latex,/=1$/)
assert.match(solver.local('H^0_{dR}(S^0)').nodes.at(-1).latex,/=2$/)
assert.match(solver.local('H^0_{dR}(M)无穷维').nodes.at(-1).latex,/\\iff/)
for(const wrong of ['H^1_{dR}(Z)无穷维','H^0_{dR,c}(Z)无穷维','H^0_{dR}(Z)无穷维且具有可数基','H^0_{dR}(Z)的基是所有单点指示函数'])assert.equal(solver.local(wrong),null)
assert.equal(solver.local('证明紧致度量空间上的连续实值函数一致连续。').example,'compact')
assert.equal(solver.local('证明每个连续函数都一致连续'),null)
assert.equal(solver.local('证明 √13 是无理数','',{ban:'反证法'}),null)
assert(solver.local('证明 4x²+4x+1>0').counterexample)
assert(solver.local('证明 x²+4x+2>0').counterexample)
assert.equal(solver.local('证明 AB 可逆'),null)
assert.equal(solver.local('证明 (AB)^{-1}=A^{-1}B^{-1}'),null)
assert.equal(solver.local('证明 $AB$ 可逆，并求其逆矩阵。','设 $A,B$ 是同阶可逆方阵。').nodes.at(-1).latex,'(AB)^{-1}=B^{-1}A^{-1}')
assert.equal(solver.local('证明 x²+y²≥2xy','x,y 为实数').source,'rules')
assert.equal(solver.local('证明 √13 是无理数','x,y 为实数'),null)
assert(solver.local('证明 (a+b)³=a³+b³').counterexample)
assert(solver.local('证明 √4 是无理数').counterexample)
assert(solver.local('证明 (P→Q)→(Q→P)').counterexample)
assert(solver.local('证明 A∪B⊆A').counterexample)
assert.equal(solver.local('证明 A∩B∪C=A'),null)
assert.throws(()=>solver.checked([step('a','hypothesis'),step('b','conclusion')]))
console.log('Direct proofs and counterexamples passed, including '+solver.samples.length*3+' localized samples.')

// Partial proof translations are durable, atomic and independent of layout.
{
require('./translate.js')
const translate=window.ProofTranslation
const project={id:'t',title:'実数乗の計算',proofLanguage:'ja',problem:'$x=1$',source:'ai',mode:'tree',
  tree:{nodes:[{id:'p',type:'definition',from:[],title:'定義',text:'$x=1$ である。',notes:[{q:'private',a:'secret'}]},
    {id:'q',type:'conclusion',from:['p'],title:'結論',text:'よって $x+1=2$ かつ $x<2$。',latex:'x+1=2'}]}}
const p1=translate.plan(project,'zh')
assert(!JSON.stringify(p1.batches).match(/secret|private|x\+1|x=1/))
assert.equal(p1.batches.length,1)
const zh=['实数次幂的计算','定义','[[M0]]。','结论','因此 [[M0]] 且 [[M1]]。']
const snapshot=JSON.stringify(project)
assert.throws(()=>p1.apply([...zh.slice(0,4),'[[M1]] 且 [[M0]]。']))
assert.equal(JSON.stringify(project),snapshot)
p1.apply(zh)
assert.equal(translate.plan(project,'zh').batches.length,0)
assert.equal(translate.plan(project,'ja').batches.length,0)
const savedTranslation=core.read(JSON.stringify({...project,nodes:project.tree.nodes}))
assert.match(core.tex(savedTranslation,'zh',false,true),/因此/)
assert.match(core.tex(savedTranslation,'ja',false,true),/よって/)
assert.equal(savedTranslation.nodes[0].text[0],'$x=1$。')
assert.throws(()=>core.cleanNode({...project.tree.nodes[0],title:[null,null,null]}))
const outdated=translate.plan(project,'en')
project.tree.nodes[1].text='編集した。'
assert.throws(()=>outdated.apply(zh))
const long='長い説明の続きです。'.repeat(380)+'$x=1$ である。'
project.tree.nodes[1].text=long.repeat(3)
const bigPlan=translate.plan(project,'en')
assert(bigPlan.batches.length>1)
for(const lines of bigPlan.batches){
  assert(lines.length<=100&&lines.join('').length<=7000&&lines.every(s=>s.length<=4000))
}
bigPlan.apply(bigPlan.batches.flat())
assert.equal(project.tree.nodes[1].text[1],long.repeat(3))
console.log('Translation batching, masking, import, TeX and atomic updates passed.')
}

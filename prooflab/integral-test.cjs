// Run with node prooflab/integral-test.cjs. No server or API key is needed.
const assert = require('node:assert/strict')
global.window = { katex: require('../universe/vendor/katex.min.js') }
require('./core.js')
require('./rules-integral.js')
require('./solver.js')
const { proveIntegral, ProofCore, ProofSolver, katex } = window

const spoken = '如果 f 在从0到1上的导函数连续的，它在0到1上积分是0，那么证明存在一个0到1之间的数，使得0到C的积分也是0。'
const tex = '设 f 在 [0,1] 上连续可微，且 $\\int_0^1 f(x)\\,dx=0$，证明存在 $c\\in(0,1)$ 使 $\\int_0^c f(x)\\,dx=0$。'
const unicode = '若函数 f 在闭区间 [0,1] 上连续，且 ∫₀¹ f(x)dx=0，则存在 c∈(0,1)，使得 ∫₀ᶜ f(t)dt=0。'
const english = 'Let f be continuous on [0,1] with ∫_0^1 f=0. Show that there exists c in (0,1) such that ∫_0^c f=0.'
const japanese = '関数 f は [0,1] 上で連続であり、∫₀¹ f(x)dx=0 とする。∫₀ᶜ f(x)dx=0 を満たす c∈(0,1) が存在することを示せ。'
const smooth = [
  spoken, tex, unicode.replace('连续', '连续可导'),
  '如果 f 的导数在 [0,1] 上连续，并且从0到1的积分为零，那么证明存在一个介于0和1之间的数c，使得从0到c的积分也等于零。',
  '设 f∈C¹([0,1])，∫[0,1]f=0，求证存在0<c<1使∫[0,c]f=0。',
  '设 \\(f\\in C^{1}[0,1]\\)，且 \\(\\int_{0}^{1} f(t)\\,\\mathrm{d}t=0\\)，证明 \\(\\exists c\\in(0,1)\\) 使 \\(\\int_{0}^{c} f(t)\\,dt=0\\)。',
  '设 f 在 [0,1] 上一阶导数连续，且 f 在 [0,1] 上的积分等于0，证明存在一个数c满足0<c<1，使得 f 在 [0,c] 上的积分也等于0。',
  'f′∈C[0,1]，\\int\\limits^{1}_{0}f(x)dx=0 \\rightarrow \\exists\\,c\\in(0,1), \\int^{c}_{0}f(x)dx=0',
  "若 f'(x) 在 [0,1] 上连续，∫0^1 f(x)dx=0，证明存在 c∈(0,1) 使 ∫0^c f(x)dx=0。",
  'If f has a continuous derivative on [0,1] and the integral of f from 0 to 1 is zero, prove that there is a c strictly between 0 and 1 such that the integral of f from 0 to c is also zero.',
  english.replace('continuous', 'continuously differentiable'),
  japanese.replace('連続', '連続微分可能'),
  'f の導関数は [0,1] 上で連続であり、∫_0^1 f=0 ならば、ある c∈(0,1) が存在して ∫_0^c f=0 が成り立つことを証明せよ。'
]
const continuous = [
  unicode, english, japanese,
  'f∈C[0,1], int_0^1 f(x)dx=0 ⇒ ∃ c∈(0,1): int_0^c f(x)dx=0',
  '设 f 是闭区间 [0,1] 上的连续函数，且 ∫₀¹ f(x)dx=0，试证明存在 c∈(0,1)，使 ∫₀ᶜ f(x)dx=0。'
]
const reject = [
  null, undefined, 1, {}, '', '证明介值定理', '设 f 连续，求积分。', 'x'.repeat(601) + tex,
  spoken.replace('0到1之间', '闭区间[0,1]内'), spoken.replace('证明', '用罗尔定理证明'),
  spoken.replace('证明', '证明不'), spoken.replace('积分是0', '积分是1'),
  tex.replace('(0,1)', '[0,1]'), tex.replace('(0,1)', '(0,1]'), tex.replace('存在', '对所有'),
  tex.replace('证明', '且 f(0)f(1)>0，证明'), tex.replace('证明', '且 f(0)=f(1)，证明'),
  tex.replace('证明', '且 f 在两端取同号值，证明'), tex.replace('证明', '请不用介值定理证明'),
  tex.replace('\\int_0^c f(x)\\,dx=0', 'f(c)=0'), tex.replace('^c', '^1'), tex.replace('^1', '^2'),
  tex.replace('^c', '^d'), tex.replace('c\\in', 'd\\in'), tex.replace('连续可微', '不连续'),
  tex.replace('f(x)', 'F(x)'), tex.replace('f(x)', 'g(x)'), tex.replace('f(x)', 'f(t)'),
  tex.replace('f(x)', "f'(x)"), tex.replace('f(x)', 'f(x)^2'), tex.replace('[0,1]', '(0,1)'),
  tex.replace('c\\in(0,1)', '0<c<.1'), tex.replace('dx=0$。', 'dx=0!$。'),
  tex + '还要证明唯一性。', english.replace('with', 'with f(0)f(1)>0 and'),
  english.replace('c in (0,1)', '0≤c≤1'), english.replace('∫_0^c f', 'f(c)'),
  'Without using the intermediate value theorem, ' + english, japanese.replace('(0,1)', '[0,1]'),
  japanese.replace('連続', '単調'), '@d@z1∃@a@zc'
]
for (const problem of reject) assert.equal(proveIntegral(problem), null, String(problem))

let formulas = 0
function render(latex) {
  katex.renderToString(latex, { throwOnError: true, strict: 'error', trust: false })
  formulas++
}
for (const [cases, space] of [[smooth, 'C^1'], [continuous, 'C']]) {
  const result = proveIntegral(cases[0])
  assert(result)
  for (const problem of cases) assert.deepEqual(proveIntegral(problem), result, problem)
  const { counterexample, explanation, correction } = result
  assert.match(counterexample, /f\(x\)=2x-1.*c\(c-1\)/)
  render(counterexample)
  const graph = ProofSolver.checked(correction.nodes)
  assert.deepEqual(graph, correction.nodes)
  assert.equal(graph.at(-1).type, 'conclusion')
  const byId = Object.fromEntries(graph.map(n => [n.id, n]))
  assert(byId.given.latex.includes('f\\in ' + space + '([0,1])'))
  assert.equal(byId.endpoints.latex, 'f(0)f(1)>0')
  assert.deepEqual(byId.intervals.from, ['given', 'endpoints'])
  assert.deepEqual(byId.signs.from, ['primitive', 'intervals'])
  assert.equal(byId.signs.latex, 'F(a)F(b)<0')
  assert.equal(graph.at(-1).latex, '\\int_0^c f(x)\\,dx=0')
  for (const node of graph) render(node.latex)
  for (const texts of [correction.title, correction.subject, ...graph.flatMap(n => [n.title, n.text])]) {
    assert.equal(texts.length, 3)
    for (const text of texts) {
      assert(text.trim())
      ProofCore.parts(text).forEach((part, i) => i % 2 ? render(ProofCore.mathSource(part)) : assert(!part.includes('$')))
    }
  }
  for (const texts of [explanation, correction.statement, correction.change, correction.proof]) {
    assert.equal(texts.length, 3)
    for (const text of texts) {
      assert(text.includes('\n\n') && text.includes('$'))
      ProofCore.parts(text).forEach((part, i) => i % 2 ? render(ProofCore.mathSource(part)) : assert(!part.includes('$')))
    }
  }
  for (let i = 0; i < 3; ++i) {
    assert(explanation[i].includes("f'(x)=2") && explanation[i].includes('F(c)<0'))
    assert(correction.statement[i].includes(space + '([0,1])') && correction.statement[i].includes('f(0)f(1)>0'))
    assert.equal(proveIntegral(correction.statement[i]), null)
    assert(correction.proof[i].includes('F(a)>0>F(b)') && correction.proof[i].includes('F(a)<0<F(b)'))
    assert(correction.proof[i].includes('c\\in(a,b)\\subset(0,1)'))
  }
}
console.log('Integral repair passed:', smooth.length + continuous.length, 'matches,', reject.length, 'rejections,', formulas, 'KaTeX checks.')

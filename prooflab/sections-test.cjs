// Run with node prooflab/sections-test.cjs.
const assert = require('node:assert/strict')
global.window = {}
require('./sections.js')
const { split } = window.ProofSections

const preamble = '设椭圆 `C:x2a2+y2b2=1 (a>b>0)` 的离心率为 `223`，下顶点为 `A`，右顶点为 `B`，`∣AB∣=10`。'
const first = '求椭圆 `C` 的标准方程；'
const shared = '已知动点 `P` 不在 `y` 轴上，点 `R` 在射线 `AP` 上，且满足 `∣AR∣⋅∣AP∣=3`。'
const left = '设 `P(m,n)`，求点 `R` 的坐标（用 `m,n` 表示）；'
const right = '设 `O` 为坐标原点，`Q` 是椭圆上的动点，直线 `OR` 的斜率为直线 `OP` 的 3 倍，求 `∣PQ∣` 的最大值。'
const ellipse = [preamble, '(1) '+first, '(2) '+shared, '(i) '+left, '(ii) '+right].join('\n\n')
const expected = [
  { id:'(1)', question:first },
  { id:'(2)(i)', question:shared+'\n'+left },
  { id:'(2)(ii)', question:shared+'\n'+right }
]
assert.deepEqual(split(ellipse), expected)
assert.deepEqual(split(ellipse,true),expected.map(s=>({...s,stem:preamble})))
assert.deepEqual(split(ellipse.replaceAll('`','')), expected.map(p => ({...p, question:p.question.replaceAll('`','')})))
assert.deepEqual(split(ellipse.replaceAll('\n\n',' ')), expected)
assert.deepEqual(split(ellipse.replace('(1)','（１）').replace('(2)','（２）').replace('(i)','（ⅰ）').replace('(ii)','（ⅱ）')), expected)

const en = 'Let x>0. (1) Find f(1); (2) Assume x<3: (i) Prove x²<9; (ii) Using (1), calculate f(2).'
assert.deepEqual(split(en), [
  { id:'(1)', question:'Find f(1);' },
  { id:'(2)(i)', question:'Assume x<3:\nProve x²<9;' },
  { id:'(2)(ii)', question:'Assume x<3:\nUsing (1), calculate f(2).' }
])
const pairs = [
  '（１）点 P(1,2) の座標を求めよ。（２）三角形の面積を求めよ。',
  'Let f be continuous.\r\n 1. Prove f is bounded.\r\n 2. Show f attains a maximum.',
  '题目：① 求 f(1)；② 由 (1) 求 f(2)。', '⑴ 求 x；⑵ 求 y。',
  '１、求 x。\n２、证明 x>0。', '1) Prove X.\n2) Prove Y.',
  '(1) Find x (2) Show x is positive.',
  '（1）解方程 x+1=0；（2）化简 (x+1)²。',
  '(1) Maximize the function in Eq. (1). (2) Minimise the function in Eq. (2).',
  '(1) Find P(1,2) and Q(2,3). (2) Use (1) to show that |PQ| = √2.',
  '(1) 求 $f(1)+f(2)$；(2) 求 `g(1)` 及 `g(2)`。',
  '(1) 计算 1.25 × 2.5；(2) 证明结果小于 4。',
  '(1) Prove $A$. \\[x=1 \\tag{2}\\] (2) Show $B$.',
  '次の問いに答えよ。\n（1）関数の最大値を求めよ。\n（2）最小値を求めよ。'
]
for (const text of pairs) assert.deepEqual(split(text).map(p => p.id), ['(1)','(2)'], text)
assert.deepEqual(split('(I) Prove A; (II) Prove B.').map(p=>p.id), ['(i)','(ii)'])
assert.deepEqual(split('(a) Find x; (b) Find y.').map(p=>p.id), ['(a)','(b)'])
assert.deepEqual(split('(1)(i) 求 x；(ii) 求 y；(2) 求 z。'), [
  {id:'(1)(i)',question:'求 x；'}, {id:'(1)(ii)',question:'求 y；'}, {id:'(2)',question:'求 z。'}
])
assert.deepEqual(split('(1) Find x (2) (i) Show y>0 (ii) Show y<1').map(p => p.id), ['(1)','(2)(i)','(2)(ii)'])
const numbered = n => Array.from({length:n}, (_, i) => '('+(i+1)+') Find x'+i).join('\n')
assert.equal(split(numbered(12)).length, 12)
const rejects = [
  '', null, {}, undefined, 'Find the distance between (1,2) and (2,3).',
  '求 f(1) 和 f(2) 的和。', 'Calculate f (1) and f (2).', 'What follows from (1) and (2)?',
  '1.25 × 4 = 5\n2.5 × 2 = 5\nProve these identities.',
  'x+y=3  (1)\nx-y=2  (2)\nCalculate x and y.',
  '(1) x+y=3\n(2) x-y=2\nFind x and y.',
  'Suppose:\n(1) x is positive\n(2) y is negative.\nProve xy<0.',
  '\\begin{aligned}\n(1) & \\text{Find x} \\\\\n(2) & \\text{Find y}\n\\end{aligned}',
  '$$ (1) \\text{Prove A}; (2) \\text{Prove B} $$', '`(1) Find x; (2) Find y`',
  'Find x.', '(1) Find x.', '(2) Find x; (3) Find y.', '(1) Find x; (3) Find y.',
  '(1) Find x; (1) Find y.', '(1) Find x; (2) Find y; (4) Find z.',
  '(1) Find x; (2)', '(1)(2) Find y.', '(1) Find x; (2) Find y; (i) Find z.',
  '(1) Find x; (2) Given y: (i) Find y; (iii) Find z.',
  '(1) Find x; (2) Given y: (ii) Find y; (iii) Find z.',
  '(1) Find x; (2) Given y: (a) Find y; (ii) Find z.', numbered(13)
]
for (const text of rejects) assert.deepEqual(split(text), [], String(text))
console.log('Section splitting passed:', pairs.length + 10, 'multipart inputs,', rejects.length, 'rejected inputs.')

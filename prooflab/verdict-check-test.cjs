// No model or network. Test both sides of the recheck decision.
const assert=require('node:assert/strict')
globalThis.window={}
require('./verdict-check.js')
const {conflicts}=window.ProofVerdict
const counter=(message,correction)=>({verdict:'counterexample',message,correction})
const read=message=>({verdict:'explanation',message})
const repair=(change,proof='故命题成立。',statement='若 $x>0$，则 $x^2>0$。')=>({change,proof,statement})
const problem='证明R^3中二维可定向紧致曲面上面\\int_S|K|dA\\geq4\\pi(1+g)'
for(const message of [
  '原命题实际上成立，可以直接证明。','原命题是正确的。','命题确实为真。','不需要修改，可以证明！',
  '假反例。','这个例子并不是反例。','反例不满足原命题的假设。','这个反例不成立。','原命题可证。',
  '取零，但零不满足已知条件。','无需补充任何额外条件。',
  '无需修改任何条件。','前面的反例违反了题设，原题是对的。','原命题本身没错。',
  '无需修改命题，可以证明。','需要修改的是证明，不是命题。',
  '我的反例有误，原命题完全正确。','原题的证明如下。','原命题不需要修改，若约定曲面无边界则可以证明。',
  '这一反例中的圆盘带边界，因此不是原命题的反例。','The original claim does not need to be modified.',
  'The original statement actually holds.','No correction is necessary.','This is not a valid counterexample.',
  'The claim holds without modification.',
  '元の命題は正しい。','修正の必要はありません。','これは反例ではありません。'
])assert.equal(conflicts(counter(message),{problem}),true,message)

for(const fix of [
  repair('无需修改，直接证明即可。'),repair('不需要做任何修正。'),repair('更正','原命题确实成立。'),
  repair('通常约定曲面不带边界，因此无需修改原命题。'),
  repair('No changes are needed.'),repair('条件を変更','元の命題は成り立つ。'),
  repair('补充条件','证明。','R^3中二维可定向紧致曲面上面 $\\int_S |K|\\,dA\\geq 4\\pi(1+g)$。')
])assert.equal(conflicts(counter('原命题不成立。',fix),{problem}),true,fix.change)
for(const message of [
  '命题错了要修改。经过检查，不需要修改，可以证明！','命题错了要修改。后来发现不需要修改，可以证明？！',
  '原命题不成立。计算得 $a=1$。所以原命题成立。',
  'The claim is false. In fact, the original statement is true.',
  '元の命題は偽である。元の命題は成り立つ。'
])assert.equal(conflicts(read(message)),true,message)
assert(conflicts({nodes:[{title:'命题错误'},{text:'计算。',detail:'因此原命题成立。'}]}))
assert(conflicts(counter('A',repair('B','C','x>0.')),{problem:'Entire task',section:{question:'Prove that $x>0$'}}))

for(const message of [
  '如果允许带边界，则原命题不成立。无边界时，原命题成立。','若要求无边界，这就不是反例。',
  '若 $x>0$，则命题成立。','原命题证明错误。','无法证明原命题成立。','这不是反例吗？',
  '在增加条件后，原命题成立。','假设原命题成立，则得到矛盾。','原命题不成立。','原命题并非正确。',
  '不能由此推出原命题成立。','修正命题成立，然而原命题不成立。',
  '有待判断原命题是否成立。','不能说明原命题成立。','这里满足所有前提，但不满足结论。',
  'Suppose the original claim is true. This contradicts the example.','Assume the original claim is true.',
  'The claim is true if we require positivity.','The original claim is not true.',
  '元の命題は成り立つとは限らない。','元の命題は真であると仮定すると矛盾する。'
])assert.equal(conflicts(counter(message),{problem}),false,message)
for(const fix of [
  repair('无需修改结论，只需增加条件。'),repair('反例不满足条件。','修正后的命题成立。'),
  repair('Require positivity.','The claim holds.'),repair('正の数に限る。','修正後の命題は正しい。')
])assert.equal(conflicts(counter('原命题不成立。',fix),{problem}),false,fix.change)
for(const [question,statement,given] of [
  ['证明 $x>0$','$x\\ge 0$'],['证明 $x>0$','$X>0$'],['x^2=1','x^2=-1'],['x²=1','x2=1'],
  ['∀x, P(x)','∃x, P(x)'],['1.5<2','15<2'],['x∈(1,2)','x∈(12)'],['P','P','Q'],
  ['If A, then B.','If A and C, then B.'],['证明 x=1','证明 x=-1']
])assert.equal(conflicts(counter('A',repair('B','C',statement)),{problem:question,given}),false,question)
assert(!conflicts(read('假设原命题不成立。矛盾，故原命题成立。')))
assert(!conflicts(read('The claim is true.')))
assert(!conflicts({nodes:[{text:'证明原命题成立。'}]}))
assert(!conflicts({verdict:'unresolved',message:'不能证明原命题成立，也不能证明原命题不成立。'}))
console.log('ProofLab verdict consistency checks passed.')

// Run with node prooflab/ai-result-test.cjs. No provider or network required.
'use strict'
const assert = require('node:assert/strict')
globalThis.window = {katex:require('../universe/vendor/katex.min.js')}
for (const name of ['core', 'solver', 'ai-result']) require('./' + name + '.js')
const {parse} = window.ProofAIResult
const {forReading} = window.ProofAIResult
const {tex, audit} = window.ProofCore
const given = {id:1, type:'hypothesis', title:'条件', text:'设 $x\\in\\mathbb{R}$.', from:[]}
const end = {id:'2', type:'conclusion', title:'結論', text:'The square is nonnegative.', from:['1']}
const answer = {verdict:'proof', title:'Squares', subject:'Algebra', steps:[end, given]}
function example(...steps) { return parse({...answer, steps}) }
const graph = example(
  {...end, from:[3,'4'], latex:'$$ x^2 \\\\geq 0 $$', pending:true, x:8, notes:[{a:'ignored'}]},
  given,
  {id:'3', from:[1], type:'deduction', title:'Case I', text:'For $x\\ge 0$, multiply by $x$.'},
  {id:4, from:['1'], type:'deduction', title:'Case II', text:'For \\(x<0\\), use $(-x)^2=x^2$.'}
)
assert.equal(graph.source, 'ai')
assert.equal(window.ProofCore.read(JSON.stringify({...graph,source:'deepseek',problem:'x'})).source,'ai')
assert.equal(graph.title, answer.title)
assert.equal(graph.subject, answer.subject)
assert.deepEqual(graph.nodes.map(n=>n.id), ['1','3','4','2'])
assert(![...audit(graph.nodes).values()].some(Boolean))
const last = graph.nodes.at(-1)
assert.deepEqual(last.from, ['3','4'])
assert.equal(last.latex, 'x^2 \\geq 0')
assert.equal(last.pending, false)
assert(!('notes' in last || 'x' in last))
assert.equal(graph.nodes[0].latex, '')
for (const lang of ['zh','en','ja']) {
  const source = tex({...graph, problem:'$x^2\\ge 0$'}, lang, true, true)
  assert(source.includes('\\[x^2 \\geq 0\\]'))
}
const matrix = '\\begin{pmatrix}1&0\\\\0&1\\end{pmatrix}'
for (const latex of [matrix, matrix.replaceAll('\\','\\\\')]) {
  const n = example(given, {...end, text:null, latex:'\\[' + latex + '\\]'}).nodes[1]
  assert.equal(n.latex, matrix)
  assert(n.text.includes(matrix))
}
assert.equal(example(given, {...end, latex:'$\\\\frac{1}{2}$'}).nodes[1].latex, '\\frac{1}{2}')
const chain = Array.from({length:28}, (_,i)=>({...end, type:'deduction', id:i+2, from:[i+1]}))
assert.equal(example(given, ...chain, {...end, id:30, from:[29]}).nodes.length, 30)
assert.throws(()=>example(given, ...chain, {...chain[0], id:30, from:[29]}, {...end, id:31, from:[30]}), /invalid/)
for (const verdict of ['counterexample', 'unresolved']) {
  const message = '取 $x=0$。'
  assert.deepEqual(parse({verdict, message, steps:[end]}), {verdict, message})
  assert.throws(()=>parse({verdict, message:'  '}))
}
for (const input of [null, {}, 'proof', {...answer, verdict:'guess'}, {...answer, title:[]},
  {...answer, steps:[]}, {...answer, steps:[null,end]}, {...answer, steps:Array(31).fill(end)}])
  assert.throws(()=>parse(input), /invalid/)
for (const steps of [
  [given, {...end, id:'1'}], [given, {...end, from:[3]}], [given, {...end, from:[1,'1']}],
  [given, {...end, from:[2]}], [{...given, from:[2]}, end], [given, {...end, from:[]}],
  [given, end, {...given, id:3}], [given, end, {...end, id:3}], [given, {...end, type:'goal'}],
  [given, {...end, type:'deduction'}], [{...given, type:'lemma'}, end], [given, {...end, type:'script'}],
  [given, {...end, id:'__proto__'}], [given, {...end, id:1.2}], [given, {...end, from:'1'}],
  [given, {...end, text:' '}], [given, {...end, latex:5}], [given, {...end, detail:'x'.repeat(4001)}]
]) assert.throws(()=>example(...steps))

function checkUnsafe() {
  for (const latex of ['\\input{file}', '\\\\write18{command}', '\\href{a}{b}', '\\htmlClass{x}{y}',
    '\\def\\x{1}', '\\csname input\\endcsname', '\\includegraphics{a}', '\\begin{document}',
    '\\end{proof}', 'x^^41', 'x%hidden', 'x}', '{x', 'x\\', '{'.repeat(41)+'}'.repeat(41)]) {
    assert.throws(()=>example(given, {...end, latex}))
    for (const key of ['title','text','detail'])
      assert.throws(()=>example(given, {...end, [key]:'$'+latex+'$'}))
    assert.throws(()=>parse({verdict:'counterexample', message:'\\('+latex+'\\)'}))
  }
}
checkUnsafe()
const repair={verdict:'counterexample',message:'取 $x=0$。',correction:{statement:'$x^2\\ge 0$',change:'允许等号',proof:'平方非负。'}}
assert.deepEqual(parse(repair),repair)
for(const proof of [null,'',42,'a'.repeat(16001)])
  assert.deepEqual(parse({...repair,correction:{...repair.correction,proof}}),{verdict:repair.verdict,message:repair.message})
const badRepair={...repair,correction:{...repair.correction,proof:'$\\input{file}$'}}
assert.throws(()=>parse(badRepair))
assert(forReading(badRepair).plain)
const recovered=forReading({verdict:'proof',steps:[given,
  {...end,title:'A'.repeat(210),text:'$x$ and $\\unknown{z}$',latex:'\\input{file}',detail:'x'.repeat(4100)}]})
assert.deepEqual(recovered.nodes[1].from,['1'])
assert.equal(recovered.nodes[1].latex,'')
assert.equal(recovered.nodes[1].detail.length,4100)
assert.equal(recovered.title,recovered.nodes[1].title)
const safeTex=tex({...recovered,problem:'x'},'en',false,true)
assert(!safeTex.includes('\\input')&&!safeTex.includes('\\unknown'))
assert(safeTex.includes('\\(x\\)')&&safeTex.includes('unknown'))
for(const from of [[2],[],['no'],[1,1]]){
  assert.equal(forReading({...answer,steps:[given,{...end,from}]}).verdict,'explanation')
}
const readable=forReading({verdict:'proof',steps:[{title:'A',text:'$x$ is real.'},{text:'This conclusion remains readable.',from:['bad']}]})
assert.equal(readable.verdict,'explanation')
assert(readable.message.includes('conclusion remains readable.'))
assert.equal(readable.nodes,undefined)
assert(forReading({verdict:'explanation',message:'$\\input{private}$'}).plain)
assert.throws(()=>forReading({verdict:'proof',steps:[]}))
assert.throws(()=>forReading({verdict:'explanation',message:' '.repeat(12)}))
assert.throws(()=>forReading({verdict:'explanation',message:'x'.repeat(16001)}))
assert.equal(forReading({verdict:'counterexample',message:'There is a counterexample.'}).verdict,'counterexample')
assert.throws(()=>example(given, {...end, latex:'\\frac{1}'}), /invalid/)
delete window.katex
checkUnsafe()
assert.equal(parse(answer).nodes.length, 2)
console.log('ProofLab AI result checks passed.')

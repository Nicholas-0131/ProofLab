// Turn the supplied argument into an editable reading order. The failed
// conjecture is never a premise of the proof of its replacement.
(function(){
  'use strict'
  const C=window.ProofCore
  const hasText=s=>typeof s==='string'&&s.trim()
  const words={
    proof:['修正后的证明','Proof of the corrected statement','修正後の証明'],
    counter:['反例','Counterexample','反例'],
    change:['修正条件','Revised conditions','条件の修正'],
    witness:['选取反例','Choose a counterexample','反例をとる'],
    step:['推导','Step','推論'],
    verify:['检验反例','Check the example','反例の検証'],
    result:['得到结论','Conclusion','結論'],
    refute:['否定原命题','Refutation','元の命題の否定'],
    refuted:['这个反例说明原命题不成立。','The example disproves the original claim.','この反例により元の命題は成り立たない。'],
    target:['下列命题存在反例。','The following claim has a counterexample.','次の命題には反例がある。']
  }

  // A reading-only reply can contain unsupported TeX. Preserve valid math
  // verbatim and keep the rest as literal prose in both the graph and TeX.
  const literal=s=>s.replace(/\$/g,'＄').replace(/\\(?=[()[\]])/g,'＼')
  function safe(s){
    return C.parts(s).map((part,i)=>
      i%2&&window.ProofAIResult.readableFormula(part)?part:literal(part)).join('')
  }

  // Split only prose. Keep whitespace on the preceding card so joining
  // the cards reproduces the answer, including multiline display math.
  function steps(s){
    const chunks=[]
    let current=''
    C.parts(s).forEach((part,i)=>{
      if(i%2){current+=part;return}
      let offset=0
      for(const m of part.matchAll(/\n\s*|[。！？；!?;]+[」』”’）]*\s*|\.[”’"')]*(?=\s|$)\s*|[，、](?=故|于是|因此|所以|从而|よって|したがって)|,\s+(?=so\b|thus\b|hence\b|therefore\b)/gi)){
        const end=m.index+m[0].length
        current+=part.slice(offset,end)
        offset=end
        if(!current.trim()||/^\s*\d+\.\s*$|(?:e\.g|i\.e|Fig|Eq)\.\s*$/i.test(current))continue
        chunks.push(current)
        current=''
      }
      current+=part.slice(offset)
    })
    if(current.trim())chunks.push(current)
    else if(current)chunks[chunks.length-1]+=current
    // Keep a single conclusion and a maximum of 30 nodes without discarding
    // sentences. A very long proof may have several sentences per card.
    if(chunks.length<=29)return chunks
    return Array.from({length:29},(_,i)=>chunks.slice(
      Math.floor(i*chunks.length/29),Math.floor((i+1)*chunks.length/29)).join(''))
  }

  function excerpt(claim){
    // Never cut a formula in half in the library or project header.
    let value=''
    for(const [i,part] of C.parts(claim).entries()){
      const s=i%2?part:part.replace(/\s+/g,' ')
      if(value.length+s.length<=48)value+=s
      else {
        if(i%2&&value.trim().length>=12)return value.trimEnd()+'…'
        const tail=i%2?literal(C.mathSource(s)):s
        return (value+Array.from(tail).slice(0,48-value.length).join('')).trimEnd()+'…'
      }
    }
    return value
  }

  function build(review,original,lang){
    if(review?.verdict!=='counterexample'||!hasText(review.message))throw Error('invalid')
    const index=['zh','en','ja'].indexOf(lang)
    const tr=label=>label[index]||label[0]
    const c=review.correction
    const fixed=c&&[c.statement,c.proof,c.change].every(hasText)
    const claim=safe(fixed?c.statement:hasText(original)?original:'')
    const subject=tr(fixed?words.proof:words.counter)
    const title=subject+' · '+excerpt(claim||safe(review.message))
    const target=tr(words.target)+'\n'
    const statement=fixed?claim:claim&&target.length+claim.length<=16000?target+claim:title
    const nodes=[]
    function add(type,title,text,detail=''){
      nodes.push(C.cleanNode({id:'repair-'+(nodes.length+1),type,title,text,detail,
        from:nodes.length?[nodes[nodes.length-1].id]:[]}))
    }
    const message=safe(review.message)
    const parts=steps(fixed?safe(c.proof):message)
    if(fixed)add('definition',words.change,safe(c.change),message)
    else add('definition',words.witness,parts.shift())
    const last=fixed?parts.pop():tr(words.refuted)
    parts.forEach((text,i)=>{
      const heading=fixed?words.step:words.verify
      add('deduction',heading.map(label=>label+' '+(i+1)),text)
    })
    add('conclusion',fixed?words.result:words.refute,last)
    return {title,subject,statement,nodes:window.ProofSolver.checked(nodes),source:'ai'}
  }
  window.ProofRepairGraph={build}
})()

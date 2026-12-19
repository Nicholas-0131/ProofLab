// Recover the order of a prose answer, not a set of inferred premises.
// Every card contains a contiguous slice of the supplied answer.
(function(){
  'use strict'
  const C=window.ProofCore
  const label=['解答步骤','Solution steps','解答の流れ']
  // Only obvious refusals or refutations. Do not bar proof by contradiction.
  const skip=[
    /^(?:抱歉|很抱歉|对不起|信息不足|条件不足|题意不清|请(?:先)?(?:提供|补充|澄清)|(?:我|本题|这个问题|该问题)?(?:暂时|目前|现在|暂)?(?:无法|不能)(?:确定|判断|推导|回答|解答|证明|完成|提供|解决|给出))/,
    /^(?:(?:该|原|此|这个)?命题(?:是)?(?:错误|不成立|为假)|反例[：:]|(?:以下|下面)给出(?:一个)?反例)/,
    /^(?:sorry\b|i(?:'m| am) sorry\b|(?:i |we )?(?:can(?:not|'t)|am unable to|are unable to)\b|(?:there is )?(?:not enough|insufficient) (?:information|data)|please (?:clarify|provide))/i,
    /^(?:(?:the |this )?(?:original )?(?:claim|statement|proposition) is (?:false|incorrect)|(?:a )?counterexample\b)/i,
    /^(?:申し訳|情報が不足|条件が不足|(?:証明|解答|回答)できません|(?:元の|この)?命題は(?:偽|成り立たない)|反例[：:])/
  ]
  const literal=s=>s.replace(/\$/g,'＄').replace(/\\(?=[()[\]])/g,'＼')
  function prepare(raw){
    // Undo an extra JSON escaping pass, while leaving matrix row breaks intact.
    if(!/(?:^|[^\\])\\begin\s*\{/.test(raw)){
      if(/\\\\(?:begin\s*\{|[([])/.test(raw))raw=raw.replace(/\\\\/g,'\\')
      else raw=raw.replace(/\\\\(?=[a-zA-Z|{}])/g,'\\')
    }
    let text='',mask=''
    for(const [i,part] of C.parts(raw).entries()){
      const safe=i%2&&window.ProofAIResult.readableFormula(part)
      const piece=safe?part:literal(part)
      text+=piece
      // Fixed offsets keep punctuation and line breaks in math invisible.
      // Invalid math is displayed literally and never passed into a TeX field.
      mask+=i%2&&piece.length<=16000?'\0'+'\x01'.repeat(piece.length-1):piece
    }
    return {text,mask}
  }
  const numbered=/^(?:(?:step|part|case)\s*)?(?:\d{1,4}(?:\.(?!\d)|[)、:：])|[A-Z]\.\s+|[（(](?:\d+|[ivx]+|[a-h])[)）]|[①-⑳]|[一二三四五六七八九十]+、)\s*/i
  const boundary=/\r?\n\s*|[。！？；!?;]+[」』”’）]*\s*|\.[”’"')]*(?=\s|$)\s*|[，、]\s*(?=故|于是|因此|所以|从而|综上|よって|したがって|従って)|,\s+(?=thus\b|hence\b|therefore\b)/gi
  const abbreviation=/\b(?:e\.g|i\.e|cf|fig|eq|thm|prop|def|no|resp|vs|dr|prof|mr|mrs)\.\s*$/i
  const lead=/^(?:步骤\s*[一二三四五六七八九十\d]+|第[一二三四五六七八九十\d]+步|证明|解答?|証明|proof|(?:step|case|part)\s*\d+)[.。：:]?$/i
  function cuts(mask){
    const ends=[]
    let start=0
    for(const match of mask.matchAll(boundary)){
      const end=match.index+match[0].length
      const sentence=mask.slice(start,end).trim()
      if(!sentence||lead.test(sentence)||abbreviation.test(sentence))continue
      const heading=numbered.exec(sentence)
      if(heading?.[0]===sentence||/^[a-z]\.$/i.test(sentence))continue
      if(match[0].startsWith('\n')&&sentence.length<=90&&!sentence.includes('\n')&&
        (heading||/^#{1,4} |^\*\*|[:：]$/.test(sentence))&&!numbered.test(mask.slice(end,end+32)))continue
      ends.push(end)
      start=end
    }
    if(ends.at(-1)!==mask.length)ends.push(mask.length)
    // Group adjacent sentences for long answers. Keep cards within the
    // project's 16,000-character limit, even for a single unbroken paragraph.
    const min=ends.length>30?Math.ceil(mask.length/24):1
    const ranges=[]
    start=0
    for(const end of ends){
      while(end-start>16000){
        let pos=start+16000
        while(mask[pos]==='\x01')pos--
        if(/[\uDC00-\uDFFF]/.test(mask[pos]))pos--
        if(pos<=start)return []
        ranges.push([start,pos])
        start=pos
      }
      if(end===mask.length||end-start>=min){
        ranges.push([start,end])
        start=end
      }
    }
    return ranges
  }
  function heading(text,mask,max,fallback){
    // Use the supplied heading or first phrase. Never abbreviate TeX.
    const line=mask.trimStart()
    let start=mask.length-line.length
    const prefix=/^(?:#{1,4}[ \t]+|\*\*)?(?:(?:证明|証明|proof)[.:：。]\s*)?/i.exec(line)[0]
    start+=prefix.length
    start+=numbered.exec(mask.slice(start))?.[0].length||0
    const tail=mask.slice(start)
    const sep=tail.search(/[\n\r。！？；，、;:：]|\*\*|[,.](?=\s|$)/)
    const length=sep>0?sep:tail.length
    let end=Math.min(length,max)
    while(tail[end]==='\x01')end--
    if(/[\uDC00-\uDFFF]/.test(tail[end]))end--
    if(end<length&&/[a-zA-Z]/.test(tail[end])){
      const word=tail.lastIndexOf(' ',end)
      if(word>max/2)end=word
    }
    const title=text.slice(start,start+end).trim()
    return title?title+(end<length?'…':''):fallback
  }
  function build(reply,original,lang){
    if(reply?.verdict!=='explanation'||typeof reply.message!=='string'||reply.message.length>64000||
       !reply.message.trim()||/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(reply.message)||
       skip.some(pattern=>pattern.test(reply.message.trimStart().replace(/^[#* ]+/,''))))return null
    const {text,mask}=prepare(reply.message)
    const spans=cuts(mask)
    if(!spans.length||spans.some(([i,j])=>!text.slice(i,j).trim()))return null
    const subject=label[['zh','en','ja'].indexOf(lang)]||label[0]
    const claim=typeof original==='string'&&original.trim()?prepare(original):{text:'',mask:''}
    const title=heading(claim.text,claim.mask,lang==='en'?64:42,subject)
    const statement=claim.text&&claim.text.length<=16000?claim.text:title
    const nodes=spans.map(([a,b],i)=>{
      const body=text.slice(a,b),view=mask.slice(a,b)
      const type=i===spans.length-1?'conclusion':
        !i&&/^\s*(?:设|已知|假设|令|let\b|given\b|assume\b|suppose\b|仮定)/i.test(view)?'hypothesis':
        /^\s*(?:定义|由定义|根据定义|(?:by )?definition\b|define\b|定義)/i.test(view)?'definition':'deduction'
      return C.cleanNode({id:'reading-'+(i+1),type,from:i?['reading-'+i]:[],text:body,
        title:heading(body,view,lang==='en'?44:24,subject+' '+(i+1))})
    })
    return {source:'ai',reading:true,title,subject,statement,nodes}
  }
  window.ProofReadingGraph={build}
})()

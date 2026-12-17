// A reason to recheck the answer, never a decision about the mathematics.
(function(){
  'use strict'

  // Compare the entire claim. Preserve variable case, quantifiers, signs,
  // grouping, decimal points and internal punctuation (including intervals).
  function claim(text){
    return text.trim()
      .replace(/^(?:(?:请|试)?证明|求证|(?:please\s+)?(?:prove|show)\b(?:\s+that)?)\s*[:：]?\s*/i,'')
      .replace(/[.。．]$/,'').replace(/(?:こと)?を(?:証明せよ|示せ|示してください)$/,'')
      .replace(/\\[()[\]]|\$|\\displaystyle\b|\\[,;! ]/g,'')
      .replace(/\s+/g,' ').replace(/(\\[a-zA-Z]+) (?=[0-9])/g,'$1')
      .replace(/([^a-zA-Z0-9]) | (?=[^a-zA-Z0-9])/g,'$1').trim()
  }
  function unchanged(statement,request){
    const question=request?.section?.question||request?.problem
    if(!question||!statement)return false
    const original=[request.given,question].filter(Boolean).map(claim).join('，')
    return !!original&&original===claim(statement)
  }

  // Do not turn a conditional, a proof by contradiction, or a statement
  // about a repaired theorem into an assertion about the original claim.
  const scoped=[
    /若|如果|只要|假(?:设|如|定)|反设|反证|不妨设|否则|才能|才成立|当且仅当|情况下|条件[下后]|时[，,]|边界|修正后|修改后|补充条件|加上|加入|限制在|(?:不能|无法|不足以)(?:由此)?(?:说明|断言|证明|推出|得出)|并非|不代表|不意味着|是否|成立的条件/,
    /\b(?:if|when|unless|assume|assuming|suppose|supposing|provided|contradiction|under|with|without(?! (?:change|modification|correction))|only for|whether|(?:corrected|revised|modified) (?:claim|theorem|inequality|statement|version|proposition)|cannot|does not (?:mean|imply|show|prove))\b/i,
    /(?:修正|更正|修改)的?(?:命题|结论|不等式)(?:是|仍然|确实|本身)*(?:成立|正确|为真)/,
    /仮定|背理法|ならば|場合|とき|の下で|加えると|境界|修正後|修正した|とは限らない|とは言えない|わけではない/
  ]
  const noChange=[
    /需要(?:修改|修正)的是证明[，,]而?不是(?:原)?命题/,
    /(?:无需|无须|不必|不需要|不需)(?:修改|修正|调整|改变)(?:任何|原有的?|原题的?)?(?:假设|条件|前提)|(?:原题|原命题)(?:本身)?(?:并)?(?:没错|没有问题|无误|是对的)|原(?:命题|题)的?证明如下/,
    /\b(?:original (?:claim|statement|inequality) (?:does not|doesn't) need to be (?:corrected|modified|changed|revised)|no (?:correction|change|modification)s? to the original (?:claim|statement) (?:is |are )?(?:needed|required|necessary))\b/i,
    /(?:无需|无须|不必|不需要|不需|没有必要|没必要)(?:对原命题)?(?:再|进行|做出?|作出?|任何){0,3}(?:修改|修正|改动|更改)(?:原命题|原题|题目|命题)?(?:$|[，,：:]|即可|就可|也可)|(?:原命题|原题)(?:保持)?不变|(?:无需|不必|不需要)(?:增加|添加|补充|附加)(?:任何|额外的?){0,2}条件/,
    /\b(?:no (?:correction|change|modification|revision)s? (?:is |are )?(?:needed|required|necessary)|no need to (?:correct|modify|change|revise) (?:it|the (?:original )?(?:claim|statement))|(?:needs?|requires?) no (?:change|correction|modification))\b/i,
    /(?:修正|変更|訂正)(?:は|が|の)?(?:不要|(?:する)?必要(?:は|が)?(?:ない|ありません))/
  ]
  const retracted=[
    /(?:并非|并?不是|不构成|算不上|不能作为)(?:一个|有效的|真正的|合格的|原命题的|原题的){0,2}反例|(?:不成立的|无效的|假)反例|(?:没有|不存在|找不到)(?:这样的|任何|有效的)?反例|(?:反例|这个例子|此例)(?:实际上|其实|并)?(?:不成立|无效|有误|违反了?(?:题设|假设|条件)|不满足(?:所有|全部|原题|原命题|题设|已知|给定|的){0,3}(?:假设|条件|题设))|不满足(?:原题|原命题|题设|已知)的?(?:假设|条件)/,
    /\b(?:not (?:an? )?(?:valid |actual )?counterexample|no counterexample exists|(?:counterexample|this example) (?:fails|is invalid|does not satisfy (?:the )?(?:original |given )?(?:hypotheses|conditions|assumptions)))\b/i,
    /反例(?:ではない|ではありません|にならない|になりません|は存在しない|は存在しません|は無効|は仮定を満たさない)/
  ]
  // The optional first capture singles out the ORIGINAL statement. Inside
  // a correction, "the claim holds" normally refers to the corrected claim.
  const positive=[
    /(原(?:来的|本的)?)?(?:命题|结论|不等式|断言|定理|题目|题)(?:其实|实际上?|的确|确实|完全|本来|本身|仍然|仍|就|是){0,4}(?:成立|为真|正确|真|(?:可以|能够|可)(?:直接)?证(?:明|得)?)(?!的条件|与否)|(?:可直接证明|可以证明|证得|证明了)(原命题)/,
    /\b(original )?(?:claim|proposition|statement|inequality|theorem|assertion) (?:actually |indeed |in fact )?(?:holds|is (?:actually |indeed |in fact )?(?:true|correct|valid)|can be proved|can be proven)\b/i,
    /(元の|もとの|原)?(?:命題|主張|不等式)(?:は|が)(?:実は|そのままで?)?(?:成り立(?:つ|ちます)|正しい|真で|成立(?:する|します)|証明できる)/
  ]
  const negative=[
    /(?:命题|结论|不等式|断言|定理|题目)(?:本身|其实|是|并|并非|显然){0,2}(?:不成立|为假|错误|错了|假的?|不正确|(?:需要|必须|应当|要)(?:修改|修正))/,
    /\b(?:claim|proposition|statement|inequality|theorem|assertion) (?:fails|is (?:false|incorrect|wrong|invalid|not true)|does not hold|needs (?:correction|modification))\b/i,
    /(?:命題|主張|不等式)(?:は|が)(?:成り立たない|偽|誤り|正しくない)/
  ]
  const matches=(patterns,text)=>patterns.some(p=>p.test(text))
  function conflicts(reply,request){
    const counter=reply?.verdict==='counterexample'
    const fix=counter&&reply.correction
    if(fix&&unchanged(fix.statement,request))return true
    let yes=false,no=counter
    function scan(text,correction=false){
      if(typeof text!=='string')return
      const prose=text.replace(/\$\$[^$]+\$\$|\$[^$\n]+\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\]/g,'…')
        .replace(/[?？](?=[!！])/g,'')
      // A later independent retraction may follow a scoped example in the
      // same sentence. Do not let the example's conditions hide that reversal.
      for(const phrase of prose.split(/[。！!；;\n]|\.(?=\s|$)|[，,]\s*(?=但实际上|然而|实际上|事实上|其实|因此(?:这并)?不是|若|如果)/)){
        const s=phrase.trim().replace(/\s+/g,' ')
        if(!s||/[?？]/.test(s))continue
        // A purported repair explicitly saying there is nothing to change
        // is suspect even when the explanation names a boundary convention.
        if(fix&&text===fix.change&&matches(noChange,s)&&
           !/若|如果|只要|假如|\b(?:if|when|unless)\b|場合|ならば/i.test(s))yes=true
        if(counter&&(!correction||/原命题的反例|反例有误|反例违反/.test(s))&&matches(retracted,s)&&
           !/若|如果|边界|修正后|\b(?:if|when|assuming|under)\b|場合|ならば|境界/i.test(s))yes=true
        if(matches(scoped,s))continue
        if(matches(noChange,s))yes=true
        for(const pattern of positive){
          const hit=pattern.exec(s)
          if(hit&&(!correction||hit[1]||hit[2]))yes=true
        }
        if(!counter&&matches(negative,s))no=true
      }
    }
    scan(reply?.message)
    if(fix)for(const value of [fix.statement,fix.change,fix.proof])scan(value,true)
    for(const n of reply?.nodes||[])for(const value of [n.title,n.text,n.detail])scan(value)
    return yes&&no
  }
  window.ProofVerdict={conflicts}
})()

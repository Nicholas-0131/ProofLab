// A group in which every element is its own inverse is abelian.
// Match the entire claim, including both occurrences of each bound name.
(function () {
  'use strict'

  const forms = [
    [/^(?:设|令|已知|若|如果|假设)?(?:([A-Z])(?:是|为)(?:一个)?群|群([A-Z]))(?:且|并且|满足|中|的|若|如果)?/,
      /(?:成立|恒成立)?(?:则|那么|求证|证明|试证明|⇒)?(?:该群|这个群|群?([A-Z]))(?:必|一定|必定)?(?:为|是)(?:一个)?(?:阿贝尔|阿贝耳|交换|可交换|abelian)群$/i],
    [/^(?:(?:let|suppose(?:that)?|assume(?:that)?|if)?([A-Z])(?:be|is)(?:a)?group|(?:a|any|every|the|let)?group([A-Z]))(?:suchthat|with|where|inwhich|and|satisfying|if|andassume(?:that)?)?/i,
      /(?:holds)?(?:then|prove(?:that)?|show(?:that)?|⇒)?(?:thegroup|thisgroup|([A-Z]))?(?:is|mustbe)(?:an?)?(?:abelian|commutative)(?:group)?$/i],
    [/^(?:([A-Z])を群とする|群([A-Z]))(?:の|で|において|について)?/,
      /(?:が成り立つ|を満たす|である)?(?:とき|ならば|とする|なら|場合|⇒)?(?:この群|([A-Z]))は(?:アーベル群|可換群|可換)(?:である|だ)?(?:ことを(?:示せ|証明せよ|示してください|証明してください))?$/]
  ]

  function parse(problem) {
    if (typeof problem!=='string'||problem.length>450) return null
    const s=problem.replaceAll('²','^2').normalize('NFKC').trim()
      .replace(/\\(?:forall)\b/g,'∀').replace(/\\in\b/g,'∈')
      .replace(/\\(?:Rightarrow|implies)\b/g,'⇒')
      .replace(/\\[()[\],;! ]|\$|\\(?:quad|qquad)\b/g,'')
      .replace(/[,、。:.;\s]/g,'').replace(/\^\{2\}/g,'^2')
      .replace(/^(?:请|试)?(?:求证|证明)|^(?:please)?(?:prove|show)(?:that)?/i,'')
    for (const [head,tail] of forms) {
      const start=s.match(head), end=s.match(tail)
      if (!start||!end) continue
      const G=start[1]||start[2]
      if (!/^[A-Z]$/.test(G)||end[1]&&end[1]!==G) continue
      const condition=s.slice(start[0].length,end.index)
      if (/^(?:所有|任意|每个|每一个|任何)(?:的)?元素(?:(?:的)?平方(?:都|均)?(?:是|为|等于)(?:单位元|幺元)|(?:都|均)?(?:是|为)(?:它)?(?:自身|自己|本身)的逆元)$/.test(condition)
          || /^(?:everyelementisitsowninverse|thesquareofeveryelementis(?:the)?identity)$/i.test(condition)
          || /^(?:任意の|すべての|各)元の(?:二乗|自乗)が単位元$/.test(condition)) return {G,x:'x',unit:'e'}
      const eq=condition.match(/([a-z])\^2=(e|1)(?:_([A-Z])|_\{([A-Z])\})?/)
      if (!eq) continue
      const [,x,identity]=eq, index=eq[3]||eq[4]
      if (x===identity||index&&index!==G) continue
      const unit=index?identity+'_{'+index+'}':identity
      const before=condition.slice(0,eq.index), after=condition.slice(eq.index+eq[0].length)
      // G and x are single ASCII letters. Alternative quantifiers may precede
      // or follow the equation, but no other hypotheses or conclusions may.
      const element='(?:'+G+'(?:中|内)(?:的)?)?(?:元素|元)?'+x+'(?:∈'+G+')?'
      const quantifier=new RegExp('^(?:∀'+x+'∈'+G+
        '|(?:对(?:于)?)?(?:任意|任何|每个|每一个|所有|一切)(?:的)?'+element+
        '|(?:for)?(?:all|every|each|any)(?:element)?'+x+'(?:(?:∈|in|of)'+G+')?'+
        '|(?:すべての|任意の|あらゆる|各)(?:元)?'+x+'(?:∈'+G+')?)$')
      const prefix=before.replace(/(?:均|都)?(?:满足|有|成立)$|(?:に対して|について|に対し|が)$|(?:wehave|satisfies|satisfy)$/i,'')
      if ((!after&&quantifier.test(prefix))||(!before&&quantifier.test(after))) return {G,x,unit}
    }
    return null
  }

  window.proveGroup=function (problem) {
    const parsed=parse(problem)
    if (!parsed) return null
    const {G,x,unit}=parsed
    const [u,v]='yzuv'.split('').filter(k=>k!==x)
    const nodes=[]
    const add=(id,type,from,title,latex,text,detail)=>nodes.push({id,type,from,title,latex,text,detail})
    add('a','hypothesis',[],['群与平方条件','Group and square law','群と二乗の条件'],
      '\\forall '+x+'\\in '+G+',\\quad '+x+'^2='+unit,
      ['设 $'+G+'$ 为群，每个元素的平方都等于单位元。','Let $'+G+'$ be a group in which every element squares to the identity.','$'+G+'$ はすべての元の二乗が単位元となる群とする。'],
      ['记群的单位元为 $'+unit+'$。','Write $'+unit+'$ for the identity.','単位元を $'+unit+'$ と書く。'])
    add('b','lemma',['a'],['逆元唯一','Uniqueness of inverses','逆元の一意性'],
      u+'='+u+'('+x+v+')=('+u+x+')'+v+'='+v,
      ['若 $'+u+x+'='+unit+'$ 且 $'+x+v+'='+unit+'$，则 $'+u+'='+v+'$。',
       'If $'+u+x+'='+unit+'$ and $'+x+v+'='+unit+'$, then $'+u+'='+v+'$.',
       '$'+u+x+'='+unit+'$ かつ $'+x+v+'='+unit+'$ ならば $'+u+'='+v+'$ である。'],
      ['利用结合律重新加括号。左逆与右逆必然相等，因此逆元唯一。',
       'Associativity lets us regroup the product. A left and a right inverse agree, so the inverse is unique.',
       '結合法則により括弧の位置を変えられる。左逆元と右逆元が一致するので逆元は一意である。'])
    add('c','deduction',['a','b'],['每个元素都自逆','Each element is self-inverse','各元は自分自身の逆元'],
      x+'^{-1}='+x+'\\quad('+x+'\\in '+G+')',
      ['由 $'+x+x+'='+unit+'$ 可知，$'+x+'$ 本身就是自己的逆元。',
       'Since $'+x+x+'='+unit+'$, the element $'+x+'$ is its own inverse.',
       '$'+x+x+'='+unit+'$ より、$'+x+'$ 自身がその逆元である。'],
      ['取逆元唯一性中的左右逆均为 $'+x+'$，即可写出等式。',
       'The element itself is both a left and a right inverse, hence the unique inverse.',
       '自分自身が左逆元かつ右逆元なので、逆元の一意性から従う。'])
    add('d','construction',['a'],['任取两个元素','Choose two elements','二元を任意に取る'],
      'a,b\\in '+G+'\\Rightarrow ab\\in '+G,
      ['任取 $a,b\\in '+G+'$，它们的乘积仍在群中。',
       'Choose arbitrary $a,b\\in '+G+'$. Their product is also in the group.',
       '$a,b\\in '+G+'$ を任意に取ると、その積も群に属する。'],
      ['这是群运算的封闭性。','This is closure under the group operation.','群の演算の閉性による。'])
    add('e','lemma',['b','d'],['乘积的逆元','Inverse of a product','積の逆元'],
      '(ab)^{-1}=b^{-1}a^{-1}',
      ['验证 $b^{-1}a^{-1}$ 是 $ab$ 的逆元。','Check that $b^{-1}a^{-1}$ is the inverse of $ab$.',
       '$b^{-1}a^{-1}$ が $ab$ の逆元であることを確かめる。'],
      ['由结合律，$(ab)(b^{-1}a^{-1})=a(bb^{-1})a^{-1}='+unit+'$，且 $(b^{-1}a^{-1})(ab)=b^{-1}(a^{-1}a)b='+unit+'$。由唯一性得结论。',
       'By associativity, $(ab)(b^{-1}a^{-1})=a(bb^{-1})a^{-1}='+unit+'$ and $(b^{-1}a^{-1})(ab)=b^{-1}(a^{-1}a)b='+unit+'$. Apply uniqueness.',
       '結合法則より $(ab)(b^{-1}a^{-1})=a(bb^{-1})a^{-1}='+unit+'$ かつ $(b^{-1}a^{-1})(ab)=b^{-1}(a^{-1}a)b='+unit+'$。一意性から従う。'])
    add('f','deduction',['c','d','e'],['代入自逆性','Substitute the inverses','逆元を置き換える'],
      'ab=(ab)^{-1}=b^{-1}a^{-1}=ba',
      ['对 $ab$、$b$、$a$ 分别应用自逆性。','Apply self-inverseness to $ab$, $b$ and $a$.',
       '$ab$、$b$、$a$ のそれぞれが自身の逆元であることを使う。'],
      ['先用 $(ab)^{-1}=ab$，再用乘积的逆元公式，最后代入 $b^{-1}=b$ 和 $a^{-1}=a$。',
       'First use $(ab)^{-1}=ab$, then the product rule, and finally $b^{-1}=b$ and $a^{-1}=a$.',
       'まず $(ab)^{-1}=ab$、次に積の逆元の公式、最後に $b^{-1}=b$ と $a^{-1}=a$ を使う。'])
    add('g','conclusion',['d','f'],['群是交换群','The group is abelian','群は可換'],
      '\\forall a,b\\in '+G+',\\quad ab=ba',
      ['因此 $'+G+'$ 是阿贝尔群。','Thus $'+G+'$ is abelian.','従って $'+G+'$ はアーベル群である。'],
      ['因为 $a,b$ 的选择是任意的，群运算满足交换律。','The pair $a,b$ was arbitrary, so the group operation is commutative.','$a,b$ は任意なので、群の演算は交換法則を満たす。'])
    return {title:['逐元自逆的群是阿贝尔群','Self-inverse elements imply commutativity','すべての元が自身の逆元である群の可換性'],
      subject:['群论','Group theory','群論'],nodes}
  }
})()

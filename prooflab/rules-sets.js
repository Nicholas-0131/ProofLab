// Reduce set identities and inclusions to propositional calculus at one
// arbitrary element. A falsifying assignment gives sets on a singleton.
(function () {
  'use strict'
  function parse(input) {
    if(typeof input!=='string'||input.length>450)return null
    const s=input.trim().replace(/\\(?:left|right|quad|qquad)\b|\\[()[\],;! ]|\$/g,'')
      .replace(/^(?:(?:请|试)?(?:证明|求证)(?:集合恒等式)?|(?:please\s+)?(?:prove|show)\s+(?:that\s+)?)[：:]?/i,'')
      .replace(/[。.?!]$/,'').replace(/(?:を示せ|を証明せよ|が成り立つことを示せ)$/,'')
      .replace(/\\cap\b/g,'∩').replace(/\\cup\b/g,'∪').replace(/\\subseteq\b/g,'⊆')
      .replace(/\\(?:smallsetminus|setminus)\b/g,'∖').replace(/\s/g,'')
      .replace(/\^(?:\{(?:c|\\complement)\}|c|\\complement)|[ᶜ′]/g,"'")
    if(s.length>75||!/^[A-Z()∪∩∖']+[=⊆][A-Z()∪∩∖']+$/.test(s)||!/[∪∩∖⊆']/.test(s))return null
    const vars=[...new Set(s.match(/[A-Z]/g))]
    if(!vars.length||vars.length>4)return null
    let pos=0
    function atom() {
      let a=s[pos++]
      if(a==='(') {
        a=expression()
        if(s[pos++]!==')')throw Error('parentheses')
      } else if(!vars.includes(a))throw Error('unknown')
      while(s[pos]==="'"){pos++;a='¬'+a}
      return a
    }
    function expression() {
      let a=atom(),previous
      // Require parentheses for a mix of operations at the same level.
      while(['∪','∩','∖'].includes(s[pos])) {
        const op=s[pos++]
        if(previous&&previous!==op)throw Error('precedence')
        previous=op
        a='('+a+({'∩':'∧','∪':'∨','∖':'∧¬'})[op]+atom()+')'
      }
      return a
    }
    const left=expression()
    const relation=s[pos++]
    if(!['⊆','='].includes(relation))return null
    const right=expression()
    if(pos!==s.length)return null
    const both=relation==='='
    const formula=left+(both?'↔':'→')+right
    const latex=s.replace(/'+/g,x=>'^{'+ 'c'.repeat(x.length)+'}').replace(/[∪∩∖⊆]/g,op=>({'∪':'\\cup ','∩':'\\cap ','∖':'\\setminus ','⊆':'\\subseteq '})[op])
    return {vars,formula,latex,both}
  }
  window.proveSets=function(problem) {
    let data
    try {data=parse(problem)} catch {return null}
    if(!data)return null
    const {vars,formula,latex,both}=data
    const result=window.proveLogic(formula)
    if(!result)return null
    if(result.counterexample) {
      if(!result.assignment)return null
      return {counterexample:'\\Omega=\\{0\\},\\quad '+vars.map(v=>v+'='+(result.assignment[v]?'\\{0\\}':'\\varnothing')).join(',\\ ')}
    }
    const title=both?['集合恒等式','Set identity','集合の恒等式']:['集合包含关系','Set inclusion','集合の包含関係']
    const subject=['集合论','Set theory','集合論']
    const setup={
      id:'element',type:'definition',from:[],
      title:['逐点判断','Consider one element','元に注目する'],
      text:['在共同的全集中任取 $x$。用每个集合的字母表示 $x$ 属于该集合这一命题。','Fix an arbitrary $x$ in the common universe. Use each set letter for the statement that the set contains $x$.','共通の全体集合から任意の $x$ を取る。各集合の文字で、$x$ がその集合に属するという命題を表す。'],
      latex:vars.map(v=>v+'\\colon x\\in '+v).join(',\\quad '),
      detail:['并集对应或，交集对应且，补集对应否定，差集要求属于前者且不属于后者。','Union means or, intersection means and, and complement means negation. A difference requires membership in the first set and nonmembership in the second.','和集合は論理和、共通部分は論理積、補集合は否定に対応する。差集合では前者に属し後者には属さない。']
    }
    const converted={
      id:'convert',type:'deduction',from:['element'],
      title:['写出逻辑条件','Translate membership','論理式に直す'],
      text:both?['需要证明左右两边的归属条件等价。','Show that membership in either side is equivalent to membership in the other.','両辺に属する条件が同値であることを示す。']:
        ['需要证明属于左边就一定属于右边。','Show that membership on the left implies membership on the right.','左辺の元が右辺にも属することを示す。'],
      latex:formula.replace(/[∧∨¬→↔]/g,c=>({'∧':'\\land ','∨':'\\lor ','¬':'\\neg ','→':'\\to ','↔':'\\leftrightarrow '})[c]),
      detail:['逐层将集合运算替换成对应的逻辑运算。','Replace each set operation with its logical counterpart.','集合の演算を対応する論理演算で順に置き換える。']
    }
    const intermediate=result.nodes.map(n=>n.type==='conclusion'?{...n,type:'lemma'}:n.from.length?n:{...n,type:'construction',from:['convert']})
    const end={id:'sets',type:'conclusion',from:['element',intermediate.at(-1).id],title,latex,
      text:both?['两边包含完全相同的元素，因此两个集合相等。','The sets have exactly the same elements, hence they are equal.','両辺の元が完全に一致するから、二つの集合は等しい。']:
        ['左边的每个元素都属于右边，因此包含关系成立。','Every element on the left lies on the right, proving inclusion.','左辺の元はすべて右辺に属するため、包含関係が成り立つ。'],
      detail:['取定的 $x$ 是任意的，真值计算覆盖了所有归属情形。','The element $x$ was arbitrary, and the truth values cover every membership pattern.','任意の $x$ について所属の仕方をすべて調べた。']}
    return {title,subject,nodes:[setup,converted,...intermediate,end]}
  }
})()

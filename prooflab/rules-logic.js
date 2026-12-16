// Classical propositional logic. Each node evaluates a distinct subformula
// over all assignments, reusing the columns of its immediate subformulas.
(function () {
  'use strict'
  const rules={
    '¬':['\\neg ',a=>!a,
      ['否定','Negation','否定'],
      ['逐位交换 $0$ 和 $1$。','Swap $0$ and $1$ at each position.','各桁の $0$ と $1$ を入れ替える。']],
    '∧':['\\land ',(a,b)=>a&&b,
      ['合取','Conjunction','論理積'],
      ['只有两项都为真时结果才为真。','Both inputs must be true for the result to be true.','両方が真のときに限り真になる。']],
    '∨':['\\lor ',(a,b)=>a||b,
      ['析取','Disjunction','論理和'],
      ['至少一项为真时结果为真，否则为假。','The result is true when at least one input is true, and false otherwise.','少なくとも一方が真のときに限り真になる。']],
    '→':['\\to ',(a,b)=>!a||b,
      ['蕴含','Implication','含意'],
      ['只有前件为真且后件为假时，蕴含式才为假。','An implication is false exactly when its antecedent is true and its consequent is false.','前件が真で後件が偽のときに限り、含意は偽になる。']],
    '↔':['\\leftrightarrow ',(a,b)=>a===b,
      ['等价','Equivalence','同値'],
      ['两项真值相同当且仅当等价式为真。','The equivalence is true exactly when the two inputs agree.','両方の真理値が等しいときに限り同値式は真になる。']]
  }

  function read(input) {
    if(typeof input!=='string'||input.length>420||/[⁰¹²³⁴-⁹₀-₉]/.test(input))return null
    let s=input.normalize('NFKC').trim()
      .replace(/\\left(?=\s*\()|\\right(?=\s*\))|\\[()[\],!;: ]|\$|[。.]$/g,'')
      .replace(/\\(?:iff|(?:long)?leftrightarrow)\b|\b(?:iff|if and only if|is equivalent to)\b|⇔|⟷|当且仅当|等价于|<->|<=>/gi,'↔')
      .replace(/\\(?:neg|lnot)\b|\bnot\b|非/gi,'¬')
      .replace(/\\(?:land|wedge)\b|&&/gi,'∧')
      .replace(/\band\b|且|かつ/gi,'&')
      .replace(/\\(?:lor|vee)\b|\bor\b|或|または|\|\|/gi,'∨')
      .replace(/\\(?:implies|to|(?:long)?rightarrow)\b|\bimplies\b|⇒|⟶|蕴含|ならば|->|=>/gi,'→')
      .replace(/\\(?:vdash|models|vDash)\b|⊨|\|[=-]/g,'⊢')
      .replace(/\\equiv\b/g,'≡')
      .replace(/^(?:please\s+)?(?:show|prove)\b\s*(?:that\b\s*)?:?|^(?:请|试)?(?:证明|求证)/i,'')
      .replace(/\bis\s+a\s+tautology\s*$/i,'')
      .replace(/^(?:given|assuming|assume)\s+/i,'已知')
      .replace(/,?\s*(?:prove|show)\s+(?:that\s+)?/i,'⊢')
      .replace(/\s+/g,'').replace(/^[:]/,'')
      .replace(/^(?:命题逻辑|命题公式|命题):?/,'')
      .replace(/(?:是|为)(?:一个)?(?:重言式|永真式|恒真式|永真命题)$/,'')
      .replace(/(?:が(?:恒真式|トートロジー)であること)?を(?:証明せよ|示せ|示してください)$/,'')
      .replace(/[,、]?(?:则|那么|求证|证明|から):?/,'⊢').replaceAll('、',',')
    // An explicit list of givens can use words in place of commas.
    // Inside parentheses treat the same words as logical conjunctions.
    if(/^(?:已知|假设|设|若|如果)/.test(s)) {
      s=s.replace(/^(?:已知|假设|设|若|如果):?/,'').replaceAll(',&',',')
      const end=s.indexOf('⊢')
      if(end<=0)return null
      let depth=0
      s=s.replace(/[()&]/g,(token,index)=>{
        if(token==='&')return index<end&&depth===0?',':'∧'
        depth+=token==='('?1:-1
        return token
      })
    }
    s=s.replaceAll('&','∧')
    // Plain congruence, asymptotic notation and arithmetic are ambiguous.
    if(!/[¬∧∨↔→⊢]/.test(s)||/[^A-Za-z¬∧∨↔→⊢≡(),]/.test(s)||s.length>90)return null
    s=s.replaceAll('≡','↔')
    const vars=[...new Set(s.match(/[a-z]/ig))]
    if(!vars.length||vars.length>4)return null
    const parts=s.split('⊢')
    if(parts.length>2||!parts.at(-1))return null
    const conclusion=parts.pop(), premises=parts[0]?parts[0].split(','):[]
    if(premises.length>5||premises.some(p=>!p))return null
    const count=2**vars.length
    const columns=new Map()
    for(const [index,name] of vars.entries()) {
      const values=Array.from({length:count},(_,k)=>Boolean(k&(1<<(vars.length-index-1))))
      columns.set(name,{id:'rows',formula:name,values})
    }
    const group=x=>x.op&&x.op!=='¬'?'('+x.formula+')':x.formula
    function combine(op,a,b) {
      const [tex,fn]=rules[op]
      const formula=b?group(a)+tex+group(b):tex+group(a)
      if(!columns.has(formula)) {
        if(columns.size-vars.length>=16)throw Error('size')
        columns.set(formula,{id:'v'+columns.size,op,formula,
          from:[...new Set(b?[a.id,b.id]:[a.id])],
          values:a.values.map((v,i)=>fn(v,b?.values[i]))})
      }
      return columns.get(formula)
    }
    function parse(str) {
      let i=0
      function atom() {
        const token=str[i++]
        if(token==='¬')return combine('¬',atom())
        if(token==='(') {
          const item=equiv()
          if(str[i++]!==')')throw Error('bracket')
          return item
        }
        if(!vars.includes(token))throw Error('variable')
        return columns.get(token)
      }
      function chain(op,next) {
        let term=next()
        while(str[i]===op){i++;term=combine(op,term,next())}
        return term
      }
      function conjunction(){return chain('∧',atom)}
      function disjunction(){return chain('∨',conjunction)}
      function implies() {
        const left=disjunction()
        if(str[i]!=='→')return left
        i++
        return combine('→',left,implies())
      }
      function equiv() {
        const left=implies()
        if(str[i]!=='↔')return left
        i++
        return combine('↔',left,implies())
      }
      const root=equiv()
      if(i!==str.length)throw Error('trailing')
      return root
    }
    const assumed=premises.map(parse),goal=parse(conclusion)
    let claim=goal
    if(assumed.length)claim=combine('→',assumed.reduce((a,b)=>combine('∧',a,b)),goal)
    return {vars,columns,assumed,goal,claim,count}
  }

  window.proveLogic=function (input) {
    let data
    try {data=read(input)} catch {return null}
    if(!data)return null
    const {vars,columns,assumed,goal,claim,count}=data
    const bad=claim.values.indexOf(false)
    if(bad!==-1) {
      const assignment=Object.fromEntries(vars.map(v=>[v,columns.get(v).values[bad]]))
      return {assignment,counterexample:vars.map(v=>v+'='+(assignment[v]?'\\top':'\\bot')).join(',\\quad ')}
    }
    const sequence=column=>'\\mathtt{'+column.values.map(Number).join('').replace(/(.{4})(?=.)/g,'$1\\,')+'}'
    const list=vars.join(',')
    const nodes=[{
      id:'rows',type:'definition',from:[],
      title:['列举全部赋值','All assignments','すべての真理値割当て'],
      text:['按 $('+list+')$ 的顺序，从全 $0$ 到全 $1$ 依次列出 $'+count+'$ 种二进制赋值。',
        'List the $'+count+'$ binary assignments to $('+list+')$ in increasing order, from all zeros to all ones.',
        '$('+list+')$ の順に、すべて $0$ からすべて $1$ までの $'+count+'$ 通りの割当てを二進数の昇順に並べる。'],
      latex:'2^{'+vars.length+'}='+count,
      detail:['每个命题的真值从左到右排列，$0$ 表示假，$1$ 表示真。','Read each truth sequence from left to right. $0$ means false and $1$ means true.','真理値を左から右に並べ、偽を $0$、真を $1$ と書く。']
    },{
      id:'atoms',type:'construction',from:['rows'],
      title:['原子命题','Atomic propositions','原子命題'],
      text:['每个位置对应同一种赋值。','A given position denotes the same assignment in every sequence.','各列の同じ位置は同じ割当てに対応する。'],
      latex:'\\begin{aligned}'+vars.map(v=>v+'&:\\ '+sequence(columns.get(v))).join('\\\\')+'\\end{aligned}',
      detail:['最右边的变量每次改变真值，向左每移一位，连续相同的次数就加倍。','The last variable changes every time. Moving one variable to the left doubles the length of each run.','右端の変数は毎回真理値が変わり、左へ一つ移るごとに同じ値が続く長さが倍になる。']
    }]
    for(const item of columns.values()) if(item.op) {
      const [,,title,detail]=rules[item.op]
      const f='$'+item.formula+'$'
      nodes.push({id:item.id,type:'deduction',from:item.from.map(id=>id==='rows'?'atoms':id),
        title,latex:item.formula+':\\ '+sequence(item),
        text:['逐位计算 '+f+' 的真值。','Evaluate '+f+' at each position.',f+' の真理値を各位置で計算する。'],detail})
    }
    const inference=assumed.length>0
    const title=inference?['推理有效','Valid inference','妥当な推論']:['恒真式','Tautology','恒真式']
    nodes.push({id:'result',type:'conclusion',from:[claim.id],title,
      latex:assumed.map(a=>a.formula).join(',\\ ')+ '\\models '+goal.formula,
      text:inference?['所有前提同时为真时，结论必为真。','Whenever all premises hold, the conclusion holds.','すべての前提が真ならば結論も真である。']:
        ['该公式在所有赋值下都为真。','The formula is true under every assignment.','この式はすべての割当てで真になる。'],
      detail:inference?['以前提的合取为前件、结论为后件的蕴含式全为 $1$，所以没有使所有前提为真而结论为假的赋值。','The implication from the conjunction of the premises to the conclusion contains only ones. No assignment makes all premises true and the conclusion false.','前提の論理積から結論への含意の値はすべて $1$ なので、前提がすべて真で結論が偽となる割当てはない。']:
        ['最终真值序列的每一位都是 $1$，并且已穷尽所有赋值。','The final sequence consists entirely of ones and covers every possible assignment.','最後の列はすべて $1$ であり、すべての割当てを尽くしている。']})
    return {title,subject:['命题逻辑','Propositional logic','命題論理'],nodes}
  }
})()

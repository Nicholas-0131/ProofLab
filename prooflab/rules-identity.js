// Exact polynomial identities over the reals. A sorted word such as "aab"
// represents a^2 b. No evaluation of user-provided source code.
(function () {
  'use strict'
  const abs=n=>n<0n?-n:n
  function rat(n,d=1n) {
    if(d<=0n)throw Error('denominator')
    let a=abs(n),b=d
    while(b) [a,b]=[b,a%b]
    n/=a; d/=a
    if(abs(n)>10n**40n||d>10n**40n)throw Error('coefficient')
    return [n,d]
  }
  const mul=([a,b],[c,d])=>rat(a*c,b*d)
  const plus=([a,b],[c,d])=>rat(a*d+b*c,b*d)
  const order=([x],[y])=>y.length-x.length||(x<y?-1:x>y?1:0)
  function collect(terms) {
    const map=new Map()
    for(const [word,value] of terms) {
      const sum=map.has(word)?plus(map.get(word),value):value
      if(sum[0])map.set(word,sum)
      else map.delete(word)
    }
    if(map.size>64)throw Error('terms')
    return [...map].sort(order)
  }
  const group=terms=>({terms,poly:collect(terms)})
  const scale=(a,r)=>group(a.terms.map(([key,c])=>[key,mul(c,r)]))
  function parse(s) {
    const tokens=s.match(/\d+(?:\.\d+)?|./g)
    let i=0,budget=8000
    function times(a,b) {
      const list=[]
      for(const [k,r] of a.poly)for(const [l,v] of b.poly) {
        if(--budget<0||k.length+l.length>24)throw Error('size')
        list.push([Array.from(k+l).sort().join(''),mul(r,v)])
      }
      return group(list)
    }
    function power() {
      const t=tokens[i++]
      let a
      if(t==='(') {
        a=sum()
        if(tokens[i++]!==')')throw Error('parenthesis')
      } else if(t&&/^[a-z]$/.test(t))a=group([[t,rat(1n)]])
      else if(/^\d{1,12}(?:\.\d{1,12})?$/.test(t)) {
        a=group([['',rat(BigInt(t.replace('.','')),10n**BigInt(t.split('.')[1]?.length||0))]])
      } else throw Error('term')
      if(tokens[i]==='^') {
        i++
        const e=tokens[i++]
        if(!/^[1-9]\d?$/.test(e)||Number(e)>24)throw Error('power')
        const base=a
        for(let j=1;j<Number(e);j++)a=times(a,base)
      }
      return a
    }
    function product() {
      let a=power()
      while(i<tokens.length&&!['+', '-', ')'].includes(tokens[i])) {
        if(tokens[i]==='/') {
          i++
          const d=tokens[i++]
          // A slash may only precede a positive integer. Reject ambiguous x/2y.
          if(!/^[1-9]\d{0,11}$/.test(d)||i<tokens.length&&!['+','-',')','*'].includes(tokens[i]))throw Error('division')
          a=scale(a,rat(1n,BigInt(d)))
          continue
        }
        if(tokens[i]==='*')i++
        else if(/^\d/.test(tokens[i]))throw Error('adjacent numbers')
        a=times(a,power())
      }
      return a
    }
    function sum() {
      const terms=[]
      do {
        const sign=tokens[i]
        if(sign==='+'||sign==='-')i++
        const a=product()
        terms.push(...(sign==='-'?scale(a,rat(-1n)):a).terms)
      } while(tokens[i]==='+'||tokens[i]==='-')
      return group(terms)
    }
    const result=sum()
    if(i!==tokens.length)throw Error('syntax')
    return result
  }

  function read(problem) {
    if(typeof problem!=='string'||problem.length>420||/[₀-₉⁻⁺]/.test(problem))return null
    let s=problem.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,w=>'^'+w.normalize('NFKC')).normalize('NFKC').trim()
      .replace(/\\left(?=\s*\()|\\right(?=\s*\))|\\[()[\],!;:]|\$|[。.?!]$/g,'')
      .replace(/\\(?:cdot|times)\b|[×·⋅]/g,'*').replace(/−/g,'-').replace(/\*\*/g,'^')
      .replace(/\\mathbb\s*(?:\{R\}|R)/g,'R').replace(/\\forall\b/g,'∀').replace(/\\in\b/g,'∈')
      .replace(/\\equiv\b/g,'≡').replace(/\\(?:quad|qquad|displaystyle)\b/g,' ')
    if(/\d\s+\d/.test(s))return null
    s=s.replace(/\s+/g,'').replace(/\^\{(\d+)\}(?!\d)/g,'^$1')
      .replace(/\\[dt]?frac\{([^{}]+)\}\{(\d+)\}/g,'(($1)/$2)')
      .replace(/\\[dt]?frac([0-9a-z])([1-9])(?!\d)/g,'(($1)/$2)')
    const prove=/^(?:(?:请|试)?(?:证明|求证|证)(?:一下)?|(?:please)?(?:prove|show|verify)(?:that)?)(?:恒等式|(?:the)?identity)?[:,]?/i
    const jp=/(?:が成り立つこと)?を(?:証明せよ|示せ|証明してください|示してください)$/
    let universal=prove.test(s)||jp.test(s)||/恒成立$|恒等式|≡/.test(s)
    s=s.replace(prove,'').replace(jp,'').replace(/^恒等式:?/,'').replace(/(?:恒)?成立$/,'')
    const vars='([a-z](?:(?:[,、和及と]|,?and)[a-z]){0,5})'
    const any='(?:(?:对(?:于)?)?(?:任意|所有|一切)(?:的)?实数|for(?:any|all)real(?:numbers)?|任意の実数)'
    const quantifier='(?:设|若|已知|对(?:于)?任意|任意|∀|for(?:all|any))'
    const prefix=new RegExp('^(?:'+any+vars+'(?:について|に対して)?|'+quantifier+'?'+vars+'(?:为实数|是实数|均为实数|∈R)|(?:设|已知)实数'+vars+'|let'+vars+'bereal(?:numbers)?)(?:[,:、.。]|(?=则|都有|均有|有|证明|求证))','i')
    const suffix=new RegExp('(?:,?'+any+vars+'|(?:,|,?'+quantifier+')'+vars+'∈R)$','i')
    const declaration=s.match(prefix)||s.match(suffix)
    if(declaration) {
      universal=true
      s=declaration.index?s.slice(0,declaration.index):s.slice(declaration[0].length).replace(/^(?:则|都有|均有|有)/,'').replace(prove,'')
    }
    const m=s.match(/^([0-9a-z.+*/^()-]+)[=≡]([0-9a-z.+*/^()-]+)$/)
    if(!m||/sin|cos|tan|cot|log|ln|exp|sqrt|pi|mod|abs|max|min|[a-z]{5}|[fgh]\(|\de\d/.test(s))return null
    const names=[...new Set(s.match(/[a-z]/g))]
    if(!names.length||names.length>6)return null
    if(declaration) {
      const allowed=declaration.slice(1).find(Boolean).split(/,?and|[,、和及と]/i)
      if(new Set(allowed).size!==allowed.length||names.some(v=>!allowed.includes(v)))return null
    } else if(names.includes('i'))return null
    return {left:m[1],right:m[2],names,universal}
  }
  const show=s=>s.replace(/\*/g,'\\cdot ').replace(/\^(\d+)/g,'^{$1}')
  function format(terms) {
    let result=''
    for(const [word,[n,d]] of terms) {
      if(!n)continue
      const a=abs(n)
      result+=n<0n?'-':result?'+':''
      if(d!==1n)result+='\\frac{'+a+'}{'+d+'}'
      else if(!word||a!==1n)result+=a
      result+=word.replace(/([a-z])\1+/g,w=>w[0]+'^{'+w.length+'}')
    }
    return result||'0'
  }
  // A nonzero polynomial of degree d in one variable has at most d roots
  // even over the polynomial ring in the remaining variables. Specialize
  // one variable at a time, keeping the residual polynomial nonzero.
  function witness(delta,names) {
    const substitutions=[]
    for(const x of names) {
      const parts=delta.map(([w,c])=>{
        const key=w.replaceAll(x,'')
        return [key,c,BigInt(w.length-key.length)]
      })
      for(let i=0;i<=24;i++) {
        const v=BigInt(i%2?(i+1)/2:-i/2)
        const next=collect(parts.map(([w,c,e])=>[w,mul(c,rat(v**e))]))
        if(!next.length)continue
        substitutions.push(x+'='+v)
        delta=next
        break
      }
    }
    if(substitutions.length!==names.length||delta.length!==1||delta[0][0]!=='')return null
    return {counterexample:substitutions.join(',\\ ')}
  }
  function solve(problem) {
    const input=read(problem)
    if(!input)return null
    const {left,right,names,universal}=input
    const L=parse(left),R=parse(right)
    const delta=collect([...L.poly,...scale(R,rat(-1n)).poly])
    if(delta.length)return universal?witness(delta,names):null
    const common=format(L.poly)
    if(common.length>700)return null
    const nodes=[]
    function add(id,type,from,title,latex,text,detail) {
      nodes.push({id,type,from,title,latex,text,detail})
    }
    add('a','hypothesis',[],['实数变量','Real variables','実数の変数'],names.join(',')+'\\in\\mathbb R',
      ['任取各变量的实数值。','Give the variables arbitrary real values.','各変数の値を任意の実数とする。'],
      ['记原式左边为 $L$，右边为 $R$。','Denote the left side by $L$ and the right side by $R$.','元の式の左辺を $L$、右辺を $R$ と書く。'])
    for(const [side,expr,p] of [['L',left,L],['R',right,R]]) {
      const lhs=side==='L'
      const raw=p.terms.length<=24?format(p.terms):''
      const expanded=raw&&raw.length<=240&&raw!==common
      const label=lhs?['展开左边','Expand the left side','左辺を展開する']:['展开右边','Expand the right side','右辺を展開する']
      if(expanded)add(side+'exp','deduction',['a'],label,side+'='+raw,
        ['按分配律展开乘积，保留同类项。','Distribute the products, keeping like terms separate.','分配法則で積を展開し、同類項を残す。'],
        ['从 $'+side+'='+show(expr)+'$ 出发，同一变量的幂相乘时指数相加。',
         'Start from $'+side+'='+show(expr)+'$. In each product add exponents of the same variable.',
         '$'+side+'='+show(expr)+'$ から始め、同じ変数の積では指数を足す。'])
      add(side,'deduction',[expanded?side+'exp':'a'],
        lhs?['整理左边','Collect terms on the left','左辺を整理する']:['整理右边','Collect terms on the right','右辺を整理する'],
        side+'='+common,
        ['将各变量次数分别相同的项合并，系数相加。','Add the coefficients of terms with matching exponents for every variable.','各変数の指数がそれぞれ等しい項の係数を足す。'],
        expanded?['系数之和为零的项消去。','Terms whose coefficients sum to zero cancel.','係数の和がゼロになる項は消える。']:
          ['对 $'+show(expr)+'$ 使用分配律，按总次数从高到低排列。',
           'Apply distributivity to $'+show(expr)+'$ and order by decreasing total degree.',
           '$'+show(expr)+'$ に分配法則を用い、全次数の降順に並べる。'])
    }
    add('c','deduction',['L','R'],['比较系数','Compare coefficients','係数の比較'],'L-R=0',
      ['两边每个单项式的系数都相等，作差时逐项抵消。','Each monomial has the same coefficient on both sides, so all terms cancel in the difference.','両辺で各単項式の係数が一致するため、差を取るとすべての項が消える。'],
      ['未出现的项视为系数为零。','An absent term has coefficient zero.','現れない項の係数はゼロとみなす。'])
    add('g','conclusion',['a','c'],['恒等式成立','The identity holds','恒等式の成立'],show(left)+'='+show(right),
      ['两边之差恒为零，因此原等式成立。','The difference vanishes identically, so the two sides are equal.','差は恒等的にゼロなので両辺は等しい。'],
      ['变量的实数取值是任意的。','The real values were arbitrary.','実数の値は任意であった。'])
    return {nodes,title:['多项式恒等式','Polynomial identity','多項式の恒等式'],subject:['代数','Algebra','代数']}
  }
  window.proveIdentity=problem=>{try{return solve(problem)}catch{return null}}
})()

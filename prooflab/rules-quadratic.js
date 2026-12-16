// Certificates for real polynomial inequalities and identities of degree at most 2.
// A polynomial is stored as [1, x, y, x², xy, y²] coefficients in BigInt.
(function () {
  'use strict'
  const zero=()=>[0n,0n,0n,0n,0n,0n]
  const sum=(a,b,k=1n)=>a.map((v,i)=>v+k*b[i])
  const abs=x=>x<0n?-x:x
  function gcd(a,b) {
    a=abs(a)
    while(b) [a,b]=[b,a%b]
    return a
  }
  // Cap each intermediate result, including powers of nested constant expressions.
  function fraction(p,q=1n) {
    if(q<=0n)throw Error('denominator')
    const g=p.reduce((d,x)=>gcd(x,d),q)
    const n=p.map(x=>x/g),d=q/g
    if([d,...n].some(x=>abs(x)>10n**22n))throw Error('size')
    return {n,d}
  }
  function combine(a,b,sign) {
    const m=gcd(a.d,b.d)
    return fraction(sum(a.n.map(x=>x*(b.d/m)),b.n,sign*(a.d/m)),a.d*(b.d/m))
  }
  function mul(a,b) {
    const powers=['','x','y','xx','xy','yy'], result=zero()
    a.forEach((v,i)=>b.forEach((w,j)=>{
      if(!v||!w)return
      const index=powers.indexOf((powers[i]+powers[j]).split('').sort().join(''))
      if(index<0)throw Error('degree')
      result[index]+=v*w
    }))
    return result
  }
  function parse(expr,vars) {
    const tokens=expr.match(/\d+(?:\.\d+)?|./g)
    let i=0
    function atom() {
      let n
      const t=tokens[i++]
      if(t==='(') {n=add(); if(tokens[i++]!==')')throw Error('parentheses')}
      else {
        const p=zero()
        let q=1n
        if(vars.includes(t))p[vars.indexOf(t)+1]=1n
        else if(/^\d{1,8}(?:\.\d{1,8})?$/.test(t)) {
          p[0]=BigInt(t.replace('.',''))
          q=10n**BigInt(t.split('.')[1]?.length||0)
        } else throw Error('term')
        n=fraction(p,q)
      }
      if(tokens[i]==='^') {
        if(tokens[++i]!=='2')throw Error('power')
        i++; n=fraction(mul(n.n,n.n),n.d*n.d)
      }
      return n
    }
    function product() {
      let n=atom()
      while(i<tokens.length&& !['+','-',')'].includes(tokens[i])) {
        if(tokens[i]==='/') {
          // Only positive integer denominators. Refuse ambiguous strings like x/2y.
          const denominator=tokens[++i]
          if(!/^\d{1,8}$/.test(denominator))throw Error('division')
          i++
          if(i<tokens.length&&!['+','-',')','*'].includes(tokens[i]))throw Error('division')
          n=fraction(n.n,n.d*BigInt(denominator))
          continue
        }
        if(tokens[i]==='*') i++
        else if(/^\d/.test(tokens[i])) throw Error('adjacent numbers')
        const right=atom()
        n=fraction(mul(n.n,right.n),n.d*right.d)
      }
      return n
    }
    function add() {
      let n=fraction(zero())
      do {
        const negative=tokens[i]==='-'
        if(negative||tokens[i]==='+')i++
        n=combine(n,product(),negative?-1n:1n)
      } while(['+','-'].includes(tokens[i]))
      return n
    }
    const p=add()
    if(i!==tokens.length)throw Error('trailing')
    return p
  }
  function fmt(...terms) {
    let result=''
    for(const [a,x=''] of terms) if(a) {
      const v=a<0n?-a:a
      result+=(a<0n?'-':result?'+':'')+(v===1n&&x?'':String(v))+x
    }
    return result||'0'
  }
  const tri=(zh,en,ja)=>[zh,en,ja]
  function read(problem) {
    if(typeof problem!=='string'||problem.length>300||/[¹³⁰⁴-⁹₀-₉]/.test(problem))return null
    let s=problem.replaceAll('²','^2').normalize('NFKC').trim()
      .replace(/\\left(?=\s*\()|\\right(?=\s*\))|\\[()[\],!;:]|\$|[。.]$/g,'')
      .replace(/\\(?:geqslant|geq|ge)(?![a-zA-Z])|[≥⩾]/g,'>=').replace(/\\(?:leqslant|leq|le)(?![a-zA-Z])|[≤⩽]/g,'<=')
      .replace(/\\(?:cdot|times)(?![a-zA-Z])|[·×]/g,'*').replaceAll('−','-')
      .replace(/\\mathbb\s*(?:\{R\}|R)/g,'R').replace(/\\forall(?![a-zA-Z])/g,'∀').replace(/\\in(?![a-zA-Z])/g,'∈')
      .replace(/\\equiv(?![a-zA-Z])/g,'≡').replace(/\\quad|\\qquad/g,' ')
    if(/\d\s+\d/.test(s))return null
    const proof=/^(?:(?:请|试)?(?:证明|求证|证)|show(?:that)?|prove(?:that)?)[:,]?/i
    s=s.replace(/\s+/g,'')
    const universal=proof.test(s)||/恒成立$|恒等式|≡|を証明せよ|を示せ/.test(s)
    s=s.replace(proof,'')
      .replace(/\^\{2\}|\*\*2(?!\d)/g,'^2')
      .replace(/\\[dt]?frac\{([^{}]+)\}\{(\d+)\}/g,'(($1)/$2)')
      .replace(/(?:を証明せよ|を示せ|が成り立つことを示せ)$/,'')
    s=s.replace(/^(?:恒等式|不等式):?/,'').replace(/(?:恒)?成立$/,'')
    let declared
    const names='([a-z](?:(?:[,、和及と]|and)[a-z])?)'
    const real='(?:对(?:于)?(?:任意|所有|一切)(?:的)?实数|任意实数|for(?:all|any)real(?:numbers)?|任意の実数)'
    const intro=[
      real+names+'(?:について|に対して)?',
      '(?:设|若|已知|对(?:于)?任意|任意|∀)?'+names+'(?:为实数|是实数|均为实数|∈R)',
      '(?:设|若|已知)实数'+names
    ]
    for(const pattern of intro) {
      const match=s.match(new RegExp('^'+pattern+'[,、:]','i'))
      if(!match)continue
      declared=match[1]
      s=s.slice(match[0].length).replace(/^(?:则|都有|均有|有)/,'').replace(proof,'')
      break
    }
    if(!declared) {
      const suffix=s.match(new RegExp(',?'+real+names+'$','i')) ||
        s.match(new RegExp('(?:,∀?|∀)'+names+'∈R$'))
      if(suffix) {
        declared=suffix[1]
        s=s.slice(0,-suffix[0].length)
      }
    }
    const parts=s.match(/^([0-9a-z.+*/^()-]+)(>=|<=|>|<|=|≡)([0-9a-z.+*/^()-]+)$/)
    if(!parts||s.includes('pi'))return null
    const [,l,op,r]=parts
    const vars=[...new Set(s.match(/[a-z]/g))]
    if(!vars.length||vars.length>2)return null
    if(declared) {
      const allowed=declared.split(/[,、和及と]|and/i)
      if(allowed.length!==new Set(allowed).size||vars.some(v=>!allowed.includes(v)))return null
    }
    const delta=combine(parse(l,vars),parse(r,vars),-1n)
    if(op.startsWith('<'))delta.n=delta.n.map(v=>-v)
    return {l,op,r,vars,delta,universal:universal||!!declared}
  }
  function ratio(n,d) {
    const g=gcd(n,d)
    n/=g; d/=g
    if(d===1n)return String(n)
    return (n<0n?'-':'')+'\\frac{'+abs(n)+'}{'+d+'}'
  }
  function generate(problem) {
    const data=read(problem)
    if(!data)return null
    const {l,op,r,vars,delta,universal}=data
    const identity=op==='='||op==='≡',strict=op==='>'||op==='<'
    const relation=identity?'=':strict?'>':'\\ge '
    const statement=l.replaceAll('*','\\cdot ')+({'>=':'\\ge ','<=':'\\le ','>':'>','<':'<','=':'=','≡':'\\equiv '})[op]+r.replaceAll('*','\\cdot ')
    let [x,y='y']=vars
    let [f,d,e,a,b,c]=delta.n
    if(!a&&c) { [x,y]=[y,x]; [a,c]=[c,a]; [d,e]=[e,d] }
    const poly=fmt([a,x+'^2'],[b,x+y],[c,y+'^2'],[d,x],[e,y],[f])
    // Re-evaluate every proposed rational witness with positive denominators.
    function witness(X,Y=0n,Q=1n,R=1n) {
      if(Q<=0n||R<=0n||vars.length===1&&Y)return null
      const h=Q*R, u=X*R, v=Y*Q
      const value=a*u*u+b*u*v+c*v*v+(d*u+e*v)*h+f*h*h
      if(identity?value===0n:strict?value>0n:value>=0n)return null
      return {counterexample:x+'='+ratio(X,Q)+(vars.length>1?',\\ '+y+'='+ratio(Y,R):'')}
    }
    if(identity&&delta.n.some(Boolean)) {
      // A bare equation such as x²=4 may be a request to solve it.
      if(!universal)return null
      // These six evaluations determine a quadratic in two variables.
      for(const [u,v] of [[0n,0n],[1n,0n],[-1n,0n],[0n,1n],[0n,-1n],[1n,1n]]) {
        const bad=witness(u,v)
        if(bad)return bad
      }
      return null
    }
    if(f<0n||strict&&!f)return witness(0n)
    // For H(t)=a t²+b t+c, a<0 or a=0,b!=0, this t forces H(t)<0.
    const downhill=(linear,constant)=>(linear>0n?-1n:1n)*(abs(constant)+1n)
    if(a<0n||!a&&d)return witness(downhill(d,f))
    if(c<0n||!c&&e)return witness(0n,downhill(e,f))
    if(!a&&b)return witness(1n,downhill(b,f))
    const A=4n*a*c-b*b, B=4n*a*e-2n*b*d, D=4n*a*f-d*d
    // 4aP=(2ax+by+d)²+Ay²+By+D. Set the first square to zero.
    if(A<0n||!A&&B) {
      const Y=downhill(B,D)
      return witness(-b*Y-d,Y,2n*a)
    }
    const residual=A?4n*A*D-B*B:D
    if(a&&(residual<0n||strict&&!residual)) {
      if(A)return witness(b*B-2n*A*d,-B,4n*a*A,2n*A)
      return witness(-d,0n,2n*a)
    }
    const u=fmt([2n*a,x],[b,y],[d]),v=fmt([2n*A,y],[B])
    const rem=fmt([A,y+'^2'],[B,y],[D])
    const factor=4n*a*(A?4n*A:1n)
    const bound=fmt([A?4n*A:1n,'('+u+')^2'],[A?1n:0n,'('+v+')^2'],[residual])
    const nodes=[]
    function push(id,type,from,title,text,latex,detail) {
      nodes.push({id,type,from,title,text,latex,detail})
    }
    const subject=tri('代数','Algebra','代数')
    const difference=op.startsWith('<')?'R-L':'L-R'
    const scale=delta.d===1n?difference:delta.d+'('+difference+')'
    push('real','hypothesis',[],tri('实数范围','Real variables','実数の範囲'),
      tri('任取实数作为变量。','Take arbitrary real values for the variables.','任意の実数を変数の値とする。'),
      vars.join(',')+'\\in\\mathbb R',tri('记原式左右两边为 $L,R$。','Write $L,R$ for the left and right sides.','元の式の左辺と右辺を $L,R$ と書く。'))
    push('diff','construction',['real'],tri('两边作差','Take the difference','両辺の差'),
      tri(`令 $P=${scale}$，展开并合并同类项。`,`Set $P=${scale}$. Expand and collect terms.`,`$P=${scale}$ と置き、展開して同類項をまとめる。`),
      'P='+poly,delta.d===1n
        ? tri(`只需证明 $P${relation}0$。`,`It suffices to show $P${relation}0$.`,`$P${relation}0$ を示せばよい。`)
        : tri(`由于 $${delta.d}>0$，只需证明 $P${relation}0$。`,`Since $${delta.d}>0$, it suffices to show $P${relation}0$.`,`$${delta.d}>0$ なので $P${relation}0$ を示せばよい。`))
    if(!a) {
      push('constant','deduction',['diff'],tri('常数判断','Compare constants','定数の比較'),
        tri('含变量的项全部抵消，直接比较常数。','All variable terms cancel, leaving a comparison of constants.','変数を含む項はすべて相殺され、定数の比較に帰着する。'),
        `${f}${relation}0`,tri('该关系与变量取值无关。','This comparison is independent of the variables.','この関係は変数の値に依存しない。'))
      push('g','conclusion',['constant'],tri('原式成立','Conclusion','結論'),
        tri('将差式还原，得到原命题。','Undo the subtraction to obtain the original claim.','差の式を元に戻して主張を得る。'),
        statement,tri(`$P${relation}0$ 对所有实数取值成立。`,`$P${relation}0$ holds for all real inputs.`,`実数の範囲で $P${relation}0$ が常に成り立つ。`))
      const title=identity ? tri('多项式恒等式','Polynomial identity','多項式の恒等式') : tri('化简不等式','Simplifying an inequality','不等式の整理')
      return {nodes,subject,title}
    }
    push('square','deduction',['diff'],tri('配方','Complete the square','平方完成'),
      tri(`两边乘 $${4n*a}$，把含 $${x}$ 的项配成平方。`,`Multiply by $${4n*a}$ and complete the square in $${x}$.`,`$${4n*a}$ 倍し、$${x}$ について平方完成する。`),
      `${4n*a}P=(${u})^2${rem==='0'?'':rem.startsWith('-')?rem:'+'+rem}`,
      tri('展开右边的平方可逐项核对等式。','Expand the square on the right to check the coefficients.','右辺を展開すると各係数が一致する。'))
    if(A) push('second','deduction',['square'],tri('剩余项配方','Remaining square','残りの平方完成'),
      tri(`对 $${y}$ 的二次式再配方。`,`Complete the remaining square in $${y}$.`,`$${y}$ についても平方完成する。`),
      `${factor}P=${bound}`,tri(`将上式乘以 $${4n*A}$ 并整理。`,`Multiply the previous equality by $${4n*A}$ and simplify.`,`前の式を $${4n*A}$ 倍して整理する。`))
    push('sign','deduction',['real',A?'second':'square'],tri('平方非负','Nonnegative squares','平方の非負性'),
      tri('平方项均非负，常数项给出下界。','Dropping nonnegative squares gives a lower bound.','非負の平方項を除くと定数項が下界になる。'),
      `${factor}P\\ge ${residual}`,tri('所有平方项的系数均为正。','Every square has a positive coefficient.','各平方項の係数は正である。'))
    push('g','conclusion',['diff','sign'],tri('原不等式成立','The desired bound','結論'),
      tri(`除以正数 $${factor}$ 得 $P${relation}0$，移项即得原式。`,`Divide by $${factor}>0$ to get $P${relation}0$ and rearrange.`,`正数 $${factor}$ で割ると $P${relation}0$。移項すればよい。`),statement,
      tri('除以正数不改变不等号方向。','Division by a positive number preserves order.','正数で割っても不等号の向きは変わらない。'))
    return {nodes,subject,title:tri('二次不等式的配方证明','A quadratic inequality by completing squares','平方完成による二次不等式の証明')}
  }
  window.proveQuadratic=problem=>{try{return generate(problem)}catch{return null}}
})()

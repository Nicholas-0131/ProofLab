/* Exact local proofs for a deliberately small grammar. An unrecognized formula,
   an unproved identity or an unsuccessful residue check returns null. */
(function () {
  'use strict'
  const M=s=>'$'+s+'$'
  const numberTheory=['数论','Number theory','整数論']
  function graph(title,subject=numberTheory) {
    const nodes=[]
    function step(id,type,from,title,latex,text,detail) {
      nodes.push({id,type,title,latex,text,detail,from:from ? from.split(' ') : []})
    }
    return {step,proof:{title,subject,nodes}}
  }

  // Recognize notation without evaluating any of the user's text as code.
  function normalize(s) {
    return s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/gu,v=>'^'+v.normalize('NFKC'))
      .normalize('NFKC').replace(/[A-Za-z]{2,}/g,w=>w.toLowerCase())
      .replace(/\$|\\[()[\],;!]|\\(?:left|right|displaystyle|quad|qquad|limits)\b/g,'')
      .replace(/\\(?:notin|not\s*\\in)\b/g,'∉').replace(/\\in\b/g,'∈')
      .replace(/\\(?:mathbb|mathbf)\s*\{?([QZN])\}?/g,'$1')
      .replace(/\\sqrt\s*\{(\d+)\}(?!\s*\d)/g,'√$1').replace(/\\sqrt\s*(\d)(?!\s*\d)/g,'√$1')
      .replace(/\\(?:dots|ldots|cdots|dotsb)\b|⋯/g,'...')
      .replace(/\\(?:times|cdot)\b|[·×⋅]/g,'*').replace(/[−–]/g,'-')
      .replace(/\\(?:mid|vert)\b|∣/g,'|').replace(/\\(?:forall)\b/g,'∀')
      .replace(/\\(?:geq?|geqslant)\b|>=/g,'≥').replace(/\\(?:leq?|leqslant)\b|<=/g,'≤')
      .replace(/\\(?:Rightarrow|implies)\b|=>|→/gi,'⇒')
      .replace(/\\(?:Leftrightarrow|iff)\b|⇔/gi,'⇔')
      .replace(/\\(?:dfrac|tfrac)\b/g,'\\frac').replace(/\\sum|∑/g,'sum')
      .replace(/\s+/g,'').replace(/\^\{([0-9]+|n)\}/g,'^$1')
      .replace(/^[,，:：]+|[。.?!、,，]+$/g,'')
      .replace(/(?:を証明(?:してください|せよ|しなさい|する)|を示(?:せ|しなさい|してください)|を証明|を示す)$/,'')
  }
  function stripPrompt(s) {
    return s.replace(/^(?:(?:请|请你)?(?:用|使用|利用|通过)?(?:数学归纳法|反证法)?(?:证明|求证|证)(?:一下)?|(?:please)?(?:prove|show|demonstrate)(?:byinduction)?(?:that)?|証明)[:：,，、]*/,'')
  }
  function rootProof(input) {
    const s=input.replace(/^(?:根号下?|根號下?|ルート|sqrt|(?:the)?squarerootof)/,'√')
      .replace(/^(?:数字)?(\d+)的(?:算术)?平方根/,'√$1')
      .replace(/^(\d+)の(?:正の)?平方根/,'√$1')
      .replace(/^√\((\d+)\)/,'√$1').replace(/^√\{(\d+)\}/,'√$1')
      .replace(/^√([一二三四五六七八九]?)十([一二三四五六七八九]?)/u,(_,a,b)=>{
        const digits='〇一二三四五六七八九'
        return '√'+(10*(digits.indexOf(a)||1)+digits.indexOf(b))
      })
      .replace(/^√([一二三四五六七八九])/u,(_,v)=>'√'+'〇一二三四五六七八九'.indexOf(v))
    const match=/^√([1-9]\d{0,11})(?:(?:是|为|是一个|是个|為)?(?:无理数|無理數)|(?:is)?(?:an)?irrational(?:number)?|(?:は|が)?無理数(?:である|だ)?(?:こと)?|∉Q|不是有理数)$/.exec(s)
    if (!match) return null
    const n=Number(match[1])
    if (Number.isInteger(Math.sqrt(n))) return {counterexample:'\\sqrt{'+n+'}='+Math.sqrt(n)+'\\in\\mathbb Q'}
    let rest=n,p=2,e=0
    while (p*p<=rest) {
      while (rest%p===0) {rest/=p; e++}
      if (e%2) break
      p=p===2 ? 3 : p+2
      e=0
    }
    if (!e) {p=rest; e=1}
    const root='\\sqrt{'+n+'}', vp='v_{'+p+'}', pow=p+'^{'+e+'}'
    const factor=pow+(n===p**e?'':'\\cdot '+n/(p**e))
    const {proof,step}=graph(['√'+n+' 的无理性','Irrationality of √'+n,'√'+n+' の無理性'])
    step('a','theorem','',['素因数分解','Prime factors','素因数分解'],vp+'(ab)='+vp+'(a)+'+vp+'(b)',[
      '正整数有唯一的素因数分解。令 '+M(vp+'(a)')+' 表示素数 '+p+' 在正整数 '+M('a')+' 中的指数。',
      'Every positive integer has a unique prime factorization. Write '+M(vp+'(a)')+' for the exponent of the prime '+p+' in '+M('a')+'.',
      '正整数は一意に素因数分解できる。正整数 '+M('a')+' における素数 '+p+' の指数を '+M(vp+'(a)')+' と書く。'
    ],['正整数相乘时，同一素数的指数相加。','Multiplication adds the exponents of each prime.','積を取ると各素数の指数は加算される。'])
    step('b','deduction','a',['找出奇数次幂','An odd exponent','奇数の指数'],vp+'('+n+')='+e,[
      '分解得 '+M(n+'='+factor)+'，除去该素数幂后的商不再被 '+p+' 整除。',
      'Write '+M(n+'='+factor)+'. The remaining factor is not divisible by '+p+'.',
      M(n+'='+factor)+' と分解すると、残りの因子は '+p+' で割り切れない。'
    ],['连续除以 '+p+' 恰好 '+e+' 次，所得指数为奇数。','Exactly '+e+' successive divisions by '+p+' are possible. The exponent is odd.',p+' で割れる回数はちょうど '+e+' 回で、奇数である。'])
    step('c','definition','',['有理数的表示','Rational form','有理数の表示'],root+'\\in\\mathbb Q\\Rightarrow '+root+'=a/b',[
      '若该平方根有理，则它可以写成两个正整数 '+M('a,b')+' 的比。',
      'If the square root is rational, it is a ratio of positive integers '+M('a,b')+'.',
      'この平方根が有理数なら、正整数 '+M('a,b')+' の比で表せる。'
    ],['平方根为正。分数不必约成最简形式。','The root is positive. The fraction need not be reduced.','平方根は正である。既約分数にする必要はない。'])
    step('d','deduction','c',['平方并清除分母','Clear denominators','分母を払う'],'a^2='+n+'b^2',[
      '在有理性的假设下，将等式两边乘以 '+M('b')+' 再平方。',
      'Under the rationality assumption, multiply by '+M('b')+' and square both sides.',
      '有理数だと仮定し、両辺に '+M('b')+' を掛けて二乗する。'
    ],['这里 '+M('b>0')+'，所以分式有定义。','The denominator is positive.','分母は正である。'])
    step('f','deduction','a b d',['指数奇偶冲突','Parity contradiction','偶奇の矛盾'],'2'+vp+'(a)='+e+'+2'+vp+'(b)',[
      '比较等式两侧 '+p+' 的指数，左边为偶数，右边为奇数，矛盾。',
      'Compare exponents of '+p+'. The left side is even and the right side is odd, a contradiction.',
      p+' の指数を比較すると、左辺は偶数、右辺は奇数となり矛盾する。'
    ],['平方使每个素因数的指数加倍。','Squaring doubles each prime exponent.','二乗するとすべての素因数の指数が倍になる。'])
    step('g','conclusion','c f',['平方根无理','Irrationality','無理数'],root+'\\notin\\mathbb Q',[
      '不存在上述分数表示，所以该平方根是无理数。','No such rational representation exists, so the square root is irrational.','そのような分数表示は存在せず、この平方根は無理数である。'
    ],['由反证法得到结论。','This discharges the contradiction assumption.','背理法により結論を得る。'])
    return proof
  }

  // Polynomials are arrays of BigInt coefficients in increasing degree.
  function clean(a) {
    while (a.length>1 && !a.at(-1)) a.pop()
    if (a.length>33 || a.some(c=>c.toString().length>64)) throw RangeError()
    return a
  }
  const scale=(a,k)=>a.map(c=>c*k)
  const plus=(a,b)=>clean(Array.from({length:Math.max(a.length,b.length)},(_,i)=>(a[i]||0n)+(b[i]||0n)))
  function times(a,b) {
    const out=Array(a.length+b.length-1).fill(0n)
    a.forEach((x,i)=>b.forEach((y,j)=>{out[i+j]+=x*y}))
    return clean(out)
  }
  const eq=(a,b)=>a.length===b.length && a.every((x,i)=>b[i]===x)
  const value=(a,r)=>a.reduceRight((v,c)=>v*BigInt(r)+c,0n)
  const shifted=a=>a.reduceRight((v,c)=>plus(times(v,[-1n,1n]),[c]),[0n])
  function polynomial(source,variable='n') {
    let i=0
    function unit() {
      let a
      if (source[i]===variable) {i++; a=[0n,1n]}
      else if (source[i]==='(') {
        i++
        a=expression()
        if (source[i++]!==')') throw SyntaxError()
      } else {
        const number=/^\d{1,10}(?!\d)/.exec(source.slice(i))
        if (!number) throw SyntaxError()
        i+=number[0].length
        a=[BigInt(number[0])]
      }
      if (source[i]==='^') {
        const exp=/^\d{1,2}(?!\d)/.exec(source.slice(++i))
        if (!exp || +exp[0]<1 || +exp[0]>32) throw RangeError()
        i+=exp[0].length
        const base=a
        for(let j=1;j<+exp[0];j++) a=times(a,base)
      }
      return a
    }
    function product() {
      let a=unit()
      while (source[i]==='*' || source[i]==='(' || source[i]===variable) {
        if (source[i]==='*') i++
        a=times(a,unit())
      }
      return a
    }
    function expression() {
      const sign=source[i]==='-' ? (i++,-1n) : 1n
      let a=scale(product(),sign)
      while(source[i]==='+' || source[i]==='-') {
        const op=source[i++]
        a=plus(a,scale(product(),op==='+'?1n:-1n))
      }
      return a
    }
    const result=expression()
    if (i!==source.length) throw SyntaxError()
    return result
  }
  function print(a,v='n') {
    let s=''
    for (let i=a.length-1; i>=0; i--) {
      const c=a[i]
      if (!c) continue
      const k=c<0n?-c:c
      s+=(c<0n?'-':s?'+':'')+(i && k===1n?'':String(k))+(i?v:'')+(i>1?'^{'+i+'}':'')
    }
    return s || '0'
  }
  const tex=s=>s.replace(/\^(\d+)/g,'^{$1}').replace(/\*/g,'\\cdot ')

  function condition(s) {
    const m=/^(.+?)(?:(?:一定|必定|也|必|都|总|也一定)?(?:是|为|是一个|是个)?(偶数|奇数)|(?:is)?(?:an?)?(even|odd)(?:number|integer)?|(?:は|が)(偶数|奇数)(?:である|だ)?(?:こと)?)$/.exec(s)
    let expr,modulus,residue=0
    if (m) {
      expr=m[1]
      residue=['奇数','odd'].includes(m[2]||m[3]||m[4])?1:0
      modulus=2
    } else {
      const direct=/^(\d{1,3})(?:\||整除|divides)(.+)$/.exec(s)
      const reverse=/^(.+?)(?:总是?能被|一定能被|都能被|能被|可以被|被|是|为|isdivisibleby|isamultipleof|は)(\d{1,3})(?:整除|的倍数|の倍数(?:である|だ)?(?:こと)?|で割り切れる(?:こと)?)?$/.exec(s)
      if (direct) {modulus=+direct[1];expr=direct[2]}
      else if (reverse && !/(?:是|为|は)\d+$/.test(s)) {modulus=+reverse[2];expr=reverse[1]}
      else return null
    }
    if (modulus<2 || modulus>100 || !expr.includes('n')) return null
    const poly=polynomial(expr)
    const latex=tex(expr)
    const holds=r=>((value(poly,r)%BigInt(modulus))+BigInt(modulus))%BigInt(modulus)===BigInt(residue)
    const statement=modulus===2 ? latex+'\\equiv '+residue+'\\pmod{2}' : modulus+'\\mid ('+latex+')'
    return {modulus,residue,poly,expr,latex,holds,statement}
  }
  function divisibility(s) {
    s=s.replace(/n的平方|nの二乗|(?:the)?squareofn|nsquared/g,'n^2')
      .replace(/n的立方|nの三乗|(?:the)?cubeofn|ncubed/g,'n^3')
      .replace(/^(?:若|如果|假如|设|if|let|整数)/,'')
      .replace(/^(?:整数|正整数)n/,'n')
      .replace(/^(?:一个|任意一个|任意|任何)?(奇数|偶数)的平方/,'n为$1则n^2')
      .replace(/^(奇数|偶数)の二乗/,'nが$1ならばn^2')
      .replace(/^(?:the)?squareof(?:an?|every|any)?(odd|even)(?:integer|number)/,'nis$1thenn^2')
      .replace(/^(?:the)?productoftwoconsecutiveintegers/,'n(n+1)')
      .replace(/^(?:任意|任何)?两个连续整数的(?:乘)?积/,'n(n+1)')
      .replace(/^(?:任意|任何)?连续两个整数的(?:乘)?积/,'n(n+1)')
      .replace(/^(?:任意|任何)?(?:的)?(奇数|偶数)n[,、]?/,'n为$1则')
      .replace(/[,、](?:证明|求证)|(?:则|那么一定|那么|ならば|なら|のとき|とする[,、]|then|⇒)/g,';')
      .replace(/(奇数|偶数|odd|even)[,、](?=n)/,'$1;')
      .replace(/[,、];|;[,、]/g,';')
      .replace(/(奇数|偶数)(?:的)?$/,'$1')
    const equivalent=/[,、]?(?:反之亦然|andconversely|andviceversa)$/.test(s)
    if(equivalent) s=s.replace(/[,、]?(?:反之亦然|andconversely|andviceversa)$/,'').replace(';','⇔')
    const same=/^(.+?)(?:与|和|and)(.+?)(?:的?奇偶性相同|havethesameparity)$/.exec(s)
    const iff=s.split(/,?(?:当且仅当|ifandonlyif|iff|⇔),?/)
    if (same || iff.length===2) {
      const left=condition(same?same[1]+'是偶数':iff[0])
      const right=condition(same?same[2]+'是偶数':iff[1])
      if (left?.modulus!==2 || right?.modulus!==2 || left.residue!==right.residue) return null
      const test=condition('('+left.expr+')-('+right.expr+')是偶数')
      const result=residueProof(test,null)
      if(!result) return null
      result.title=['奇偶性相同','Equal parity','偶奇の一致']
      const last=result.nodes.at(-1)
      last.type='deduction'
      result.nodes.push({id:'equivalent',type:'conclusion',title:result.title,from:[last.id],
        latex:left.latex+'\\equiv '+right.latex+'\\pmod{2}',
        text:['两式之差为偶数，因此奇偶性相同。','The difference is even, so the expressions have the same parity.','差が偶数なので、両式の偶奇は一致する。'],
        detail:['两者同时为偶数，或同时为奇数。','Both are even or both are odd.','ともに偶数か、ともに奇数である。']})
      return result
    }
    const parts=s.split(';')
    if(parts.length>2) return null
    const test=condition(parts.at(-1))
    const given=parts.length===2 ? condition(parts[0]) : null
    if(!test || parts.length===2 && !given) return null
    return residueProof(test,given)
  }
  function residueProof(test,given) {
    let d=test.modulus
    if(given) while(d%given.modulus) d+=test.modulus
    if(d>100) return null
    const all=Array.from({length:d},(_,i)=>i)
    const choices=given ? all.filter(given.holds):all
    if (!choices.length || !choices.every(test.holds)) return null
    const {modulus:m,residue:b,latex:P}=test
    const name=m===2 ? (b?['奇数','Odd','奇数']:['偶数','Even','偶数']) :
      ['被 '+m+' 整除','Divisible by '+m,m+' の倍数']
    const display=P.replaceAll('\\cdot ','·').replace(/\^\{(\d+)\}/g,(_,v)=>[...v].map(c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join(''))
    const {step,proof}=graph([display+' 是'+(m===2?name[0]:m+' 的倍数'),display+' · '+name[1],display+' は'+name[2]])
    const prem=given ? ',\\quad '+given.statement : ''
    step('a','hypothesis','',['整数条件','Integer domain','整数の条件'],'n\\in\\mathbb Z'+prem,[
      '任取满足题设的整数 '+M('n')+'。','Let '+M('n')+' be any integer satisfying the stated conditions.','条件を満たす整数 '+M('n')+' を任意に取る。'
    ],['偶数和奇数分别对应模 2 的余数 0 和 1。','Even and odd integers have residues 0 and 1 modulo 2, respectively.','偶数と奇数の 2 を法とする剰余はそれぞれ 0 と 1 である。'])
    step('b','theorem','',['同余与多项式','Congruence','合同式の性質'],'x\\equiv y\\Rightarrow P(x)\\equiv P(y)',[
      '对任意固定的正整数模数，整系数多项式保持同余关系。','Every polynomial with integer coefficients preserves congruence for a fixed positive modulus.','任意の正の法について、整数係数多項式は合同関係を保つ。'
    ],['同余与加法、减法和乘法相容。','Congruence is compatible with addition, subtraction and multiplication.','合同式では加減乗算ができる。'])
    step('c','construction','a',['带余除法','Euclidean division','除法の原理'],'n='+d+'q+r,\\quad 0\\le r<'+d,[
      '用 '+d+' 除 '+M('n')+'，得整数商 '+M('q')+' 与余数 '+M('r')+'。','Divide '+M('n')+' by '+d+' with integer quotient '+M('q')+' and remainder '+M('r')+'.',M('n')+' を '+d+' で割り、整数の商 '+M('q')+' と余り '+M('r')+' を得る。'
    ],['模数取所有相关模数的最小公倍数。','Use the least common multiple of the relevant moduli.','関係する法の最小公倍数を用いる。'])
    const rs=choices.length<9 ? 'r\\in\\{'+choices.join(',')+'\\}' : '0\\le r<'+d
    const values=choices.map(r=>M('P('+r+')='+value(test.poly,r))).join(', ')
    const claim=M('P(n)='+P)
    const possible=given ? M('r\\in\\{'+choices.join(',')+'\\}') : M('0\\le r<'+d)
    step('d','deduction','a b c',['筛选余数','Possible residues','剰余の分類'],rs,[
      '将条件应用于余数，得到所有可能情形 '+possible+'。','Applying the conditions to the remainder gives exactly the cases '+possible+'.','条件を余りに適用すると、可能な場合は '+possible+' となる。'
    ],['逐个代入从 0 到 '+(d-1)+' 的整数，保留符合前提的余数。','Test the integers from 0 to '+(d-1)+' and retain the ones satisfying the premises.','0 から '+(d-1)+' までを調べ、仮定を満たす余りを残す。'])
    step('f','deduction','d',['逐项计算','Check each case','各場合の計算'],'P(r)\\equiv '+b+'\\pmod{'+m+'}',[
      '记 '+claim+'。所有允许的余数代入后，结果模 '+m+' 都余 '+b+'。','Put '+claim+'. For every allowed remainder the result modulo '+m+' is '+b+'.',claim+' とする。どの余りを代入しても、値を '+m+' で割った余りは '+b+' である。'
    ],[values,values,values])
    step('g','conclusion','b c f',name,test.statement,[
      '由于 '+M('n\\equiv r\\pmod{'+m+'}')+'，将余数代回即可得到原命题。','Since '+M('n\\equiv r\\pmod{'+m+'}')+', the congruence for '+M('P(r)')+' holds for '+M('P(n)')+' as well.',M('n\\equiv r\\pmod{'+m+'}')+' なので、'+M('P(r)')+' に対する合同式は '+M('P(n)')+' でも成り立つ。'
    ],['余数分类穷尽所有符合题设的整数。','The cases exhaust all integers satisfying the premises.','この分類で仮定を満たすすべての整数を尽くした。'])
    return proof
  }

  // Verify a proposed finite sum by an exact polynomial identity, not by
  // checking a sample of n's. A denominator is allowed only on the whole RHS.
  function summation(s) {
    s=s.replace(/^(?:前n个正整数(?:的和|之和|和)(?:是|为)|(?:the)?sumofthefirstnpositiveintegersis|1からnまでの整数の和は)/,'1+2+...+n=')
      .replace(/^(?:前n个(?:正)?奇数(?:的和|之和|和)(?:是|为)|(?:the)?sumofthefirstnodd(?:positive)?(?:numbers|integers)is)/,'1+3+...+(2n-1)=')
      .replace(/=\\frac\{1\}\{2\}n\(n\+1\)$/,'=n(n+1)/2')
      .replace(/\\frac\{([^{}]+)\}(\d)$/,'\\frac{$1}{$2}')
    const parts=s.split('=')
    let variable='k',body,rhs
    const sigma=/^sum_\{([ijk])=1\}\^n(.+)=(.+)$/.exec(s)
    if (sigma) {
      ;[,variable,body,rhs]=sigma
      let depth=0
      for (const ch of body) {
        if (ch==='(') depth++
        if (ch===')') depth--
        if (!depth && (ch==='+' || ch==='-')) return null
      }
    }
    else if(parts.length===2) {
      const lhs=parts[0]
      if (/^1\+2\+(?:3\+)?\.\.\.\+n$/.test(lhs)) body='k'
      else if (/^1\+3\+(?:5\+)?\.\.\.\+\(2n-1\)$/.test(lhs)) body='2k-1'
      else if (/^2\+4\+(?:6\+)?\.\.\.\+\(?2n\)?$/.test(lhs)) body='2k'
      else {
        const power=/^1\^(\d+)\+2\^\1\+(?:3\^\1\+)?\.\.\.\+n\^\1$/.exec(lhs)
        if (!power) return null
        body='k^'+power[1]
      }
      rhs=parts[1]
    } else return null
    let numerator=rhs,den='1'
    const frac=/^\\frac\{([^{}]+)\}\{(\d{1,8})\}$/.exec(rhs)
    const quotient=/^([^/]+)\/(\d{1,8})$/.exec(rhs)
    if (frac) [,numerator,den]=frac
    else if (quotient) {
      ;[,numerator,den]=quotient
      let level=0
      for (const c of numerator) {
        if(c==='(') level++
        if(c===')') level--
        if(!level && (c==='+' || c==='-')) return null
      }
    } else if (/^\((?:n\(n\+1\)\/2|\\frac\{n\(n\+1\)\}\{2\})\)\^2$/.test(rhs)) {
      numerator='n^2(n+1)^2'
      den='4'
    }
    const d=BigInt(den)
    if(!d) return null
    const summand=polynomial(body,variable)
    const Q=polynomial(numerator)
    const diff=plus(Q,scale(shifted(Q),-1n))
    if (Q[0]!==0n || !eq(diff,scale(summand,d)) || Q.length<2) return null
    const {proof,step}=graph(['求和公式的归纳证明','A sum by induction','和の公式の帰納法による証明'],['代数','Algebra','代数'])
    const P=tex(body.replaceAll(variable,'k'))
    const result=den==='1'?tex(numerator):'\\frac{'+tex(numerator)+'}{'+den+'}'
    const formula='\\sum_{k=1}^{n}'+(summand.filter(Boolean).length>1?'\\left('+P+'\\right)':P)+'='+result
    const S=M('S_n')
    step('a','definition','',['记号','Notation','記号'],'S_n=\\sum_{k=1}^n P(k)',[
      '取非负整数 '+M('n')+'。令 '+M('P(k)='+P)+'，'+S+' 表示题中的和。','For nonnegative integers '+M('n')+', let '+M('P(k)='+P)+'. Denote the sum by '+S+'.','非負整数 '+M('n')+' に対し、'+M('P(k)='+P)+' とし、和を '+S+' と書く。'
    ],['从 1 开始求和，约定空和为零。','Start at 1 and take the empty sum to be zero.','1 から和を取り、空和をゼロとする。'])
    step('b','definition','',['候选闭式','Proposed formula','右辺の式'],'T_n='+result,[
      '设 '+M('Q(n)='+print(Q))+'，则右边等于 '+M('T_n=Q(n)/'+den)+'。','Write '+M('Q(n)='+print(Q))+', so the right side is '+M('T_n=Q(n)/'+den)+'.',M('Q(n)='+print(Q))+' とおくと右辺は '+M('T_n=Q(n)/'+den)+' である。'
    ],['只需证明 '+M('S_n=T_n')+'。','We need to show '+M('S_n=T_n')+'.',M('S_n=T_n')+' を示せばよい。'])
    step('c','deduction','a b',['归纳起点','Base case','初期条件'],'S_0=T_0=0',[
      '空和等于零。右边代入零也得到零。','The empty sum is zero. The proposed formula also gives zero at zero.','空和はゼロであり、右辺にゼロを代入してもゼロを得る。'
    ],['右边分子的常数项为零。','The numerator has zero constant term.','分子の定数項はゼロである。'])
    const expansion=M('Q(n)-Q(n-1)='+print(diff)+'='+den+'P(n)')
    step('d','lemma','a b',['比较相邻项','First differences','階差の比較'],'T_n-T_{n-1}=P(n)',[
      '对 '+M('n\\ge 1')+'，展开分子并相减，得到 '+expansion+'。','For '+M('n\\ge 1')+', expand the numerators and subtract to get '+expansion+'.',M('n\\ge 1')+' で分子を展開し引き算すると '+expansion+' となる。'
    ],['代入展开得 '+M('Q(n-1)='+print(shifted(Q)))+'，相减后除以 '+den+'。','Substitution gives '+M('Q(n-1)='+print(shifted(Q)))+'. Subtract and divide by '+den+'.','代入すると '+M('Q(n-1)='+print(shifted(Q)))+' となる。差を '+den+' で割る。'])
    step('f','deduction','a d',['归纳步骤','Inductive step','帰納段階'],'S_n=T_{n-1}+P(n)=T_n',[
      '若 '+M('S_{n-1}=T_{n-1}')+'，在两边同时加上最后一项 '+M('P(n)')+'。','If '+M('S_{n-1}=T_{n-1}')+', add the last term '+M('P(n)')+' to both sides.',M('S_{n-1}=T_{n-1}')+' なら、両辺に末項 '+M('P(n)')+' を加える。'
    ],['由求和定义，'+M('S_n=S_{n-1}+P(n)')+'。','By definition, '+M('S_n=S_{n-1}+P(n)')+'.','和の定義より '+M('S_n=S_{n-1}+P(n)')+' である。'])
    step('g','conclusion','c f',['求和公式','Sum formula','和の公式'],formula,[
      '由数学归纳法，所求等式对所有非负整数成立。','By induction the formula holds for every nonnegative integer.','数学的帰納法により、すべての非負整数で等式が成り立つ。'
    ],['起点成立，归纳步骤将等式从前一项传到下一项。','The base case starts the induction and the step propagates the identity.','初期条件と帰納段階からすべての場合が従う。'])
    return proof
  }

  function withoutDomain(s) {
    s=s.replace(/^(?:すべての|任意の)?(?:正の整数|自然数|整数)n(?:に対し(?:て)?|について)[,、。]*/,'')
      .replace(/^(?:若|设|如果)?(?:正整数|整数)n(?=是|为|が|は)/,'n')
      .replace(/^(?:若|设|如果)?n(?:为|是)(?:正整数|整数)且/,'')
    const domain=/(?:对(?:于)?|设|若|给定|当)?(?:所有|任意|任何|每个)?(?:的)?(?:正整数|非负整数|自然数|整数)n(?:而言|时|都有)?|(?:设|若|当)?n(?:是|为)(?:一个)?(?:正整数|非负整数|自然数|整数)|(?:∀)?n(?:∈(?:Z|N)\+?|≥[01])|for(?:all|any|every)(?:positive|nonnegative)?integers?n|letnbe(?:an?)?(?:positive|nonnegative)?integer|(?:すべての|任意の)?(?:正の整数|自然数|整数)n(?:に対し(?:て)?|について)?|nを(?:正の整数|自然数|整数)とする/
    return stripPrompt(s.replace(new RegExp('^(?:'+domain.source+')[,、。.:]*'),'')
      .replace(new RegExp('[,、]*(?:'+domain.source+')$'),''))
  }
  window.proveAlgebra=function(problem) {
    if (typeof problem!=='string' || !problem.trim() || problem.length>600) return null
    try {
      const input=stripPrompt(normalize(problem))
      const root=rootProof(input)
      if(root) return root
      const s=withoutDomain(input).replace(/(?:である)?こと$/,'')
      return summation(s) || divisibility(s)
    } catch { return null }
  }
})()

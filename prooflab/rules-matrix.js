// Matrix products. Keep factor order explicit in both inverse checks.
(function () {
  'use strict'

  const inverse = a => a+'^{-1}'
  const reversed = word => [...word].reverse().map(inverse).join('')
  const product = '[A-Z]{2,5}'
  const subject = ['线性代数','Linear algebra','線形代数']

  function normalize(s) {
    return s.replace(/⁻¹/g,'^-1').replace(/ᵀ/g,'^T').normalize('NFKC')
      .replace(/\\(?:left|right|qquad|quad|cdot|[()[\],:;! ])|\$|[·⋅*]/g,'')
      .replace(/\\times|×/g,'x').replace(/[−–]/g,'-')
      .replace(/\^(?:\{-1\}|\(-1\))/g,'^-1')
      .replace(/\^(?:\{(?:T|\\top|\\mathrm\{T\})\}|\\top|⊤)/g,'^T')
      .replace(/[,、。:.;\s]/g,'')
      .replace(/^(?:(?:请|试)?(?:证明|求证)|(?:please)?(?:prove|show)(?:that)?)/i,'')
  }

  // A free-standing inverse identity has the usual domain restriction that all
  // factors are invertible. Mere claims of invertibility need hypotheses.
  function identity(goal, power) {
    const match=goal.match(/^\(([A-Z]{2,5})\)\^(-1|T)=(.+)$/)
    if(!match||match[2]!==power)return null
    const rhs=[...match[1]].reverse().map(x=>x+'^'+power).join('')
    return rhs===match[3]?match[1]:null
  }

  const decl=[
    /^(?:设|已知|假设|若|令|如果)?([A-Z](?:(?:和|与|及)?[A-Z]){1,4})(?:都|均)?(?:是|为)?(?:两个|三个|四个|五个)?(?:同阶的?|n阶的?|nxn的?)?(?:可逆的?(?:方阵|矩阵)|(?:方阵|矩阵)(?:都|均)?可逆|可逆)/,
    /^(?:(?:let|assume(?:that)?|suppose(?:that)?|if)?([A-Z](?:(?:and)?[A-Z]){1,4})(?:be|are)(?:two|three|four|five)?(?:nxn|same-?size[d]?)?(?:invertible|nonsingular)(?:(?:square|nxn)?matrices(?:of(?:the)?same(?:order|size|dimension))?)?)/i,
    /^([A-Z](?:と?[A-Z]){1,4})(?:を|は|が)(?:ともに|すべて)?(?:同じ(?:大きさ|サイズ|次数)の|同(?:じ)?型の|同じ次元の|同じ位数の|同サイズの|n次の?|nxnの?)?(?:正則|可逆)(?:な?正方行列|行列)?(?:であるとする|とする|であるとき|のとき|ならば|である)?/
  ]
  const claims=[
    new RegExp('^(?:其乘积|它们的乘积|乘积)?('+product+')(?:也|仍然?|必|一定)?(?:是|为)?可逆(?:的?(?:矩阵|方阵)|的)?(?:(?:并且?|且)?(.+))?$'),
    new RegExp('^(?:theproduct)?('+product+')(?:is(?:also)?|mustbe)invertible(?:(?:and(?:that)?)?(.+))?$','i'),
    new RegExp('^('+product+')(?:は|も|が)(?:正則|可逆)(?:行列)?(?:であることを(?:示し|証明し)|であり|である|で)?(.*)$')
  ]
  const findInverse=/^(?:求出?(?:它|其|该矩阵)的?逆(?:矩阵)?|(?:find|determine|compute)(?:its|the)inverse(?:matrix)?|(?:その)?逆行列を(?:求めよ|求めなさい|求めてください))$/i

  function parse(problem) {
    if(typeof problem!=='string'||problem.length>500)return null
    const s=normalize(problem)
    const plain=s.replace(/(?:こと)?を(?:証明せよ|示せ|示しなさい|示してください|証明してください)$/,'')
    const transpose=identity(plain,'T')
    if(transpose&&transpose.length===2)return {transpose}
    const formula=identity(plain,'-1')
    if(formula)return {word:formula}
    if(/^(?:(?:两个|多个)?同阶)?可逆(?:矩阵|方阵)的?乘?积(?:也|仍然?|必)?(?:是)?可逆(?:矩阵|方阵)?$/.test(s)||
       /^(?:the)?productof(?:two)?invertible(?:square)?matricesisinvertible$/i.test(s)||
       /^(?:二つの)?正則行列の積(?:は|も)正則(?:行列)?(?:である)?$/.test(plain))return {word:'AB'}
    for(const pattern of decl){
      const m=plain.match(pattern)
      if(!m)continue
      const names=m[1].replace(/和|与|及|and|と/gi,'')
      if(!/^[A-Z]{2,5}$/.test(names)||new Set(names).size!==names.length)continue
      const bound=w=>w&&[...w].every(x=>names.includes(x))&&[...names].every(x=>w.includes(x))
      const goal=plain.slice(m[0].length).replace(/^(?:则|那么|(?:请|试)?(?:证明|求证)|(?:please)?(?:prove|show)(?:that)?|then)/i,'')
      const word=identity(goal,'-1')||goal.match(/^求出?([A-Z]{2,5})的?逆(?:矩阵)?$/)?.[1]||
        goal.match(/^求出?\(([A-Z]{2,5})\)\^-1$/)?.[1]||
        goal.match(/^(?:(?:find|determine|compute)(?:the)?inverseof|sois)([A-Z]{2,5})$/i)?.[1]||
        goal.match(/^([A-Z]{2,5})の逆行列を(?:求めよ|求めなさい|求めてください)$/)?.[1]
      if(bound(word))return {word}
      for(const claim of claims){
        const match=goal.match(claim)
        if(!match||!bound(match[1]))continue
        const [,word,rest]=match
        if(!rest||findInverse.test(rest)||identity(rest,'-1')===word||
          rest==='求'+word+'的逆矩阵'||rest==='求('+word+')^-1'||rest==='findtheinverseof'+word)return {word}
      }
    }
    return null
  }

  function inverseProof(word){
    const factors=[...new Set(word)].join(',')
    const unit=word.includes('I')?'\\mathrm{Id}':'I'
    const X=[...'XYZUVW'].find(x=>!word.includes(x))
    const inv=reversed(word)
    const nodes=[]
    const add=(id,type,from,title,latex,text,detail)=>nodes.push({id,type,from,title,latex,text,detail})
    add('given','hypothesis',[],['可逆性条件','Invertible factors','正則性の仮定'],
      factors+'\\in\\mathrm{GL}_{n}(\\mathbb F)',
      ['设 $'+factors+'$ 为同一域上的同阶可逆方阵。',
       'Let $'+factors+'$ be invertible square matrices of the same size over one field.',
       '$'+factors+'$ を同じ体上の同じ次数の正則行列とする。'],
      ['记单位矩阵为 $'+unit+'$。','Write $'+unit+'$ for the identity matrix.','単位行列を $'+unit+'$ と書く。'])
    add('pairs','deduction',['given'],['各因子与逆矩阵','Each factor and its inverse','各因子とその逆行列'],
      '\\begin{aligned}'+[...new Set(word)].map(a=>a+inverse(a)+'&='+inverse(a)+a+'='+unit).join('\\\\')+'\\end{aligned}',
      ['每个因子与它的逆矩阵按任意一种顺序相乘都得到单位矩阵。',
       'Each factor times its own inverse in either order gives the identity.',
       '各因子とその逆行列の積は、どちらの順に掛けても単位行列になる。'],
      ['这是可逆矩阵的定义。','This follows from the definition of an inverse.','逆行列の定義による。'])
    add('candidate','construction',['given'],['逆序构造','Reverse the order','逆順に並べる'],X+'='+inv,
      ['将各因子的逆矩阵按相反的顺序相乘，记所得矩阵为 $'+X+'$。',
       'Form $'+X+'$ by multiplying the individual inverses in reverse order.',
       '各因子の逆行列を逆順に掛け、その積を $'+X+'$ とする。'],
      ['这样在乘积的交界处就有一对相邻的互逆矩阵。',
       'This places an inverse next to its original factor where the products meet.',
       'この順序なら、積の境目で因子とその逆行列が隣り合う。'])
    for(const right of [true,false]){
      let remaining=word
      const side=right?'('+word+')'+X:X+'('+word+')'
      const chain=[]
      while(remaining){
        const a=right?remaining.at(-1):remaining[0]
        remaining=right?remaining.slice(0,-1):remaining.slice(1)
        chain.push(right?remaining+'('+a+inverse(a)+')'+reversed(remaining):
          reversed(remaining)+'('+inverse(a)+a+')'+remaining)
      }
      const calc='$'+side+'='+chain.join('=')+'='+unit+'$'
      add(right?'right':'left','deduction',['pairs','candidate'],
        right?['验证右逆','Check the right inverse','右逆行列の確認']:['验证左逆','Check the left inverse','左逆行列の確認'],
        side+'='+unit,
        ['利用结合律，从中间开始逐对消去相邻的互逆因子。',
         'Use associativity to cancel adjacent inverse pairs from the center out.',
         '結合法則を使い、中央から順に隣り合う因子と逆行列を消去する。'],
        [calc+'。全程只改变括号的位置。',calc+'. Only the grouping changes.',calc+'。括弧の位置だけを変えた。'])
    }
    add('result','conclusion',['right','left'],['乘积的逆矩阵','Inverse of the product','積の逆行列'],
      inverse('('+word+')')+'='+inv,
      ['所以 $'+word+'$ 可逆，其逆矩阵就是 $'+X+'$。',
       'Thus $'+word+'$ is invertible, with inverse $'+X+'$.',
       '従って $'+word+'$ は正則で、逆行列は $'+X+'$ である。'],
      ['两侧的乘积都是单位矩阵，符合逆矩阵的定义。',
       'Both products are the identity, as required by the definition of an inverse.',
       '左右どちらから掛けても単位行列になるので、逆行列の定義を満たす。'])
    return {title:['矩阵乘积的逆','Inverse of a matrix product','行列の積の逆行列'],subject,nodes}
  }

  function transposeProof([A,B]){
    const nodes=[]
    const add=(id,type,from,title,latex,text,detail)=>nodes.push({id,type,from,title,latex,text,detail})
    const left='('+A+B+')^{T}',right=B+'^{T}'+A+'^{T}'
    const sum='\\sum_{k=1}^n '
    add('given','hypothesis',[],['矩阵的大小','Dimensions','行列のサイズ'],
      A+'\\in\\mathbb F^{m\\times n},\\quad '+B+'\\in\\mathbb F^{n\\times p}',
      ['设两矩阵在同一域上，且可相乘。','Take two matrices over the same field with compatible dimensions.','同じ体上の積が定義できる二つの行列を取る。'],
      ['两边都是 $p\\times m$ 矩阵，任取行列下标 $i,j$。','Both sides have size $p\\times m$. Fix any row and column indices $i,j$.','両辺は $p\\times m$ 行列なので、行と列の添字 $i,j$ を任意に取る。'])
    add('entry','deduction',['given'],['展开左边','Expand the left side','左辺の展開'],
      '['+left+']_{ij}=('+A+B+')_{ji}='+sum+A+'_{jk}'+B+'_{ki}',
      ['转置交换行列下标。','Transposition swaps the indices.','転置により行と列の添字が入れ替わる。'],
      ['按矩阵乘法定义计算第 $j$ 行第 $i$ 列。','Use the product rule at row $j$, column $i$.','行列積の定義から第 $j$ 行第 $i$ 列の成分を計算する。'])
    add('swap','deduction',['entry'],['交换标量因子','Commute the scalars','スカラーの交換'],
      sum+A+'_{jk}'+B+'_{ki}='+sum+'('+B+'^T)_{ik}('+A+'^T)_{kj}',
      ['每一项中的两个元素是域中的标量，可以交换顺序。','In each term, the two entries are scalars in a field and commute.','各項の二つの成分は体の元なので積の順序を交換できる。'],
      ['交换之后，将各元素写成转置矩阵的元素。','After swapping, express each entry using the transposed matrix.','順序を変えた後、各成分を転置行列の成分で表す。'])
    add('result','conclusion',['swap'],['转置反转乘积顺序','Transpose reverses the order','転置により積の順序が逆になる'],
      left+'='+right,
      ['右侧求和恰为 $('+right+')_{ij}$。','The final sum equals $('+right+')_{ij}$.','最後の和は $('+right+')_{ij}$ に等しい。'],
      ['任意对应位置的元素都相等，所以两矩阵相等。','All corresponding entries agree, so the matrices are equal.','対応するすべての成分が等しいので、行列は等しい。'])
    return {title:['矩阵乘积的转置','Transpose of a matrix product','行列の積の転置'],subject,nodes}
  }

  window.proveMatrix=function(problem){
    const parsed=parse(problem)
    if(!parsed)return null
    return parsed.transpose?transposeProof(parsed.transpose):inverseProof(parsed.word)
  }
})()

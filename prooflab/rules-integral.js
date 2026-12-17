// Match the entire claim. Only the original regularity assumption can vary.
(function () {
  'use strict'

  function regularity(problem) {
    if (typeof problem !== 'string' || problem.length > 600) return null
    const raw = problem.replaceAll('₀', '_0').replaceAll('¹', '^1').replaceAll('ᶜ', '^c').normalize('NFKC')
    // Reserve @ for internal tokens. Do not conflate f and a primitive F.
    if (/@|(?:^|[^a-zA-Z])F(?![a-zA-Z])/.test(raw)) return null
    const s = raw.toLowerCase()
      .replace(/\\int(?![a-z])/g, '∫').replace(/\\in\b/g, '∈').replace(/\\exists\b/g, '∃')
      .replace(/\\implies\b|\\rightarrow\b/g, '⇒')
      .replace(/\\(?:left|right|limits|displaystyle|quad|qquad)(?![a-z])|\\[,;!()[\] ]|\$/g, '')
      .replace(/\\(?:mathrm|text)\{d\}/g, 'd')
      .replace(/\\prime\b|[′’]/g, "'").replace(/\s+/g, '')
      .replace(/([_^])\{([01c])\}/g, '$1$2')
      .replace(/∫\^([1c])_0/g, '∫_0^$1')
      .replace(/\[0,([1c])\]/g, '@b$1').replace(/\(0,1\)/g, '@o')
      .replace(/(?:从)?0(?:到|至)([1c])/g, '@r$1')
      .replace(/[,、。:;]|\.(?!\d)/g, '').replace(/\?$/, '')

      // A bound, integrand and (when present) differential must agree.
      .replace(/(?:∫|int)(?:_?0\^([1c])|@b([1c]))f(?:\(([xtu])\)(?:d\3)?|d[xtu])?/g, '@i$1$2')
      .replace(/(?:它|其|函数f|f(?:\(x\))?)?在?@(?:b|r)([1c])上?(?:f(?:\(x\))?)?的?定?积分/g, '@i$1')
      .replace(/(?:the)?integralofffrom0to([1c])/g, '@i$1')
      .replace(/@i([1c])(?:也)?(?:=|是|为|等于|is(?:also)?)(?:0|零|zero)/g, '@z$1')

      // @d retains the C¹ hypothesis. @f denotes continuity alone.
      .replace(/f∈c(\^?1)?(?:@b1|\(@b1\))/g, (_, d) => d ? '@d' : '@f')
      .replace(/f'∈c(?:@b1|\(@b1\))/g, '@d')
      .replace(/f(?:\(x\))?是(?:闭?区间)?@b1上的?连续函数/g, '@f')
      .replace(/f(?:\(x\))?在(?:闭?区间)?@(?:b|r)1上(?:是)?(的?(?:一阶)?导(?:函)?数(?:是)?连续|具?有连续的?导(?:函)?数|(?:一阶)?连续可[微导]|连续)的?/g,
        (_, kind) => kind === '连续' ? '@f' : '@d')
      .replace(/f(?:'|的?导(?:函)?数)(?:\(x\))?在(?:闭?区间)?@(?:b|r)1上(?:是)?连续的?/g, '@d')
      .replace(/(?:f(?:is|be)?continuouslydifferentiable|fhasacontinuousderivative|f'(?:is|be)?continuous)on@b1/g, '@d')
      .replace(/f(?:is|be)?continuouson@b1/g, '@f')
      .replace(/f(?:の導関数|')は@b1上で連続/g, '@d')
      .replace(/f(?:は|が|を)@b1上で連続(微分可能)?/g, (_, d) => d ? '@d' : '@f')

      // @a requires an interior point, never a closed or half-open interval.
      .replace(/c(?:∈|in)@o|0<c<1|c在(?:开区间)?@o[内中]?/g, '@a')
      .replace(/c(?:满足|使得?)@a/g, '@a')
      .replace(/(?:介于|在|位于)?(?:@r1|0[和与]1)之间的?(?:实?数|点)?c?|(?:开区间)?@o[内中]的?(?:实?数|点)c/g, '@a')
      .replace(/c(?:strictly)?between0and1/g, '@a')

    const claim = /^(?:请?证明|求证)?(?:如果|若|设|已知|假设)?(?:函数)?(@[df])(?:且|并且|并|若|有)?@z1(?:则|那么|⇒)?(?:请|试)?(?:证明|求证|证)?(?:至少)?(?:存在|∃)(?:一个|某个|一)?(?:实?数|点)?@a(?:使得?|满足|有)?@zc$/.exec(s)
      || /^(?:prove(?:that)?)?(?:let|if|suppose(?:that)?|assume(?:that)?)?(@[df])(?:and|with|satisfying|satisfies|suchthat)?@z1(?:then|⇒)?(?:(?:prove|show)(?:that)?)?(?:there(?:exists|is)|exists|∃)(?:a|some)?@a(?:suchthat|forwhich|with)?@zc$/.exec(s)
      || /^(?:関数)?(@[df])(?:であり|で|かつ|とし|とする)?@z1(?:とする|ならば|とき|のとき)?(?:このとき)?(?:@zcを満たす@aが存在する|ある@aが存在して@zc(?:が成り立つ)?)(?:ことを(?:示せ|証明せよ|示してください))?$/.exec(s)
    return claim && claim[1]
  }

  function integralGraph(space) {
    const nodes = []
    function step(id, type, from, title, text, latex) {
      nodes.push({ id, type, from, title: title.split('|'), text: text.split('|'), latex })
    }
    step('given', 'hypothesis', [],
      '连续性与总积分|Continuity and total integral|連続性と全区間の積分',
      '函数 $f$ 在闭区间上连续，且总积分为零。|The function $f$ is continuous on the closed interval and has zero integral.|関数 $f$ は閉区間上で連続であり、全区間での積分はゼロである。',
      'f\\in ' + space + '([0,1]),\\quad\\int_0^1 f(x)\\,dx=0')
    step('endpoints', 'hypothesis', [],
      '端点值同号|Same sign at both ends|両端で同符号',
      '补充条件保证两端的函数值都为正或都为负。|The added condition makes both endpoint values positive or both negative.|追加条件により両端での関数値はともに正か、ともに負である。',
      'f(0)f(1)>0')
    step('primitive', 'construction', ['given'],
      '构造连续的积分函数|A continuous integral function|連続な積分関数',
      '由 $f$ 连续，变上限积分 $F$ 连续。总积分为零，所以也可以从右端计算 $F$。|Since $f$ is continuous, so is its integral $F$ with variable upper limit. The zero total integral lets us compute $F$ from the right as well.|$f$ の連続性から上端を変数とする積分 $F$ も連続である。全区間での積分がゼロなので右端からも計算できる。',
      'F(t)=\\int_0^t f(x)\\,dx=-\\int_t^1 f(x)\\,dx')
    step('intervals', 'construction', ['given', 'endpoints'],
      '在两端附近保号|Preserve the sign near each end|両端の近くで符号を保つ',
      '由连续性，可在两端附近分别选取 $a,b$，使 $f$ 在 $[0,a]$ 和 $[b,1]$ 上都保持端点处的严格符号。|By continuity, choose $a,b$ near the two ends so that $f$ keeps the same strict sign on both $[0,a]$ and $[b,1]$.|連続性により、両端の近くに $a,b$ を選び、$[0,a]$ と $[b,1]$ で $f$ が同じ符号を保ちゼロにならないようにできる。',
      '0<a<b<1')
    step('signs', 'deduction', ['primitive', 'intervals'],
      '积分函数在两点异号|Opposite signs of the integrals|積分関数の値は異符号',
      '从左端算 $F(a)$，从右端算 $F(b)$ 时多一个负号。若两端都为正，则 $F(a)>0>F(b)$。若都为负，则 $F(a)<0<F(b)$。|Compute $F(a)$ from the left. Computing $F(b)$ from the right introduces a minus sign. Positive endpoint values give $F(a)>0>F(b)$, and negative ones give $F(a)<0<F(b)$.|$F(a)$ は左端から計算し、$F(b)$ は右端から計算して負号を付ける。両端で正なら $F(a)>0>F(b)$、負なら $F(a)<0<F(b)$ となる。',
      'F(a)F(b)<0')
    step('zero', 'conclusion', ['primitive', 'signs'],
      '介值定理给出内点零点|An interior zero by the IVT|中間値の定理による零点',
      '函数 $F$ 在 $[a,b]$ 上连续且两端异号。由介值定理，存在 $c\\in(a,b)\\subset(0,1)$ 使 $F(c)=0$。|The function $F$ is continuous on $[a,b]$ and has opposite signs at its ends. By the intermediate value theorem, some $c\\in(a,b)\\subset(0,1)$ satisfies $F(c)=0$.|$F$ は $[a,b]$ 上で連続で、両端で異符号である。中間値の定理により $F(c)=0$ となる $c\\in(a,b)\\subset(0,1)$ が存在する。',
      '\\int_0^c f(x)\\,dx=0')
    return nodes
  }

  window.proveIntegral = function (problem) {
    const kind = regularity(problem)
    if (!kind) return null
    const space = kind === '@d' ? 'C^1' : 'C'
    const hypothesis = '$f\\in ' + space + '([0,1])$'
    const total = '$\\int_0^1 f(x)\\,dx=0$'
    const target = '$\\int_0^c f(x)\\,dx=0$'
    return {
      counterexample: 'f(x)=2x-1,\\qquad F(c)=\\int_0^c f(x)\\,dx=c(c-1)',
      explanation: [
        "取 $f(x)=2x-1$，其导数 $f'(x)=2$ 连续。积分得 $F(c)=c^2-c=c(c-1)$，所以 $F(1)=0$，满足题设。\n\n当 $0<c<1$ 时，$c>0$ 且 $c-1<0$，故 $F(c)<0$。只有两个端点使积分为零。",
        "Take $f(x)=2x-1$. Its derivative $f'(x)=2$ is continuous. Integration gives $F(c)=c^2-c=c(c-1)$, so $F(1)=0$ as required.\n\nFor $0<c<1$, we have $c>0$ and $c-1<0$, hence $F(c)<0$. The integral vanishes only at the endpoints.",
        "$f(x)=2x-1$ とおくと、導関数 $f'(x)=2$ は連続である。積分すると $F(c)=c^2-c=c(c-1)$ となり、$F(1)=0$ なので仮定を満たす。\n\n$0<c<1$ では $c>0$ かつ $c-1<0$ より $F(c)<0$ となる。積分がゼロになるのは両端点だけである。"
      ],
      correction: {
        title: ['变上限积分的内点零点', 'An interior zero of the integral function', '積分関数の区間内部の零点'],
        subject: ['实分析', 'Real analysis', '実解析'],
        nodes: integralGraph(space),
        statement: [
          '设 ' + hypothesis + '，且 ' + total + '，$f(0)f(1)>0$。\n\n证明存在 $c\\in(0,1)$ 使 ' + target + '。',
          'Let ' + hypothesis + ' satisfy ' + total + ' and $f(0)f(1)>0$.\n\nProve that some $c\\in(0,1)$ satisfies ' + target + '.',
          hypothesis + ' が ' + total + ' および $f(0)f(1)>0$ を満たすとする。\n\n' + target + ' となる $c\\in(0,1)$ が存在することを示せ。'
        ],
        change: [
          '只增加充分条件 $f(0)f(1)>0$，即两端的函数值都严格为正或都严格为负。\n\n反例中 $f(0)=-1$，$f(1)=1$，不满足此条件。',
          'Add the sufficient condition $f(0)f(1)>0$. Both endpoint values must be strictly positive or both strictly negative.\n\nIn the counterexample, $f(0)=-1$ and $f(1)=1$, so this condition fails.',
          '十分条件 $f(0)f(1)>0$ を加える。両端での値がともに正、またはともに負という条件である。\n\n反例では $f(0)=-1$、$f(1)=1$ なので、この条件を満たさない。'
        ],
        proof: [
          '令 $F(t)=\\int_0^t f(x)\\,dx$。由 $f$ 连续可知 $F$ 连续。由总积分为零，$F(t)=-\\int_t^1 f(x)\\,dx$。\n\n由连续性，可取 $0<a<b<1$，使 $f$ 在 $[0,a]$ 和 $[b,1]$ 上都保持端点处的严格符号。若两端都为正，则 $F(a)>0>F(b)$。若两端都为负，则 $F(a)<0<F(b)$。\n\n由介值定理，存在 $c\\in(a,b)\\subset(0,1)$ 使 $F(c)=0$，即 ' + target + '。',
          'Set $F(t)=\\int_0^t f(x)\\,dx$. Since $f$ is continuous, so is $F$. The zero total integral gives $F(t)=-\\int_t^1 f(x)\\,dx$.\n\nBy continuity, choose $0<a<b<1$ so that $f$ keeps the strict sign of its endpoint values on both $[0,a]$ and $[b,1]$. If both values are positive, $F(a)>0>F(b)$. If both are negative, $F(a)<0<F(b)$.\n\nThe intermediate value theorem gives $c\\in(a,b)\\subset(0,1)$ with $F(c)=0$, so ' + target + '.',
          '$F(t)=\\int_0^t f(x)\\,dx$ とおく。$f$ が連続なので $F$ も連続である。全区間での積分がゼロだから $F(t)=-\\int_t^1 f(x)\\,dx$ である。\n\n連続性により、$[0,a]$ と $[b,1]$ で $f$ が両端での符号を保ち、ゼロにならないように $0<a<b<1$ を取れる。両端の値がともに正なら $F(a)>0>F(b)$、ともに負なら $F(a)<0<F(b)$ となる。\n\n中間値の定理により $F(c)=0$ となる $c\\in(a,b)\\subset(0,1)$ が存在する。したがって ' + target + ' である。'
        ]
      }
    }
  }
})()

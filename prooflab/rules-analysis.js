// Finite, whole-statement grammar for elementary real analysis.
// Reject extra hypotheses, reversed implications, and unrecognized notation.
(function () {
  'use strict'
  function normalize(problem) {
    if (typeof problem !== 'string' || problem.length > 600) return ''
    const s = problem.replaceAll('ₙ','_n').normalize('NFKC').trim().toLowerCase()
      .replace(/\\(?:left|right|bigl|bigr)\b/g, '')
      .replace(/\\(?:rightarrow|longrightarrow|to)\b/g, '→')
      .replace(/\\(?:implies|longrightarrow)\b/gi, '⇒')
      .replace(/\\(?:cdot|times)\b/g, '·')
      .replace(/\\(?:in)\b/g, '∈')
      .replace(/\\mathbb\s*(?:\{r\}|r\b)/g, 'ℝ')
      .replace(/\\[()[\]{}]|\\[,;! ]|\$/g, '')
      .replace(/\s+/g, '')
      .replace(/_\{([n0])\}/g, '_$1')
      .replace(/[。.?!！？]+$/, '')
      .replace(/^(?:请|试)?(?:证明|求证|证)(?:以下命题)?[:：]?|^(?:please)?(?:prove|show|demonstrate)(?:that)?[:：]?/, '')
      .replace(/(?:である)?(?:ことを(?:示せ|証明せよ|示してください)|を(?:示せ|証明せよ|証明してください))$/, '')
      .replace(/\[a,b\]/g, '@ab@')
      .replace(/[,、:。]/g, '')
    return s
  }

  // Restrict named sequences to a single symbol throughout the statement.
  function sequenceRule(s) {
    const names = new Set()
    const q = s.replace(/\(([axu])_n\)|\{([axu])_n\}|([axu])_n/g, (_, x, y, z) => {
      names.add(x || y || z)
      return '列記号'
    })
    if (names.size > 1) return null
    const name = [...names][0] || 'x'
    if (/^(?:任意|任何|每个|一切|所有)?(?:收敛(?:的)?(?:实数列|数列)|(?:实数列|数列)收敛)(?:列記号)?(?:都|总)?(?:是|为|必定|一定|必|必然|⇒|则)?(?:是)?有界(?:的)?(?:实数列|数列)?$/.test(q)
      || /^(?:设|若|如果|已知)?(?:(?:实数列|数列)(?:列記号)?|列記号)(?:收敛(?:于[lα])?|→[lα0])(?:则|那么|⇒)?(?:证明)?(?:该数列|此数列|这个数列|它|其|(?:数列)?列記号)?(?:一定|必)?(?:是)?有界(?:的|数列)?$/.test(q)
      || /^(?:every|any|a|all)?convergent(?:real)?sequences?(?:ofrealnumbers)?(?:is|are)(?:always)?bounded$/.test(q)
      || /^(?:すべての|任意の)?収束(?:する)?(?:実)?数列(?:列記号)?は(?:必ず)?有界(?:である|だ)?$/.test(q))
      return boundedSequence(false, name)
    if (/^(?:任意|任何|每个|一切|所有)?(?:柯西|cauchy|基本)(?:实数列|数列|列)(?:列記号)?(?:都)?(?:一定|必定|必然|必)?(?:是|为)?有界(?:的)?(?:数列)?$/.test(q)
      || /^(?:every|any|a|all)?cauchy(?:real)?sequences?(?:is|are)bounded$/.test(q)
      || /^(?:すべての|任意の)?コーシー(?:数列|列)は(?:必ず)?有界(?:である)?$/.test(q))
      return boundedSequence(true, name)
    if (/^(?:(?:任意|每个|任何)?(?:收敛(?:的)?)?(?:实数列|数列)(?:列記号)?(?:的)?)极限(?:若存在则|如果存在则|的|是|必|具有)?唯一(?:的|性)?$/.test(q)
      || /^(?:若|设)?(?:数列)?列記号收敛(?:则)?(?:其|该数列的|列記号的)?极限(?:是)?唯一(?:的)?$/.test(q)
      || /^(?:the)?limitof(?:a|any|every)(?:convergent)?(?:real)?sequenceisunique$/.test(q)
      || /^(?:(?:a|any|every)convergentsequencehas(?:aunique|onlyone)limit|uniquenessof(?:the)?(?:sequence|sequential)limits?)$/.test(q)
      || /^(?:収束(?:する)?)?数列(?:列記号)?の極限(?:値)?(?:は一意(?:に定まる|である)?|の一意性)$/.test(q))
      return uniqueLimit(name)
    return null
  }

  function compactImageRule(s) {
    const zh = /^(?:连续(?:实值)?函数(?:f)?在(非空)?(紧集|紧致集|紧致空间|紧致度量空间|闭区间(?:@ab@)?|@ab@)上|(非空)?(紧集|紧致集|紧致空间|紧致度量空间|闭区间(?:@ab@)?|@ab@)上(?:的)?连续(?:实值)?函数(?:f)?|(?:设|若|已知)(?:函数)?f在(非空)?(紧集|紧致集|紧致空间|紧致度量空间|闭区间(?:@ab@)?|@ab@)上连续(?:则|证明)?(?:f)?)(?:必然|一定|必|总|都)?(?:是)?(有界(?:的)?|(?:有界(?:且|并|且能|且可以))?(?:能|可以)?(?:达到|取得|取到|有)(?:最大值(?:和|与|及)?最小值|最值|最大值|最小值))$/.exec(s)
    if (zh) {
      const interval = (zh[2] || zh[4] || zh[6]).includes('区') || s.includes('@ab@')
      const extrema = !/^有界的?$/.test(zh[7])
      if (extrema && !(interval || zh[1] || zh[3] || zh[5])) return null
      return compactImage(interval, extrema)
    }
    const en = /^(?:every|any|a)?continuous(?:real-valued|realvalued)?function(?:f)?on(?:a|an)?(nonempty|non-empty)?(compactset|compactspace|compactmetricspace|closedinterval(?:@ab@)?|@ab@)(isbounded|(?:isboundedand)?attains(?:its|a)?(?:maximumandminimum|minimumandmaximum|maximumandaminimum|extrema|maximum|minimum))$/.exec(s)
    if (en) {
      const interval = !en[2].startsWith('compact'), extrema = en[3] !== 'isbounded'
      if (extrema && !(interval || en[1])) return null
      return compactImage(interval, extrema)
    }
    const ja = /^(空でない|非空の)?(コンパクト集合|コンパクト空間|閉区間(?:@ab@)?|@ab@)上の連続(?:実数値)?関数は(有界(?:である)?|(?:最大値と最小値|最大値および最小値|最大値|最小値)を(?:とる|取る|持つ))$/.exec(s)
    if (ja) {
      const interval = !ja[2].startsWith('コンパクト'), extrema = !ja[3].startsWith('有界')
      if (extrema && !(interval || ja[1])) return null
      return compactImage(interval, extrema)
    }
    if (/^(?:最值定理|最大值最小值定理|(?:the)?extremevaluetheorem|最大値[・と]?最小値の定理)$/.test(s))
      return compactImage(true, true)
    return null
  }

  window.proveAnalysis = function (problem) {
    const s = normalize(problem)
    if (!s) return null
    const known = sequenceRule(s) || compactImageRule(s)
    if (known) return known
    if (/^(?:任意|任何|每个|一切|所有)?紧致?度量空间(?:都)?(?:必|一定)?(?:是|为)?完备(?:的)?(?:度量空间)?$/.test(s)
      || /^(?:every|any|a|all)?compactmetricspaces?(?:is|are)complete$/.test(s)
      || /^(?:任意の|すべての)?コンパクト(?:な)?距離空間は完備(?:である)?$/.test(s))
      return completeness()
    if (/^(?:(?:任意|每个|任何)?(?:可导|可微)(?:的)?(?:函数)?(?:都)?(?:必然|必定|一定|必|则|蕴含|推出|意味着|⇒|→)?(?:是)?连续(?:的)?(?:函数)?|(?:若|设|如果)?(?:函数)?f(?:在(?:点)?x_?0处?(?:可微|可导)(?:则|那么|⇒)?(?:证明)?(?:f|它|该函数)?(?:在(?:点)?x_?0处?|在该点|在该点处|在此处)|(?:可微|可导)(?:则|那么|⇒)?(?:证明)?(?:f|它|该函数)?)(?:必|一定)?连续)$/.test(s)
      || /^(?:differentiability(?:implies|⇒)continuity|(?:every|a|any|all)?differentiablefunctions?(?:are|is)continuous|iffisdifferentiableatx_?0thenfiscontinuousatx_?0)$/.test(s)
      || /^(?:微分可能(?:な関数は|ならば|なら)|微分可能性は)連続(?:である|性を意味する)?$/.test(s))
      return differentiability()
    if (/^(?:介值定理|中间值定理|连续函数的介值定理|(?:the)?intermediatevaluetheorem|中間値の定理)$/.test(s))
      return intermediate(false)
    if (/^(?:零点定理|闭区间上连续函数的零点定理|连续函数的零点定理|(?:the)?bolzano['’]?s?theorem|ボルツァーノの定理)$/.test(s)
      || /^(?:设|若|已知)?(?:函数)?f在(?:闭区间)?@ab@上连续(?:且|并且)?f\(a\)[·*]?f\(b\)<0(?:则)?(?:证明)?(?:函数)?f在(?:\(ab\)|@ab@|开区间\(ab\))内?(?:至少)?有(?:一个)?零点$/.test(s))
      return intermediate(true)
    return null
  }

  function node(id, type, from, title, latex, text, detail) {
    return {id, type, from, title, latex, text, detail}
  }

  function graph(title, nodes, name = 'x') {
    if (name !== 'x') {
      const rename = s => s.replaceAll('x_', name + '_')
      for (const n of nodes) {
        n.text = n.text.map(rename)
        n.detail = n.detail.map(rename)
        n.latex = rename(n.latex)
      }
    }
    return {title, subject: ['实分析', 'Real Analysis', '実解析'], nodes}
  }

  function boundedSequence(cauchy, name) {
    // Both arguments reduce to a bounded tail around one fixed center.
    return graph(cauchy
      ? ['柯西数列有界', 'Cauchy sequences are bounded', 'コーシー列の有界性']
      : ['收敛数列有界', 'Convergent sequences are bounded', '収束数列の有界性'], [
      cauchy
        ? node('a', 'hypothesis', [], ['柯西条件', 'Cauchy condition', 'コーシー条件'], 'd(x_m,x_n)\\to0',
          ['设 $(x_n)$ 为柯西数列。', 'Let $(x_n)$ be a Cauchy sequence.', '$(x_n)$ をコーシー列とする。'],
          ['当 $m,n$ 都充分大时，两项距离任意小。实数列取 $d(x,y)=|x-y|$。', 'The distance becomes arbitrarily small when both indices are large. For real numbers take $d(x,y)=|x-y|$.', '$m,n$ が共に十分大きいとき二項の距離は任意に小さくなる。実数列では $d(x,y)=|x-y|$ とする。'])
        : node('a', 'hypothesis', [], ['数列收敛', 'Convergence', '数列の収束'], 'x_n\\to L',
          ['记所给数列为 $(x_n)$，极限为 $L$。', 'Write $(x_n)$ for the given sequence and $L$ for its limit.', '与えられた数列を $(x_n)$、極限を $L$ と書く。'],
          ['用 $d$ 表示距离。对实数列，$d(x,y)=|x-y|$。', 'Write $d$ for distance. For a real sequence, $d(x,y)=|x-y|$.', '距離を $d$ と書く。実数列では $d(x,y)=|x-y|$ である。']),
      node('b', 'deduction', ['a'], ['控制数列尾部', 'Bound the tail', '後半の項を評価'], 'n\\ge N\\Rightarrow d(x_n,p)<1',
        ['取误差 $1$，选定指标 $N$ 和中心 $p$，使尾部落在单位球中。', 'With tolerance $1$, choose $N$ and a center $p$ so the tail lies in the unit ball.', '誤差を $1$ とし、ある番号 $N$ 以降の項が中心 $p$ の単位球に入るようにする。'],
        cauchy
          ? ['取 $N$ 使 $m,n\\ge N$ 时 $d(x_n,x_m)<1$。固定 $m=N$，令 $p=x_N$。', 'Take $N$ with $d(x_n,x_m)<1$ for $m,n\\ge N$. Fix $m=N$ and put $p=x_N$.', '$m,n\\ge N$ なら $d(x_n,x_m)<1$ となる $N$ を取り、$m=N$ と固定して $p=x_N$ と置く。']
          : ['令 $p=L$。对 $\\varepsilon=1$ 使用收敛定义，即得所需的 $N$。', 'Set $p=L$. Apply the definition of convergence with $\\varepsilon=1$ to obtain $N$.', '$p=L$ とする。収束の定義で $\\varepsilon=1$ とすれば $N$ が得られる。']),
      node('c', 'construction', ['b'], ['有限个例外', 'Finite initial segment', '有限個の初項'], 'F=\\{d(x_j,p):1\\le j<N\\}',
        ['将前 $N-1$ 项到中心的距离收集成有限集 $F$。', 'Collect the distances of the first $N-1$ terms from the center in a finite set $F$.', '最初の $N-1$ 項から中心までの距離を有限集合 $F$ に集める。'],
        ['从 $1$ 开始编号。若 $N=1$，集合 $F$ 为空，后面仍可使用同一构造。', 'Start indices at $1$. For $N=1$ the set $F$ is empty and the same construction works.', '番号は $1$ から始める。$N=1$ なら $F$ は空だが、同じ構成を使える。']),
      node('d', 'construction', ['c'], ['统一距离上界', 'Common bound', '共通の上界'], 'R=\\max(F\\cup\\{1\\})',
        ['把尾部的界也加入集合，再取最大值。', 'Include the bound for the tail before taking a maximum.', '後半の項の上界も加えて最大値を取る。'],
        ['非空有限实数集有有限最大值。因此 $R\\ge1$，并控制所有前项。', 'A finite nonempty set of real numbers has a finite maximum. Thus $R\\ge1$ and all initial distances are bounded by $R$.', '空でない有限な実数集合には最大値がある。従って $R\\ge1$ であり、初項からの距離もすべて $R$ 以下となる。']),
      node('g', 'conclusion', ['b','d'], ['整个数列有界', 'Bounded sequence', '数列全体の有界性'], 'd(x_n,p)\\le R\\quad(n\\ge1)',
        ['前项与尾部均在同一个闭球内，故数列有界。', 'Both parts lie in one closed ball, so the sequence is bounded.', 'すべての項が一つの閉球に入るので数列は有界である。'],
        ['对实数列，三角不等式进一步给出 $|x_n|\\le R+|p|$，右端与 $n$ 无关。', 'For real sequences the triangle inequality gives $|x_n|\\le R+|p|$, independently of $n$.', '実数列なら三角不等式で $|x_n|\\le R+|p|$ となり、右辺は $n$ に依存しない。'])
    ], name)
  }

  function uniqueLimit(name) {
    return graph(['数列极限的唯一性', 'Uniqueness of sequence limits', '数列の極限の一意性'], [
      node('a','hypothesis',[],['两个候选极限','Candidate limits','二つの極限の候補'],'x_n\\to p,\\quad x_n\\to q',
        ['假设同一数列 $(x_n)$ 同时收敛于 $p$ 和 $q$。','Suppose the same sequence $(x_n)$ converges both to $p$ and to $q$.','同じ数列 $(x_n)$ が $p$ と $q$ の両方に収束すると仮定する。'],
        ['只需证明两个候选极限相等。实数的距离为 $d(x,y)=|x-y|$。','It suffices to show equality of the candidates. For real numbers use $d(x,y)=|x-y|$.','二つの候補が等しいことを示せばよい。実数では $d(x,y)=|x-y|$ とする。']),
      node('b','deduction',['a'],['靠近第一个极限','Approach p','最初の極限に近づく'],'d(x_n,p)<\\varepsilon/2',
        ['任取 $\\varepsilon>0$。存在 $N_p$ 使此估计对 $n\\ge N_p$ 成立。','Fix any $\\varepsilon>0$. This bound holds for $n\\ge N_p$ for some $N_p$.','任意の $\\varepsilon>0$ に対し、ある $N_p$ 以降でこの評価が成り立つ。'],
        ['对 $x_n\\to p$ 使用误差 $\\varepsilon/2$。','Apply $x_n\\to p$ with tolerance $\\varepsilon/2$.','$x_n\\to p$ に誤差 $\\varepsilon/2$ を用いる。']),
      node('c','deduction',['a'],['靠近第二个极限','Approach q','次の極限に近づく'],'d(x_n,q)<\\varepsilon/2',
        ['对同一 $\\varepsilon>0$，可取 $N_q$ 使此估计对 $n\\ge N_q$ 成立。','For the same $\\varepsilon>0$ choose $N_q$ so this holds for $n\\ge N_q$.','同じ $\\varepsilon>0$ について、ある $N_q$ 以降でこの評価が成り立つ。'],
        ['对 $x_n\\to q$ 使用相同误差。两个起始指标可以不同。','Use the same tolerance for $x_n\\to q$. The two thresholds may differ.','$x_n\\to q$ に同じ誤差を用いる。二つの番号は異なってもよい。']),
      node('d','deduction',['b','c'],['共用一个数列项','Use the same term','同じ項で比較'],'d(p,q)<\\varepsilon',
        ['取 $n=\\max(N_p,N_q)$，将两项距离估计代入三角不等式。','Take $n=\\max(N_p,N_q)$ and use both estimates in the triangle inequality.','$n=\\max(N_p,N_q)$ と取り、両方の評価を三角不等式に代入する。'],
        ['$d(p,q)\\le d(p,x_n)+d(x_n,q)<\\varepsilon/2+\\varepsilon/2$。','$d(p,q)\\le d(p,x_n)+d(x_n,q)<\\varepsilon/2+\\varepsilon/2$.','$d(p,q)\\le d(p,x_n)+d(x_n,q)<\\varepsilon/2+\\varepsilon/2$ となる。']),
      node('g','conclusion',['d'],['极限唯一','Unique limit','極限は一意'],'p=q',
        ['非负距离小于每个正数，只能等于零。','A nonnegative distance smaller than every positive number must vanish.','すべての正数より小さい非負の距離は零である。'],
        ['若 $d(p,q)>0$，取 $\\varepsilon=d(p,q)$ 就产生矛盾。由距离的正定性得 $p=q$。','If $d(p,q)>0$, choose $\\varepsilon=d(p,q)$ for a contradiction. Distance zero implies equality.','$d(p,q)>0$ なら $\\varepsilon=d(p,q)$ と取ると矛盾する。距離が零なので二点は等しい。'])
    ], name)
  }

  function completeness() {
    return graph(['紧致度量空间的完备性','Completeness of compact metric spaces','コンパクト距離空間の完備性'], [
      node('a','hypothesis',[],['紧致度量空间','Compact metric space','コンパクト距離空間'],'(X,d)',
        ['设 $(X,d)$ 为紧致度量空间。','Let $(X,d)$ be a compact metric space.','$(X,d)$ をコンパクト距離空間とする。'],
        ['任意开覆盖都有有限子覆盖。','Every open cover admits a finite subcover.','任意の開被覆は有限部分被覆を持つ。']),
      node('b','construction',['a'],['任取柯西列','A Cauchy sequence','任意のコーシー列'],'(x_n)\\subset X',
        ['为检验完备性，任取 $X$ 中的柯西列。','To test completeness, consider any Cauchy sequence in $X$.','完備性を示すため、$X$ 内の任意のコーシー列を考える。'],
        ['若不存在这样的列，完备性自然成立。否则只需证明它在 $X$ 中收敛。','If none exists the claim is vacuous. Otherwise it suffices to prove convergence in $X$.','そのような列がなければ主張は自明である。あれば $X$ 内で収束することを示せばよい。']),
      node('c','lemma',['a','b'],['存在聚点','A cluster point','集積点の存在'],'p\\in X',
        ['存在 $p$，其每个开邻域都包含无穷多个指标对应的项。','Some $p$ has infinitely many indices with terms in each neighborhood.','ある $p$ のどの近傍にも、無限個の添字に対応する項が入る。'],
        ['否则每个点都有只含有限多个指标的邻域。取有限子覆盖后，所有指标构成有限集，与数列有无穷多个指标矛盾。','Otherwise each point has a neighborhood containing terms at only finitely many indices. A finite subcover would account for only finitely many indices, a contradiction.','そうでなければ各点に有限個の添字の項しか入らない近傍がある。有限部分被覆を取ると全添字が有限個になり矛盾する。']),
      node('d','deduction',['b'],['尾部相互靠近','Cauchy bound','後半の項の距離'],'d(x_n,x_m)<\\varepsilon/2',
        ['任取 $\\varepsilon>0$，可取 $N$ 使估计对所有 $n,m\\ge N$ 成立。','For any $\\varepsilon>0$, choose $N$ so this holds for all $n,m\\ge N$.','任意の $\\varepsilon>0$ に対し、すべての $n,m\\ge N$ で評価が成り立つよう $N$ を取る。'],
        ['这是柯西条件对误差 $\\varepsilon/2$ 的直接应用。','Apply the Cauchy condition with tolerance $\\varepsilon/2$.','誤差 $\\varepsilon/2$ にコーシー条件を適用する。']),
      node('e','deduction',['c','d'],['整个序列收敛','Convergence in X','列全体の収束'],'d(x_n,p)<\\varepsilon',
        ['选 $m\\ge N$ 使 $d(x_m,p)<\\varepsilon/2$。于是对所有 $n\\ge N$ 均有此估计。','Choose $m\\ge N$ with $d(x_m,p)<\\varepsilon/2$. The bound then holds for every $n\\ge N$.','$d(x_m,p)<\\varepsilon/2$ となる $m\\ge N$ を取れば、すべての $n\\ge N$ でこの評価が成り立つ。'],
        ['这样的 $m$ 存在，因为邻域对应的指标无穷多。使用 $d(x_n,p)\\le d(x_n,x_m)+d(x_m,p)$。','There are infinitely many eligible indices, so such an $m$ exists. Use $d(x_n,p)\\le d(x_n,x_m)+d(x_m,p)$.','該当する添字は無限にあるのでそのような $m$ が取れる。$d(x_n,p)\\le d(x_n,x_m)+d(x_m,p)$ を使う。']),
      node('g','conclusion',['e'],['空间完备','Completeness','完備性'],'x_n\\to p\\in X',
        ['每个柯西列都在 $X$ 内收敛，因此 $X$ 完备。','Every Cauchy sequence converges in $X$, so $X$ is complete.','どのコーシー列も $X$ 内で収束するので $X$ は完備である。'],
        ['极限属于原空间，因为聚点直接由 $X$ 的紧致性得到。','The limit belongs to the original space because compactness gave a cluster point in $X$.','コンパクト性から $X$ 内の集積点を得たので極限は元の空間に属する。'])
    ])
  }

  function compactImage(interval, extrema) {
    const title = extrema
      ? ['连续函数取得最值','Attainment of extrema','連続関数の最大値と最小値']
      : ['连续函数的有界性','Boundedness of a continuous function','連続関数の有界性']
    const nodes = [
      interval
        ? node('a','hypothesis',[],['闭区间','Closed interval','閉区間'],'K=[a,b],\\quad a\\le b',
          ['记所给闭区间为 $K$。','Denote the given closed interval by $K$.','与えられた閉区間を $K$ と置く。'],
          ['实数中的闭有界区间由海涅–博雷尔定理可知是紧集。','A closed bounded interval in the real line is compact by the Heine–Borel theorem.','実数の有界閉区間はハイネ・ボレルの定理よりコンパクトである。'])
        : node('a','hypothesis',[],['紧致定义域','Compact domain','コンパクトな定義域'],extrema ? 'K\\ne\\varnothing' : 'K',
          extrema ? ['设 $K$ 为非空紧集。','Let $K$ be nonempty and compact.','$K$ を空でないコンパクト集合とする。'] : ['设 $K$ 为紧集。','Let $K$ be compact.','$K$ をコンパクト集合とする。'],
          ['每个开覆盖都有有限子覆盖。','Every open cover has a finite subcover.','任意の開被覆に有限部分被覆がある。']),
      node('b','hypothesis',[],['连续实值函数','Continuous function','連続な実数値関数'],'f:K\\to\\mathbb R',
        ['设 $f$ 在 $K$ 上连续。','Let $f$ be continuous on $K$.','$f$ は $K$ 上で連続とする。'],
        ['对实直线的每个开集 $U$，原像 $f^{-1}(U)$ 在 $K$ 中开。','For every open set $U$ of real numbers, $f^{-1}(U)$ is open in $K$.','実数の任意の開集合 $U$ に対し、$f^{-1}(U)$ は $K$ で開である。']),
      node('c','lemma',['a','b'],['连续像紧致','Compact image','連続像のコンパクト性'],'S=f(K)',
        ['值域 $S$ 是实数中的紧集。','The image $S$ is a compact subset of the real line.','値域 $S$ は実数のコンパクト部分集合である。'],
        ['任取覆盖 $S$ 的开集族，其原像覆盖 $K$。在 $K$ 上取有限子覆盖，相应的有限个开集便覆盖 $S$。','Pull an open cover of $S$ back to an open cover of $K$. A finite subcover of $K$ gives a finite subcover of $S$ by the corresponding original sets.','$S$ の開被覆の逆像を取ると $K$ の開被覆となる。$K$ の有限部分被覆を選ぶと、対応する元の開集合が $S$ を有限個で覆う。']),
      node('d','deduction',['c'],['值域有界','Bounded image','値域の有界性'],'S\\subset(-N,N)',
        ['开区间 $(-n,n)$，$n=1,2,\\ldots$，覆盖 $S$。有限个就足够。','The intervals $(-n,n)$ for positive integers $n$ cover $S$. Finitely many suffice.','正整数 $n$ に対する開区間 $(-n,n)$ は $S$ を覆い、有限個で十分である。'],
        ['这些区间逐个嵌套，取有限子覆盖中最大的指标为 $N$ 即可。若 $S$ 为空，可取 $N=1$。','These intervals are nested, so take the largest index in the finite subcover. For the empty set take $N=1$.','区間は入れ子なので、有限部分被覆で最大の添字を $N$ とする。空集合なら $N=1$ でよい。'])
    ]
    if (extrema) {
      nodes.push(
        node('e','lemma',['a','c','d'],['上下确界属于值域','Both bounds attained','上限と下限は値域に属する'],'\\inf S,\\sup S\\in S',
          ['非空有界实数集 $S$ 有上下确界。由紧致性，$S$ 闭，故包含这两个点。','The nonempty bounded real set $S$ has a supremum and infimum. Compactness makes $S$ closed, so it contains both.','空でない有界な実数集合 $S$ には上限と下限がある。$S$ はコンパクトで閉なので両方を含む。'],
          ['按确界定义，取 $s_n\\in S$ 满足 $\\sup S-1/n<s_n\\le\\sup S$，则 $s_n\\to\\sup S$。实数中的紧集闭，下确界同理。','Choose $s_n\\in S$ with $\\sup S-1/n<s_n\\le\\sup S$. Then $s_n\\to\\sup S$, which belongs to $S$ since compact subsets of the real line are closed. Argue similarly for the infimum.','上限の定義から $\\sup S-1/n<s_n\\le\\sup S$ となる $s_n\\in S$ を取ると $s_n\\to\\sup S$。実数のコンパクト集合は閉なので上限を含む。下限も同様である。']),
        node('g','conclusion',['e'],['取得最大值和最小值','Maximum and minimum','最大値と最小値'],'f(u)\\le f(x)\\le f(v)',
          ['存在 $u,v\\in K$，使该不等式对每个 $x\\in K$ 成立。','There are $u,v\\in K$ for which this holds for every $x\\in K$.','すべての $x\\in K$ でこの不等式が成り立つ $u,v\\in K$ が存在する。'],
          ['由 $S=f(K)$，可选 $u,v$ 分别满足 $f(u)=\\inf S$ 和 $f(v)=\\sup S$。','Since $S=f(K)$, choose $u,v$ with $f(u)=\\inf S$ and $f(v)=\\sup S$.','$S=f(K)$ より $f(u)=\\inf S$、$f(v)=\\sup S$ となる $u,v$ が取れる。']))
    } else {
      nodes.push(node('g','conclusion',['d'],['函数有界','A uniform bound','関数の有界性'],'|f(x)|<N\\quad(x\\in K)',
        ['全部函数值均在同一个有界区间内，所以 $f$ 有界。','All values of $f$ lie in one bounded interval, so $f$ is bounded.','関数値がすべて一つの有界区間に入るので $f$ は有界である。'],
        ['$N$ 由整个值域的覆盖选出，与点 $x$ 无关。','$N$ was chosen from a cover of the entire image, independently of $x$.','$N$ は値域全体の被覆から選んだので $x$ に依存しない。']))
    }
    return graph(title, nodes)
  }

  function differentiability() {
    return graph(['可微蕴含连续','Differentiability implies continuity','微分可能ならば連続'], [
      node('a','hypothesis',[],['在一点可微','Differentiable at a point','一点での微分可能性'],'A=Df(x_0)',
        ['固定可微点 $x_0$，记微分为 $A$。','Fix a point $x_0$ of differentiability and write $A$ for the derivative.','微分可能な点 $x_0$ を固定し、微分を $A$ と書く。'],
        ['对一元实函数，$Ah=f^{\\prime}(x_0)h$。以下用范数表示大小，对实数取绝对值。','For a real function of one variable, $Ah=f^{\\prime}(x_0)h$. The norm below is absolute value for scalars.','一変数の実関数では $Ah=f^{\\prime}(x_0)h$ である。実数の場合ノルムは絶対値を表す。']),
      node('b','definition',['a'],['分解函数增量','Split the increment','増分の分解'],'\\Delta f=Ah+r(h)',
        ['记 $\\Delta f=f(x_0+h)-f(x_0)$。可微性给出线性主部和高阶余项。','Set $\\Delta f=f(x_0+h)-f(x_0)$. Differentiability gives a linear part and a higher-order remainder.','$\\Delta f=f(x_0+h)-f(x_0)$ と置く。微分可能性から線形部分と高次の剰余項に分けられる。'],
        ['定义 $r(h)=\\Delta f-Ah$，有 $\\|r(h)\\|/\\|h\\|\\to0$。一元情形直接来自差商的极限。','Put $r(h)=\\Delta f-Ah$. Then $\\|r(h)\\|/\\|h\\|\\to0$. For one variable this follows from the limit of the difference quotient.','$r(h)=\\Delta f-Ah$ とすると $\\|r(h)\\|/\\|h\\|\\to0$ である。一変数なら差商の極限から従う。']),
      node('c','deduction',['a'],['线性项趋零','Linear term vanishes','線形項の極限'],'\\|Ah\\|\\le\\|A\\|\\|h\\|',
        ['当 $h\\to0$ 时，线性项趋于零。','The linear term tends to zero as $h\\to0$.','$h\\to0$ のとき線形項は零に収束する。'],
        ['微分是有界线性映射，故 $\\|A\\|$ 为有限常数。','The derivative is a bounded linear map, so $\\|A\\|$ is finite.','微分は有界線形写像なので $\\|A\\|$ は有限である。']),
      node('d','deduction',['b'],['余项趋零','Remainder vanishes','剰余項の極限'],'\\|r(h)\\|\\le\\|h\\|',
        ['当 $h$ 充分小时，余项的大小不超过 $\\|h\\|$，故也趋零。','For sufficiently small $h$ the remainder is at most $\\|h\\|$ in norm, so it also tends to zero.','十分小さい $h$ で剰余項のノルムは $\\|h\\|$ 以下なので、これも零に収束する。'],
        ['对非零 $h$，取比值极限定义中的误差为 $1$。在 $h=0$ 时 $r(0)=0$。','For nonzero $h$ use tolerance $1$ in the limit of the ratio. At $h=0$, $r(0)=0$.','$h\\ne0$ では比の極限の定義で誤差を $1$ と取る。$h=0$ では $r(0)=0$ である。']),
      node('g','conclusion',['b','c','d'],['在该点连续','Continuity at the point','その点での連続性'],'f(x_0+h)\\to f(x_0)',
        ['函数增量趋于零，故 $f$ 在 $x_0$ 连续。','The increment tends to zero, so $f$ is continuous at $x_0$.','増分は零に収束するので $f$ は $x_0$ で連続である。'],
        ['由三角不等式，$\\|\\Delta f\\|\\le(\\|A\\|+1)\\|h\\|\\to0$。对每个可微点都可独立应用此论证。','The triangle inequality gives $\\|\\Delta f\\|\\le(\\|A\\|+1)\\|h\\|\\to0$. This applies at every point of differentiability.','三角不等式で $\\|\\Delta f\\|\\le(\\|A\\|+1)\\|h\\|\\to0$ となる。任意の微分可能な点に同じ議論が適用できる。'])
    ])
  }

  function intermediate(zero) {
    return graph(zero
      ? ['连续函数的零点定理','Bolzano’s zero theorem','ボルツァーノの定理']
      : ['介值定理','Intermediate value theorem','中間値の定理'], [
      node('a','hypothesis',[],['闭区间上连续','Continuous on [a,b]','閉区間上で連続'],'f:[a,b]\\to\\mathbb R',
        ['设 $f$ 在闭区间 $[a,b]$ 上连续。','Let $f$ be continuous on $[a,b]$.','$f$ は閉区間 $[a,b]$ 上で連続とする。'],
        ['区间内任意收敛到 $c$ 的点列，其函数值收敛到 $f(c)$。','For every sequence in the interval converging to $c$, its function values converge to $f(c)$.','区間内で $c$ に収束する任意の点列の関数値は $f(c)$ に収束する。']),
      zero
        ? node('b','hypothesis',[],['端点异号','Opposite signs','端点で異符号'],'f(a)f(b)<0',
          ['两端的函数值异号，取目标值 $y=0$。','Endpoint values have opposite signs. Take $y=0$.','両端の関数値は異符号である。目標値を $y=0$ と置く。'],
          ['目标严格位于两端函数值之间。','The target lies strictly between the endpoint values.','目標値は両端の関数値の間に厳密に入る。'])
        : node('b','construction',['a'],['固定中间值','Choose a target','中間の値を選ぶ'],'(f(a)-y)(f(b)-y)\\le0',
          ['任取端点函数值之间的数 $y$。','Choose any $y$ between the endpoint values.','両端の関数値の間の任意の $y$ を選ぶ。'],
          ['若 $y$ 等于某个端点值，取该端点即可。下文也允许等号。','If $y$ equals an endpoint value, that endpoint suffices. The argument below also allows equality.','端点の値に等しければその端点を取ればよい。以下の議論では等号も許す。']),
      node('c','construction',['a','b'],['调整符号','Orient the signs','符号をそろえる'],'h(a)\\le0\\le h(b)',
        ['令 $h=f-y$ 或 $h=y-f$，使两端符合所示次序。','Choose $h=f-y$ or $h=y-f$ so the endpoint signs have the indicated order.','端点の符号がこの順となるように $h=f-y$ または $h=y-f$ と置く。'],
        ['$h$ 连续，且 $h(c)=0$ 等价于 $f(c)=y$。','$h$ is continuous and $h(c)=0$ is equivalent to $f(c)=y$.','$h$ は連続であり、$h(c)=0$ と $f(c)=y$ は同値である。']),
      node('d','construction',['c'],['反复二分','Repeated bisection','区間の二分'],'h(a_n)\\le0\\le h(b_n)',
        ['从 $[a_0,b_0]=[a,b]$ 开始，每次保留符合符号条件的一半。','Starting from $[a_0,b_0]=[a,b]$, keep a half satisfying the sign condition at each step.','$[a_0,b_0]=[a,b]$ から始め、各段階で符号条件を満たす半分を残す。'],
        ['设中点为 $m$。若 $h(m)\\ge0$，取左半段，否则取右半段。于是区间逐次嵌套且 $b_n-a_n=2^{-n}(b-a)$。','For midpoint $m$ keep the left half if $h(m)\\ge0$, and the right half otherwise. The intervals are nested and $b_n-a_n=2^{-n}(b-a)$.','中点を $m$ とする。$h(m)\\ge0$ なら左半分、それ以外なら右半分を残す。区間は入れ子になり、$b_n-a_n=2^{-n}(b-a)$ である。']),
      node('e','lemma',['d'],['共同极限','Common limit','共通の極限'],'a_n\\to c,\\quad b_n\\to c',
        ['两端点数列收敛到同一个 $c\\in[a,b]$。','Both endpoint sequences converge to one $c\\in[a,b]$.','両端の列は同じ $c\\in[a,b]$ に収束する。'],
        ['左端点单调不减，右端点单调不增，且均有界。实数的单调收敛定理给出极限，两者之差趋于零。','The left endpoints increase weakly and the right endpoints decrease weakly. Both are bounded, hence converge by monotone convergence for real sequences. Their difference tends to zero.','左端は単調非減少、右端は単調非増加で、共に有界なので実数列の単調収束定理より収束する。差が零に収束するので極限は一致する。']),
      node('g','conclusion',['c','d','e'],zero ? ['存在内点零点','An interior zero','内点に零点がある'] : ['取到中间值','Target attained','中間値を取る'],zero ? 'f(c)=0,\\quad a<c<b' : 'f(c)=y,\\quad c\\in[a,b]',
        ['由连续性在两侧同时取极限，得到 $h(c)\\le0\\le h(c)$。','Continuity allows passage to both limits, giving $h(c)\\le0\\le h(c)$.','連続性により両方の極限を取ると $h(c)\\le0\\le h(c)$ となる。'],
        zero
          ? ['故 $f(c)=0$。由于端点值均非零，$c$ 必在开区间内。','Thus $f(c)=0$. Neither endpoint is a zero, so $c$ lies in the open interval.','従って $f(c)=0$。端点では零にならないので $c$ は開区間内にある。']
          : ['因此 $h(c)=0$，即 $f(c)=y$。所取的 $y$ 任意，所以每个中间值都可取到。','Hence $h(c)=0$, so $f(c)=y$. As $y$ was arbitrary, every intermediate value is attained.','従って $h(c)=0$、すなわち $f(c)=y$ である。$y$ は任意なので、すべての中間値を取る。'])
    ])
  }
})()

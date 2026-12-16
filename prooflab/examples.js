// Translations are ordered Chinese, English, Japanese. Solutions load separately.
window.ProofExamples = [
  {
    id: "compact",
    subject: ["实分析", "Real Analysis", "実解析"],
    title: ["紧致空间上的一致连续性", "Uniform continuity on compact spaces", "コンパクト空間上の一様連続性"],
    problem: [
      "设 $(X,d)$ 是紧致度量空间，$f:X\\to\\mathbb R$ 连续。证明 $f$ 一致连续。",
      "Let $(X,d)$ be a compact metric space and $f:X\\to\\mathbb R$ continuous. Prove that $f$ is uniformly continuous.",
      "$(X,d)$ をコンパクト距離空間、$f:X\\to\\mathbb R$ を連続関数とする。$f$ が一様連続であることを示せ。"
    ],
    hints: [
      ["固定误差 $\\varepsilon>0$。在连续和一致连续的定义中，哪些量可以依赖于点的位置？", "Fix $\\varepsilon>0$. In the two definitions of continuity, which choices may depend on the point?", "誤差 $\\varepsilon>0$ を固定する。連続性と一様連続性の定義で、点に依存してよい量は何か。"],
      ["回想紧致性的开覆盖定义。怎样把无穷多个局部条件缩减为有限多个？", "Recall compactness in terms of open covers. How can infinitely many local conditions be reduced to finitely many?", "コンパクト性の開被覆による定義を思い出そう。無限個の局所条件を有限個に絞れるだろうか。"],
      ["用连续性给每个中心选一个球。先把球缩小再取有限子覆盖，给第二个点留出余地。", "Use continuity to choose a ball at each center. Shrink the balls before taking a finite subcover to leave room for a second point.", "連続性から各点の周りに球を取る。もう一つの点が入る余地を残すため、球を縮めてから有限部分被覆を選ぼう。"],
      ["在 $B(z,2r_z)$ 内控制 $|f-f(z)|<\\varepsilon/2$。用小球 $B(z,r_z)$ 取有限子覆盖，令 $\\delta$ 为所选半径的最小值。试着对两个距离小于 $\\delta$ 的点使用三角不等式。", "Ensure $|f-f(z)|<\\varepsilon/2$ on $B(z,2r_z)$. Cover by finitely many $B(z,r_z)$ and take their minimum radius as $\\delta$. Apply the triangle inequality to points less than $\\delta$ apart.", "$B(z,2r_z)$ で $|f-f(z)|<\\varepsilon/2$ とする。小球 $B(z,r_z)$ から有限部分被覆を取り、半径の最小値を $\\delta$ とする。距離が $\\delta$ 未満の二点に三角不等式を使おう。"]
    ],
    nodes: [
      {
        id: "a", type: "hypothesis", from: [],
        title: ["紧致度量空间", "Compact metric space", "コンパクト距離空間"],
        text: ["$(X,d)$ 是紧致度量空间。", "$(X,d)$ is a compact metric space.", "$(X,d)$ はコンパクト距離空間である。"],
        latex: "(X,d)",
        detail: ["$d$ 是空间中两点间的距离，开球记为 $B(x,r)$。", "$d$ measures distance in $X$. Write $B(x,r)$ for the open ball.", "$d$ は $X$ 上の距離であり、開球を $B(x,r)$ と書く。"]
      },
      {
        id: "b", type: "hypothesis", from: [],
        title: ["逐点连续", "Continuity", "各点での連続性"],
        text: ["实值函数 $f$ 在 $X$ 的每一点连续。", "The real-valued function $f$ is continuous at every point of $X$.", "実数値関数 $f$ は $X$ の各点で連続である。"],
        latex: "f:X\\to\\mathbb R",
        detail: ["固定点 $z$ 后，连续性给出的半径可以依赖于 $z$ 和误差。", "At a fixed point $z$, the radius supplied by continuity can depend on both $z$ and the tolerance.", "点 $z$ での連続性から得られる半径は、$z$ と誤差の両方に依存してよい。"]
      },
      {
        id: "g", type: "goal", from: [],
        title: ["一致连续", "Uniform continuity", "一様連続性"],
        text: ["证明对任意 $\\varepsilon>0$，存在 $\\delta>0$，使所有满足 $d(x,y)<\\delta$ 的点对都有 $|f(x)-f(y)|<\\varepsilon$。", "Show that for every $\\varepsilon>0$ some $\\delta>0$ works for all pairs with $d(x,y)<\\delta$.", "任意の $\\varepsilon>0$ に対して、$d(x,y)<\\delta$ を満たすすべての二点で $|f(x)-f(y)|<\\varepsilon$ となる $\\delta>0$ を示せ。"],
        latex: "|f(x)-f(y)|<\\varepsilon"
      }
    ]
  },
  {
    id: "linear",
    subject: ["线性代数", "Linear Algebra", "線形代数"],
    title: ["可交换算子族的同时对角化", "Simultaneous diagonalization", "可換な作用素族の同時対角化"],
    problem: [
      "设 $V$ 为有限维复向量空间，$\\mathcal F$ 是 $V$ 上一族两两可交换的可对角化线性算子。证明它们可以同时对角化。",
      "Let $\\mathcal F$ be a family of pairwise commuting diagonalizable operators on a finite-dimensional complex vector space $V$. Prove that they are simultaneously diagonalizable.",
      "有限次元複素ベクトル空間 $V$ 上の対角化可能な線形作用素の族 $\\mathcal F$ が互いに可換ならば、同時対角化可能であることを示せ。"
    ],
    hints: [
      ["一组基需要满足什么条件，才能让每个算子的矩阵都是对角矩阵？", "What must be true of a basis for every operator to have a diagonal matrix in it?", "すべての作用素の行列を対角行列にするには、基底がどのような条件を満たせばよいか。"],
      ["回忆特征空间的定义，以及可对角化算子最小多项式的特征。", "Recall the definition of an eigenspace and the minimal polynomial criterion for diagonalizability.", "固有空間の定義と、最小多項式による対角化可能性の判定条件を思い出そう。"],
      ["对空间维数作归纳。尝试用一个非标量算子分解空间，并考察其余算子在各分量上的作用。", "Induct on dimension. Split the space using one nonscalar operator and study how the others act on each summand.", "次元について帰納法を使う。スカラー作用素でないものを一つ選んで空間を分解し、他の作用素が各成分にどう作用するかを調べよう。"],
      ["若 $Av=\\lambda v$，则 $A(Bv)=B(Av)=\\lambda Bv$。再证明 $B$ 限制在这个特征空间上仍可对角化，注意限制算子的最小多项式整除原最小多项式。", "If $Av=\\lambda v$, then $A(Bv)=B(Av)=\\lambda Bv$. To show that the restriction of $B$ remains diagonalizable, compare its minimal polynomial with that of $B$.", "$Av=\\lambda v$ なら $A(Bv)=B(Av)=\\lambda Bv$ である。制限した $B$ の最小多項式が元の最小多項式を割り切ることから、制限も対角化可能かを考えよう。"]
    ],
    nodes: [
      {
        id: "a", type: "hypothesis", from: [],
        title: ["可对角化算子族", "Diagonalizable family", "対角化可能な作用素族"],
        text: ["$V$ 为有限维复向量空间，$\\mathcal F$ 中每个线性算子均可对角化。", "$V$ is a finite-dimensional complex vector space. Each operator in $\\mathcal F$ is diagonalizable.", "$V$ は有限次元複素ベクトル空間で、$\\mathcal F$ の各作用素は対角化可能である。"],
        latex: "\\dim_{\\mathbb C}V<\\infty",
        detail: ["每个算子分别有特征向量基。这些基未必是同一组。", "Each operator admits an eigenbasis of its own. The bases may initially differ.", "各作用素にはそれぞれ固有ベクトルからなる基底がある。これらの基底は初めから共通とは限らない。"]
      },
      {
        id: "b", type: "hypothesis", from: [],
        title: ["两两可交换", "Pairwise commutation", "互いに可換"],
        text: ["任意两个算子的复合与次序无关。", "Any two operators in the family commute.", "族の任意の二つの作用素は可換である。"],
        latex: "AB=BA\\quad(A,B\\in\\mathcal F)",
        detail: ["算子族本身可以是无限的。", "The family itself may be infinite.", "作用素族自体は無限でもよい。"]
      },
      {
        id: "g", type: "goal", from: [],
        title: ["同时对角化", "Common eigenbasis", "同時対角化"],
        text: ["在 $V$ 中找一组由公共特征向量构成的基。", "Find a basis of $V$ consisting of common eigenvectors.", "共通固有ベクトルからなる $V$ の基底を求めよ。"],
        latex: "Bv_j=\\lambda_{B,j}v_j"
      }
    ]
  },
  {
    id: "projective",
    subject: ["微分拓扑", "Differential Topology", "微分トポロジー"],
    title: ["偶数维实射影空间不可定向", "Nonorientability of even-dimensional real projective space", "偶数次元実射影空間の向き付け不可能性"],
    problem: [
      "设 $n\\ge 1$ 为整数。证明偶数维实射影空间 $\\mathbb{RP}^{2n}$ 不可定向。",
      "For an integer $n\\ge 1$, prove that the real projective space $\\mathbb{RP}^{2n}$ is nonorientable.",
      "整数 $n\\ge 1$ に対し、偶数次元の実射影空間 $\\mathbb{RP}^{2n}$ が向き付け不可能であることを示せ。"
    ],
    hints: [
      ["同一条过原点的直线与单位球面相交于哪些点？", "Which points of the unit sphere represent the same line through the origin?", "原点を通る同じ直線を表す単位球面上の点はどれか。"],
      ["回忆覆盖映射如何把底空间上的定向拉回到覆盖空间。", "Recall how a covering map pulls an orientation on the base back to the covering space.", "被覆写像によって底空間の向きを被覆空間に引き戻す方法を思い出そう。"],
      ["假设射影空间可定向。比较球面的对径映射对拉回定向和标准定向的作用。", "Assume projective space is orientable. Compare the antipodal map on the sphere for the pulled-back and standard orientations.", "実射影空間が向き付け可能と仮定し、球面の対蹠写像が引き戻した向きと標準の向きにどう作用するかを比べよう。"],
      ["对径映射 $A$ 满足 $\\pi\\circ A=\\pi$。用外法向量在前的约定，把 $A$ 的定向符号化为 $\\det(-I_{2n+1})$，再比较两种要求。", "The antipodal map satisfies $\\pi\\circ A=\\pi$. With the outward normal first, compute its orientation sign using $\\det(-I_{2n+1})$ and compare the two requirements.", "対蹠写像 $A$ は $\\pi\\circ A=\\pi$ を満たす。外向き法線を先頭に置き、$\\det(-I_{2n+1})$ で向きの符号を計算して二つの条件を比べよう。"]
    ],
    nodes: [
      {
        id: "a", type: "hypothesis", from: [],
        title: ["正偶数维", "Positive even dimension", "正の偶数次元"],
        text: ["设 $n$ 是正整数，记 $m=2n$。", "Take a positive integer $n$ and set $m=2n$.", "$n$ を正の整数とし、$m=2n$ と置く。"],
        latex: "m=2n\\ge 2",
        detail: ["实射影空间的点对应 $\\mathbb R^{m+1}$ 中的一维线性子空间。", "Points of real projective space are lines through the origin in $\\mathbb R^{m+1}$.", "実射影空間の点は $\\mathbb R^{m+1}$ の一次元部分空間に対応する。"]
      },
      {
        id: "g", type: "goal", from: [],
        title: ["不可定向", "Nonorientability", "向き付け不可能性"],
        text: ["证明不存在连续一致的全局定向。", "Show that there is no continuous global choice of orientation.", "大域的に連続な向きの選び方が存在しないことを示せ。"],
        latex: "\\mathbb{RP}^{2n}"
      }
    ]
  },
  {
    id: "forms",
    subject: ["微分形式", "Differential Forms", "微分形式"],
    title: ["在一点附近消去闭形式", "A representative vanishing near a point", "一点の近傍で消える閉形式"],
    problem: [
      "设 $M$ 是光滑流形，$\\omega$ 是闭 $k$-形式，$k\\ge 1$。证明对任意 $p\\in M$，存在与 $\\omega$ 同属一个德拉姆上同调类的闭形式 $\\tau$，在 $p$ 的某个邻域上恒为零。",
      "Let $\\omega$ be a closed $k$-form on a smooth manifold $M$, with $k\\ge 1$. For any $p\\in M$, find a cohomologous closed form $\\tau$ that vanishes on a neighborhood of $p$.",
      "$M$ を滑らかな多様体、$\\omega$ を閉 $k$ 形式とする。$k\\ge 1$ のとき、任意の $p\\in M$ に対し、$\\omega$ と同じコホモロジー類に属し、$p$ のある近傍で消える閉形式 $\\tau$ が存在することを示せ。"
    ],
    hints: [
      ["目标对 $\\tau$ 提出了哪些局部要求和全局要求？", "Which conditions on $\\tau$ are local, and which must hold globally?", "$\\tau$ に対する条件のうち、局所的なものと大域的なものを区別しよう。"],
      ["回忆庞加莱引理的适用条件，以及两个闭形式代表同一上同调类的定义。", "Recall the hypotheses of the Poincaré lemma and the definition of cohomologous forms.", "ポアンカレの補題の仮定と、二つの閉形式が同じコホモロジー類を表す条件を思い出そう。"],
      ["先在坐标球上找原形式，再借助截断函数把局部修正转化为全局恰当形式。", "Find a primitive on a coordinate ball, then use a cutoff to turn the local correction into a global exact form.", "座標球で原始形式を求め、カットオフ関数を使って局所的な補正を大域的な完全形式にしよう。"],
      ["设 $d\\alpha=\\omega$ 在 $U$ 上成立，取支集紧含于 $U$ 且在 $p$ 附近为 $1$ 的 $\\chi$。将 $\\chi\\alpha$ 延零后，对它求外微分。这个微分在 $p$ 附近等于什么？", "With $d\\alpha=\\omega$ on $U$, take $\\chi$ compactly supported in $U$ and equal to $1$ near $p$. Extend $\\chi\\alpha$ by zero. What is its exterior derivative near $p$?", "$U$ 上で $d\\alpha=\\omega$ とする。$U$ にコンパクトな台を持ち $p$ の近くで $1$ となる $\\chi$ を取り、$\\chi\\alpha$ を零拡張する。その外微分は $p$ の近くで何に等しいか。"]
    ],
    nodes: [
      {
        id: "a", type: "hypothesis", from: [],
        title: ["光滑流形上的点", "Point on a manifold", "多様体上の点"],
        text: ["固定光滑流形 $M$ 中任意一点 $p$。", "Fix any point $p$ of a smooth manifold $M$.", "滑らかな多様体 $M$ の点 $p$ を任意に固定する。"],
        latex: "p\\in M",
        detail: ["只需在所选点的某个邻域内实现消失条件。", "Vanishing is required only on some neighborhood of the chosen point.", "選んだ点のある近傍で消えればよい。"]
      },
      {
        id: "b", type: "hypothesis", from: [],
        title: ["正次数闭形式", "Closed form", "正次数の閉形式"],
        text: ["$\\omega$ 是 $M$ 上的闭 $k$-形式。", "$\\omega$ is a closed $k$-form on $M$.", "$\\omega$ は $M$ 上の閉 $k$ 形式である。"],
        latex: "d\\omega=0,\\quad k\\ge 1",
        detail: ["闭性是外微分为零的条件。", "A form is closed when its exterior derivative vanishes.", "外微分が零である形式を閉形式という。"]
      },
      {
        id: "g", type: "goal", from: [],
        title: ["局部消失的代表元", "Vanishing near a point", "近傍で消える代表元"],
        text: ["找一个与 $\\omega$ 上同调的闭形式 $\\tau$，在某个邻域 $V\\ni p$ 上为零。", "Find a closed form $\\tau$ cohomologous to $\\omega$ and zero on a neighborhood $V$ of $p$.", "$\\omega$ と同じ類を表し、$p$ のある近傍 $V$ で消える閉形式 $\\tau$ を求めよ。"],
        latex: "[\\tau]=[\\omega],\\quad\\tau|_V=0"
      }
    ]
  },
  {
    id: "lie",
    subject: ["李导数与积分", "Lie Derivative and Integration", "リー微分と積分"],
    title: ["无散向量场的分部积分", "Integration by parts for a divergence-free field", "発散のないベクトル場の部分積分"],
    problem: [
      "设 $M$ 为紧致无边界定向光滑流形，$\\mu$ 为体积形式，光滑向量场 $X$ 满足 $\\operatorname{div}_{\\mu}X=0$。对 $f,g\\in C^\\infty(M)$，证明 $\\int_M X(f)g\\,\\mu=-\\int_M fX(g)\\,\\mu$。",
      "On a compact oriented smooth manifold $M$ without boundary, let $\\mu$ be a volume form and $X$ a smooth vector field with $\\operatorname{div}_{\\mu}X=0$. For $f,g\\in C^\\infty(M)$, prove $\\int_M X(f)g\\,\\mu=-\\int_M fX(g)\\,\\mu$.",
      "境界のないコンパクトな向き付けられた滑らかな多様体 $M$ 上で、$\\mu$ を体積形式、$X$ を $\\operatorname{div}_{\\mu}X=0$ を満たす滑らかなベクトル場とする。$f,g\\in C^\\infty(M)$ に対して $\\int_M X(f)g\\,\\mu=-\\int_M fX(g)\\,\\mu$ を示せ。"
    ],
    hints: [
      ["把等式两项移到同一侧，观察两个被积函数相加后的结构。", "Move both terms to one side. What pattern appears in the sum of the integrands?", "両辺を一方にまとめ、二つの被積分関数の和がどんな形をしているかを調べよう。"],
      ["回忆李导数的乘积法则，以及体积形式如何定义散度。", "Recall the product rule for Lie derivatives and how a volume form defines divergence.", "リー微分の積の法則と、体積形式による発散の定義を思い出そう。"],
      ["计算顶次形式 $fg\\,\\mu$ 的李导数，再用 Cartan 公式研究其积分。", "Compute the Lie derivative of the top form $fg\\,\\mu$, then use Cartan’s formula to study its integral.", "最高次形式 $fg\\,\\mu$ のリー微分を計算し、カルタンの公式を使ってその積分を調べよう。"],
      ["由 $d(fg\\,\\mu)=0$ 可得 $\\mathcal L_X(fg\\,\\mu)=d(\\iota_X(fg\\,\\mu))$。把这个结果与乘积法则作比较，再考虑边界项。", "Since $d(fg\\,\\mu)=0$, we have $\\mathcal L_X(fg\\,\\mu)=d(\\iota_X(fg\\,\\mu))$. Compare with the product rule and consider the boundary term.", "$d(fg\\,\\mu)=0$ なので $\\mathcal L_X(fg\\,\\mu)=d(\\iota_X(fg\\,\\mu))$ となる。積の法則と比べ、境界項について考えよう。"]
    ],
    nodes: [
      {
        id: "a", type: "hypothesis", from: [],
        title: ["紧致无边界流形", "Closed manifold", "閉多様体"],
        text: ["$M$ 是紧致无边界定向光滑流形，$\\mu$ 是体积形式。", "$M$ is compact, oriented, smooth and without boundary, with volume form $\\mu$.", "$M$ は境界のないコンパクトな向き付けられた滑らかな多様体で、$\\mu$ は体積形式である。"],
        latex: "\\partial M=\\varnothing",
        detail: ["$\\mu$ 是处处非零的顶次微分形式。", "$\\mu$ is a nowhere vanishing form of top degree.", "$\\mu$ は各点で零でない最高次の微分形式である。"]
      },
      {
        id: "b", type: "hypothesis", from: [],
        title: ["无散向量场", "Divergence-free field", "発散が零のベクトル場"],
        text: ["光滑向量场 $X$ 关于 $\\mu$ 的散度为零。", "The smooth vector field $X$ has zero divergence with respect to $\\mu$.", "滑らかなベクトル場 $X$ の $\\mu$ に関する発散は零である。"],
        latex: "\\operatorname{div}_{\\mu}X=0",
        detail: ["散度依赖于选定的体积形式。", "Divergence depends on the chosen volume form.", "発散は選んだ体積形式に依存する。"]
      },
      {
        id: "c", type: "hypothesis", from: [],
        title: ["光滑函数", "Smooth functions", "滑らかな関数"],
        text: ["$f,g$ 是 $M$ 上的光滑实值函数。", "$f,g$ are smooth real-valued functions on $M$.", "$f,g$ は $M$ 上の滑らかな実数値関数である。"],
        latex: "f,g\\in C^\\infty(M)",
        detail: ["$X(f)$ 表示沿向量场 $X$ 对 $f$ 求导。", "$X(f)$ denotes the derivative of $f$ along $X$.", "$X(f)$ は $X$ に沿った $f$ の微分を表す。"]
      },
      {
        id: "g", type: "goal", from: [],
        title: ["分部积分", "Integration by parts", "部分積分"],
        text: ["证明 $\\int_M X(f)g\\,\\mu=-\\int_M fX(g)\\,\\mu$。", "Prove $\\int_M X(f)g\\,\\mu=-\\int_M fX(g)\\,\\mu$.", "$\\int_M X(f)g\\,\\mu=-\\int_M fX(g)\\,\\mu$ を示せ。"],
        latex: "\\int_M X(fg)\\,\\mu=0"
      }
    ]
  },
  {
    id: "heat",
    subject: ["偏微分方程", "Partial Differential Equations", "偏微分方程式"],
    title: ["热方程解的指数衰减", "Exponential decay for the heat equation", "熱方程式の解の指数減衰"],
    problem: [
      "设 $\\Omega\\subset\\mathbb R^n$ 是有界光滑区域。实值经典解 $u$ 满足 $u_t=\\kappa\\Delta u$，$\\kappa>0$，且 $u|_{\\partial\\Omega}=0$。设解光滑至边界且初值为 $u_0$。用能量法和庞加莱不等式证明其 $L^2$ 范数指数衰减。",
      "Let $\\Omega\\subset\\mathbb R^n$ be a bounded smooth domain and $u$ a real classical solution of $u_t=\\kappa\\Delta u$ with $\\kappa>0$, smooth up to the boundary. Assume $u|_{\\partial\\Omega}=0$ and $u(0)=u_0$. Use the energy method and Poincaré inequality to prove exponential decay in $L^2$.",
      "滑らかな境界を持つ有界領域 $\\Omega\\subset\\mathbb R^n$ 上で、$u_t=\\kappa\\Delta u$、$\\kappa>0$ の実数値古典解 $u$ が境界まで滑らかで、$u|_{\\partial\\Omega}=0$、$u(0)=u_0$ を満たすとする。エネルギー法とポアンカレの不等式で $L^2$ ノルムの指数減衰を示せ。"
    ],
    hints: [
      ["为了观察解随时间的变化，直接研究范数和研究范数的平方，哪一个更容易求导？", "To track the solution in time, which is easier to differentiate, the norm or its square?", "時間変化を調べるとき、ノルムとその二乗のどちらを微分しやすいだろうか。"],
      ["回忆格林第一恒等式中的边界项，以及庞加莱不等式对零边界值函数的估计。", "Recall the boundary term in Green’s first identity and the Poincaré inequality for zero boundary values.", "グリーンの第一恒等式の境界項と、境界値が零の関数に対するポアンカレの不等式を思い出そう。"],
      ["对能量求导，将拉普拉斯项化为梯度项，再寻找只含能量本身的微分不等式。", "Differentiate the energy, convert the Laplacian into a gradient term, and seek a differential inequality in the energy alone.", "エネルギーを微分し、ラプラシアンを含む項を勾配の項に変え、エネルギーだけの微分不等式を導こう。"],
      ["设 $E=\\|u\\|_2^2/2$。从 $E'=-\\kappa\\|\\nabla u\\|_2^2$ 和 $\\|u\\|_2\\le C_P\\|\\nabla u\\|_2$ 出发，注意负号对不等号方向的影响。", "Set $E=\\|u\\|_2^2/2$. Combine $E'=-\\kappa\\|\\nabla u\\|_2^2$ with $\\|u\\|_2\\le C_P\\|\\nabla u\\|_2$. Watch the inequality sign when multiplying by a negative number.", "$E=\\|u\\|_2^2/2$ と置き、$E'=-\\kappa\\|\\nabla u\\|_2^2$ と $\\|u\\|_2\\le C_P\\|\\nabla u\\|_2$ を組み合わせよう。負数を掛けるときは不等号の向きに注意しよう。"]
    ],
    nodes: [
      {
        id: "a", type: "hypothesis", from: [],
        title: ["有界光滑区域", "Bounded domain", "有界領域"],
        text: ["$\\Omega$ 是有界光滑区域。", "$\\Omega$ is a bounded domain with smooth boundary.", "$\\Omega$ は滑らかな境界を持つ有界領域である。"],
        latex: "\\Omega\\subset\\mathbb R^n",
        detail: ["以下范数 $\\|\\cdot\\|_2$ 均取在 $\\Omega$ 上。", "All norms $\\|\\cdot\\|_2$ are taken over $\\Omega$.", "以下のノルム $\\|\\cdot\\|_2$ は $\\Omega$ 上で取る。"]
      },
      {
        id: "b", type: "hypothesis", from: [],
        title: ["热方程", "Heat equation", "熱方程式"],
        text: ["$u$ 是光滑至边界的实值经典解，初值为 $u_0$，扩散系数 $\\kappa>0$ 为常数。", "$u$ is a real classical solution smooth up to the boundary, with initial data $u_0$ and constant diffusivity $\\kappa>0$.", "$u$ は境界まで滑らかな実数値古典解で、初期値は $u_0$、拡散係数 $\\kappa>0$ は定数である。"],
        latex: "u_t=\\kappa\\Delta u",
        detail: ["考察 $t>0$ 的解，$u(t)$ 在 $t=0$ 时连续取到初值。", "Consider $t>0$ with $u(t)$ attaining its initial data continuously at $t=0$.", "$t>0$ を考え、$t=0$ で連続的に初期値を取るものとする。"]
      },
      {
        id: "c", type: "hypothesis", from: [],
        title: ["齐次狄利克雷条件", "Zero boundary values", "斉次ディリクレ条件"],
        text: ["每个正时刻的边界值均为零。", "The boundary values vanish at every positive time.", "すべての正の時刻で境界値は零である。"],
        latex: "u|_{\\partial\\Omega}=0",
        detail: ["这里给定的是函数值，对法向导数没有额外假设。", "The prescribed value is that of the function. No condition on its normal derivative is assumed.", "指定されているのは関数の値であり、法線微分に条件は課していない。"]
      },
      {
        id: "g", type: "goal", from: [],
        title: ["指数衰减", "Exponential decay", "指数減衰"],
        text: ["求常数 $c>0$，使下式对所有 $t\\ge0$ 成立。", "Find $c>0$ such that this bound holds for all $t\\ge0$.", "すべての $t\\ge0$ で次の評価が成り立つ定数 $c>0$ を求めよ。"],
        latex: "\\|u(t)\\|_2\\le e^{-ct}\\|u_0\\|_2"
      }
    ]
  }
];

(window.ProofSolutions ||= {}).compact = {
  nodes: [
    {
      id: "c", type: "deduction", from: ["b"],
      title: ["控制局部振幅", "Local estimate", "局所評価"],
      text: [
        "固定 $\\varepsilon>0$。每个 $z\\in X$ 都有半径 $r_z>0$，使得 $x\\in B(z,2r_z)$ 时满足下式。",
        "Fix $\\varepsilon>0$. For each $z\\in X$ choose $r_z>0$ so the estimate holds for $x\\in B(z,2r_z)$.",
        "$\\varepsilon>0$ を固定する。各 $z\\in X$ で、$x\\in B(z,2r_z)$ なら次式が成り立つように $r_z>0$ を取る。"
      ],
      latex: "|f(x)-f(z)|<\\varepsilon/2",
      detail: [
        "在 $z$ 处对误差 $\\varepsilon/2$ 使用连续性。若得到的半径为 $\\rho_z$，就取 $r_z=\\rho_z/2$。这样在小球内选一个点后，还能向任意方向移动小于 $r_z$ 的距离。",
        "Apply continuity at $z$ with tolerance $\\varepsilon/2$. If the resulting radius is $\\rho_z$, set $r_z=\\rho_z/2$. This leaves room to move less than $r_z$ from any point of the smaller ball.",
        "$z$ での連続性を誤差 $\\varepsilon/2$ に適用する。得られた半径を $\\rho_z$ とし、$r_z=\\rho_z/2$ と置く。小さい球の中の点から距離 $r_z$ 未満だけ動いても大きい球にとどまる。"
      ]
    },
    {
      id: "d", type: "lemma", from: ["a", "c"],
      title: ["提取有限子覆盖", "Finite subcover", "有限部分被覆"],
      text: [
        "若 $X$ 为空则结论自然成立。否则从小球中选有限子覆盖，记 $r_i=r_{z_i}$。",
        "The claim is vacuous if $X$ is empty. Otherwise select a finite subcover of small balls and put $r_i=r_{z_i}$.",
        "$X$ が空なら主張は自明である。そうでなければ小球の有限部分被覆を選び、$r_i=r_{z_i}$ と書く。"
      ],
      latex: "X=\\bigcup_{i=1}^m B(z_i,r_i)",
      detail: [
        "每个 $z$ 都属于自己的开球 $B(z,r_z)$，因此这些开球覆盖 $X$。紧致性保证只需保留有限个球，且每个球仍有对应的大球估计。",
        "Each $z$ belongs to $B(z,r_z)$, so these open balls cover $X$. Compactness gives finitely many of them. Each retains the estimate on its corresponding larger ball.",
        "各 $z$ が $B(z,r_z)$ に属するので、これらは開被覆をなす。コンパクト性により有限個を選べる。各球に対応する大きい球での評価もそのまま使える。"
      ]
    },
    {
      id: "e", type: "construction", from: ["d"],
      title: ["选取统一半径", "One radius for all", "共通の半径"],
      text: ["取所选小球半径的最小值。", "Take the minimum of the selected radii.", "選んだ小球の半径の最小値を取る。"],
      latex: "\\delta=\\min_{1\\le i\\le m} r_i>0",
      detail: [
        "有限个正数的最小值仍为正数。半径选定后，$\\delta$ 对所有点对通用。",
        "The minimum of finitely many positive numbers is positive. Once the cover is chosen, the same $\\delta$ applies to every pair of points.",
        "有限個の正数の最小値は正である。被覆を選んだ後は同じ $\\delta$ がすべての二点に使える。"
      ]
    },
    {
      id: "f", type: "deduction", from: ["d", "e"],
      title: ["两点落在同一大球", "One larger ball", "同じ大きい球に入る"],
      text: [
        "任取 $d(x,y)<\\delta$ 的两点，选 $i$ 使 $x\\in B(z_i,r_i)$。则两点都属于 $B(z_i,2r_i)$。",
        "Given $d(x,y)<\\delta$, choose $i$ with $x\\in B(z_i,r_i)$. Both points then lie in $B(z_i,2r_i)$.",
        "$d(x,y)<\\delta$ とする。$x\\in B(z_i,r_i)$ となる $i$ を取れば、二点とも $B(z_i,2r_i)$ に入る。"
      ],
      latex: "d(y,z_i)<\\delta+r_i\\le 2r_i",
      detail: [
        "由三角不等式，$d(y,z_i)\\le d(y,x)+d(x,z_i)$。第一项小于 $\\delta$，第二项小于 $r_i$，而 $\\delta\\le r_i$。",
        "By the triangle inequality, $d(y,z_i)\\le d(y,x)+d(x,z_i)$. The terms are below $\\delta$ and $r_i$, respectively, and $\\delta\\le r_i$.",
        "三角不等式より $d(y,z_i)\\le d(y,x)+d(x,z_i)$ である。右辺の各項はそれぞれ $\\delta$ と $r_i$ 未満であり、$\\delta\\le r_i$ が成り立つ。"
      ]
    },
    {
      id: "g", type: "conclusion", from: ["c", "f"],
      title: ["一致连续", "Uniform continuity", "一様連続性"],
      text: ["分别比较两个函数值与 $f(z_i)$，得到 $f$ 一致连续。", "Compare both values with $f(z_i)$ to conclude that $f$ is uniformly continuous.", "両方の関数値を $f(z_i)$ と比較すれば、$f$ の一様連続性が従う。"],
      latex: "|f(x)-f(y)|<\\varepsilon",
      detail: [
        "$|f(x)-f(y)|\\le |f(x)-f(z_i)|+|f(y)-f(z_i)|$。两项各小于 $\\varepsilon/2$，而 $\\delta$ 的选择与 $x,y$ 无关。这正是一致连续性的定义。",
        "$|f(x)-f(y)|\\le |f(x)-f(z_i)|+|f(y)-f(z_i)|$. Each term is less than $\\varepsilon/2$, and $\\delta$ was chosen independently of $x,y$. This is uniform continuity.",
        "$|f(x)-f(y)|\\le |f(x)-f(z_i)|+|f(y)-f(z_i)|$ の各項は $\\varepsilon/2$ 未満である。$\\delta$ は $x,y$ に依存しないので、一様連続性の定義が満たされる。"
      ]
    }
  ],
  mistake: [
    "直接写 $\\inf_{z\\in X}r_z>0$ 缺少依据。逐点选出的正半径可能趋于零，即使空间紧致也一样。",
    "The assertion $\\inf_{z\\in X}r_z>0$ is unjustified. Arbitrarily chosen positive local radii may approach zero even on a compact space.",
    "$\\inf_{z\\in X}r_z>0$ と直ちに置くことはできない。コンパクト空間でも、各点で任意に選んだ正の半径は零に近づき得る。"
  ]
};

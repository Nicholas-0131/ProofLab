(window.ProofSolutions ||= {}).forms = {
  nodes: [
    {
      id: "c", type: "lemma", from: ["a", "b"],
      title: ["庞加莱引理", "Poincaré lemma", "ポアンカレの補題"],
      text: ["取以 $p$ 为中心的坐标球 $U$。存在局部原形式 $\\alpha\\in\\Omega^{k-1}(U)$。", "Choose a coordinate ball $U$ centered at $p$. There is a local primitive $\\alpha\\in\\Omega^{k-1}(U)$.", "$p$ を中心とする座標球 $U$ を取る。局所的な原始形式 $\\alpha\\in\\Omega^{k-1}(U)$ が存在する。"],
      latex: "d\\alpha=\\omega|_U",
      detail: ["坐标像是星形开集。庞加莱引理说明星形开集上每个正次数闭形式都恰当。$\\omega|_U$ 满足闭性和次数条件，故可取原形式。", "The coordinate image is star-shaped. The Poincaré lemma says that every closed form of positive degree on a star-shaped open set is exact. The restriction $\\omega|_U$ meets both conditions.", "座標像は星型開集合である。ポアンカレの補題によれば、その上の正次数の閉形式は完全である。$\\omega|_U$ はこの二つの条件を満たす。"]
    },
    {
      id: "d", type: "construction", from: ["a", "c"],
      title: ["选择截断函数", "Choose a cutoff", "カットオフ関数"],
      text: ["取较小邻域 $V\\ni p$ 和光滑截断函数 $\\chi$，其支集紧含于 $U$，且在 $V$ 上为一。", "Choose a smaller neighborhood $V$ of $p$ and a smooth cutoff $\\chi$ compactly supported in $U$ and equal to one on $V$.", "$p$ の小さい近傍 $V$ と、$U$ にコンパクトな台を持ち $V$ 上で一となる滑らかな関数 $\\chi$ を選ぶ。"],
      latex: "\\chi\\in C_c^\\infty(U),\\quad\\chi|_V=1",
      detail: ["在坐标球内取两个更小的同心球。对坐标半径的平方使用光滑截断，使其在内球上为一、在外球以外为零，再拉回到 $U$。", "Take two smaller concentric balls in the chart. Apply a smooth cutoff to the squared radius, equal to one on the inner ball and zero outside the outer ball. Pull it back to $U$.", "座標球内にさらに小さな同心球を二つ取る。半径の二乗の滑らかな関数で、内球では一、外球の外では零となるものを $U$ に引き戻す。"]
    },
    {
      id: "e", type: "construction", from: ["c", "d"],
      title: ["延零得到全局形式", "Extend by zero", "零拡張"],
      text: ["在 $U$ 上令 $\\beta=\\chi\\alpha$，在 $M\\setminus U$ 上令其为零，得到全局光滑形式。", "Set $\\beta=\\chi\\alpha$ on $U$ and zero on $M\\setminus U$. This gives a global smooth form.", "$U$ 上で $\\beta=\\chi\\alpha$、$M\\setminus U$ 上で零と定めると、大域的な滑らかな形式が得られる。"],
      latex: "\\beta\\in\\Omega^{k-1}(M)",
      detail: ["$U$ 与 $M\\setminus\\operatorname{supp}\\chi$ 是开覆盖。在交集上 $\\chi\\alpha$ 恒为零，两部分光滑相容。无需把 $\\alpha$ 本身延拓到整个流形。", "The open sets $U$ and $M\\setminus\\operatorname{supp}\\chi$ cover $M$. On their overlap $\\chi\\alpha$ is identically zero, so the smooth pieces agree. The primitive itself need not extend globally.", "$U$ と $M\\setminus\\operatorname{supp}\\chi$ は開被覆をなす。共通部分で $\\chi\\alpha$ は恒等的に零なので滑らかに貼り合わさる。$\\alpha$ 自体の大域的な延長は不要である。"]
    },
    {
      id: "f", type: "deduction", from: ["b", "e"],
      title: ["保留上同调类", "Preserve the class", "コホモロジー類を保つ"],
      text: ["减去一个全局恰当形式，得到与 $\\omega$ 同属一个上同调类的闭形式。", "Subtract a globally exact form to get a closed form in the cohomology class of $\\omega$.", "大域的な完全形式を引くと、$\\omega$ と同じコホモロジー類の閉形式が得られる。"],
      latex: "\\tau=\\omega-d\\beta",
      detail: ["由 $d^2=0$ 可知 $d\\tau=d\\omega-d^2\\beta=0$。又 $\\omega-\\tau=d\\beta$ 在整个 $M$ 上恰当，因此 $[\\tau]=[\\omega]$。", "Since $d^2=0$, $d\\tau=d\\omega-d^2\\beta=0$. Also $\\omega-\\tau=d\\beta$ is exact on all of $M$, so $[\\tau]=[\\omega]$.", "$d^2=0$ より $d\\tau=d\\omega-d^2\\beta=0$ である。また $\\omega-\\tau=d\\beta$ は $M$ 全体で完全なので $[\\tau]=[\\omega]$ となる。"]
    },
    {
      id: "h", type: "deduction", from: ["c", "d", "e"],
      title: ["计算邻域上的外微分", "Differentiate on V", "近傍での外微分"],
      text: ["在 $V$ 上 $\\chi=1$ 且 $d\\chi=0$，因此修正项恰好等于原形式。", "On $V$, $\\chi=1$ and $d\\chi=0$, so the correction equals the original form.", "$V$ 上では $\\chi=1$ かつ $d\\chi=0$ なので、補正項が元の形式に一致する。"],
      latex: "d\\beta|_V=\\omega|_V",
      detail: ["乘积法则给出 $d(\\chi\\alpha)=d\\chi\\wedge\\alpha+\\chi\\,d\\alpha$。在 $V$ 上第一项消失，第二项等于 $d\\alpha=\\omega|_U$ 在 $V$ 上的限制。", "The product rule gives $d(\\chi\\alpha)=d\\chi\\wedge\\alpha+\\chi\\,d\\alpha$. On $V$ the first term vanishes and the second reduces to $d\\alpha|_V=\\omega|_V$.", "積の法則より $d(\\chi\\alpha)=d\\chi\\wedge\\alpha+\\chi\\,d\\alpha$。$V$ 上では第一項が消え、第二項は $d\\alpha|_V=\\omega|_V$ となる。"]
    },
    {
      id: "g", type: "conclusion", from: ["f", "h"],
      title: ["局部消失的代表元", "Vanishing near p", "近傍で消える代表元"],
      text: ["$\\tau$ 在 $p$ 的邻域 $V$ 上为零，且是所求的闭代表元。", "The closed representative $\\tau$ vanishes on the neighborhood $V$ of $p$.", "閉形式の代表元 $\\tau$ は $p$ の近傍 $V$ で消える。"],
      latex: "[\\tau]=[\\omega],\\quad\\tau|_V=0",
      detail: ["将 $\\tau=\\omega-d\\beta$ 限制到 $V$，两项相消。起初的 $p$ 任意，因此该构造对每一点都适用。", "Restrict $\\tau=\\omega-d\\beta$ to $V$. The two terms cancel. Since $p$ was arbitrary, the construction works at every point.", "$\\tau=\\omega-d\\beta$ を $V$ に制限すると二項が打ち消し合う。点 $p$ は任意だったので、どの点でもこの構成ができる。"]
    }
  ],
  mistake: [
    "直接取 $(1-\\chi)\\omega$ 虽能使其局部消失，但外微分为 $-d\\chi\\wedge\\omega$，在过渡区域未必为零。",
    "The product $(1-\\chi)\\omega$ vanishes locally, but its derivative $-d\\chi\\wedge\\omega$ may be nonzero in the transition region.",
    "$(1-\\chi)\\omega$ は局所的に消えるが、外微分 $-d\\chi\\wedge\\omega$ は遷移領域で零になるとは限らない。"
  ]
};

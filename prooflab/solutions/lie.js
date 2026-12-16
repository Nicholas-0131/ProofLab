(window.ProofSolutions ||= {}).lie = {
  nodes: [
    {
      id: "d", type: "definition", from: ["a", "b"],
      title: ["体积形式不变", "Invariant volume", "体積形式の不変性"],
      text: ["由关于体积形式的散度定义，$\\mu$ 沿 $X$ 的李导数为零。", "By the definition of divergence relative to a volume form, the Lie derivative of $\\mu$ along $X$ vanishes.", "体積形式に関する発散の定義から、$X$ に沿う $\\mu$ のリー微分は零である。"],
      latex: "\\mathcal L_X\\mu=0",
      detail: ["体积形式处处非零，故顶次形式 $\\mathcal L_X\\mu$ 唯一写为 $(\\operatorname{div}_{\\mu} X)\\mu$。代入散度为零的假设即可。", "The volume form never vanishes, so the top form $\\mathcal L_X\\mu$ can be written uniquely as $(\\operatorname{div}_{\\mu} X)\\mu$. The coefficient is zero by assumption.", "体積形式はどこでも零にならないので、最高次形式 $\\mathcal L_X\\mu$ は $(\\operatorname{div}_{\\mu} X)\\mu$ と一意に書ける。仮定よりこの係数は零である。"]
    },
    {
      id: "e", type: "deduction", from: ["c", "d"],
      title: ["李导数的乘积法则", "Product rule", "リー微分の積の法則"],
      text: ["令 $\\eta=fg\\,\\mu$。李导数只留下乘积 $fg$ 的方向导数项。", "Set $\\eta=fg\\,\\mu$. Only the directional derivative of the product $fg$ contributes.", "$\\eta=fg\\,\\mu$ と置く。積 $fg$ の方向微分による項だけが残る。"],
      latex: "\\mathcal L_X\\eta=X(fg)\\,\\mu",
      detail: ["$\\mathcal L_X(fg\\,\\mu)=X(fg)\\mu+fg\\,\\mathcal L_X\\mu$，其中后一项为零。函数上的方向导数满足 $X(fg)=X(f)g+fX(g)$。", "In $\\mathcal L_X(fg\\,\\mu)=X(fg)\\mu+fg\\,\\mathcal L_X\\mu$, the last term vanishes. The directional derivative satisfies $X(fg)=X(f)g+fX(g)$.", "$\\mathcal L_X(fg\\,\\mu)=X(fg)\\mu+fg\\,\\mathcal L_X\\mu$ の後の項は零である。方向微分は $X(fg)=X(f)g+fX(g)$ を満たす。"]
    },
    {
      id: "f", type: "theorem", from: ["a", "c"],
      title: ["卡当公式", "Cartan’s formula", "カルタンの公式"],
      text: ["顶次形式 $\\eta=fg\\,\\mu$ 的外微分为零，因而其李导数是恰当形式。", "The top form $\\eta=fg\\,\\mu$ has zero exterior derivative. Its Lie derivative is therefore exact.", "最高次形式 $\\eta=fg\\,\\mu$ の外微分は零なので、そのリー微分は完全形式である。"],
      latex: "\\mathcal L_X\\eta=d(\\iota_X\\eta)",
      detail: ["卡当公式为 $\\mathcal L_X\\eta=d(\\iota_X\\eta)+\\iota_X(d\\eta)$。设 $m=\\dim M$，则 $d\\eta$ 的次数为 $m+1$，必为零。这里 $\\iota_X$ 表示与 $X$ 作内乘。", "Cartan’s formula is $\\mathcal L_X\\eta=d(\\iota_X\\eta)+\\iota_X(d\\eta)$, where $\\iota_X$ is contraction with $X$. The degree of $d\\eta$ exceeds $\\dim M$, so it vanishes.", "カルタンの公式は $\\mathcal L_X\\eta=d(\\iota_X\\eta)+\\iota_X(d\\eta)$ で、$\\iota_X$ は $X$ による内部積を表す。$d\\eta$ の次数は $\\dim M$ を超えるため零となる。"]
    },
    {
      id: "h", type: "deduction", from: ["a", "f"],
      title: ["斯托克斯定理", "Stokes’ theorem", "ストークスの定理"],
      text: ["在紧致定向流形上应用斯托克斯定理，因边界为空，积分为零。", "Apply Stokes’ theorem on the compact oriented manifold. The empty boundary makes the integral zero.", "コンパクトな向き付けられた多様体でストークスの定理を使う。境界が空なので積分は零となる。"],
      latex: "\\int_M\\mathcal L_X\\eta=0",
      detail: ["正维时 $\\int_M d(\\iota_X\\eta)=\\int_{\\partial M}\\iota_X\\eta=0$。若 $M$ 为零维，则 $X$ 恒为零，结论直接成立。", "In positive dimension, $\\int_M d(\\iota_X\\eta)=\\int_{\\partial M}\\iota_X\\eta=0$. In dimension zero the vector field is zero, so the claim holds directly.", "正の次元では $\\int_M d(\\iota_X\\eta)=\\int_{\\partial M}\\iota_X\\eta=0$ となる。零次元なら $X$ は零であり主張は直ちに従う。"]
    },
    {
      id: "g", type: "conclusion", from: ["e", "h"],
      title: ["分部积分", "Integration by parts", "部分積分"],
      text: ["代入乘积法则并移项，得到 $\\int_M X(f)g\\,\\mu=-\\int_M fX(g)\\,\\mu$。", "Substitute the product rule and rearrange to get $\\int_M X(f)g\\,\\mu=-\\int_M fX(g)\\,\\mu$.", "積の法則を代入して移項すると $\\int_M X(f)g\\,\\mu=-\\int_M fX(g)\\,\\mu$ を得る。"],
      latex: "\\int_M X(fg)\\,\\mu=0",
      detail: ["由积分线性性，$0=\\int_M X(fg)\\,\\mu=\\int_M X(f)g\\,\\mu+\\int_M fX(g)\\,\\mu$。因此 $X$ 关于这一积分配对是斜对称的。", "By linearity, $0=\\int_M X(fg)\\,\\mu=\\int_M X(f)g\\,\\mu+\\int_M fX(g)\\,\\mu$. Thus $X$ is skew-symmetric for this integral pairing.", "積分の線形性より $0=\\int_M X(fg)\\,\\mu=\\int_M X(f)g\\,\\mu+\\int_M fX(g)\\,\\mu$。したがって $X$ はこの積分による双線形形式に関して歪対称である。"]
    }
  ],
  mistake: [
    "从 $d\\mu=0$ 推出 $\\mathcal L_X\\mu=0$ 是错误的。卡当公式还包含 $d(\\iota_X\\mu)$，其消失需要用到无散条件。",
    "The implication from $d\\mu=0$ to $\\mathcal L_X\\mu=0$ fails in general. Cartan’s formula also contains $d(\\iota_X\\mu)$, whose vanishing uses the divergence hypothesis.",
    "$d\\mu=0$ だけから $\\mathcal L_X\\mu=0$ は従わない。カルタンの公式には $d(\\iota_X\\mu)$ もあり、その消滅には発散の仮定を使う。"
  ]
};

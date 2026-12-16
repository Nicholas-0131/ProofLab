(window.ProofSolutions ||= {}).heat = {
  nodes: [
    {
      id: "d", type: "construction", from: ["a", "b"],
      title: ["定义能量并求导", "Energy derivative", "エネルギーの微分"],
      text: ["定义 $E(t)=\\|u(t)\\|_2^2/2$。对时间求导并代入热方程。", "Define $E(t)=\\|u(t)\\|_2^2/2$. Differentiate in time and substitute the heat equation.", "$E(t)=\\|u(t)\\|_2^2/2$ と置く。時間微分して熱方程式を代入する。"],
      latex: "E'=\\kappa\\int_\\Omega u\\Delta u\\,dx",
      detail: ["由光滑性和区域有界性，可在积分号下求导。因 $\\partial_t(u^2/2)=u u_t$，有 $E'(t)=\\int_\\Omega u u_t\\,dx$。再用 $u_t=\\kappa\\Delta u$。", "Smoothness and boundedness of the domain permit differentiation under the integral. Since $\\partial_t(u^2/2)=u u_t$, we have $E'(t)=\\int_\\Omega u u_t\\,dx$. Substitute $u_t=\\kappa\\Delta u$.", "滑らかさと領域の有界性により積分の中で微分できる。$\\partial_t(u^2/2)=u u_t$ より $E'(t)=\\int_\\Omega u u_t\\,dx$。ここに $u_t=\\kappa\\Delta u$ を代入する。"]
    },
    {
      id: "e", type: "deduction", from: ["c", "d"],
      title: ["能量耗散恒等式", "Energy dissipation", "エネルギー散逸"],
      text: ["用格林第一恒等式分部积分，齐次边界条件使边界项消失。", "Apply Green’s first identity. The zero boundary data eliminate the boundary term.", "グリーンの第一恒等式を適用する。斉次境界条件により境界項が消える。"],
      latex: "E'=-\\kappa\\|\\nabla u\\|_2^2",
      detail: ["对 $u\\nabla u$ 使用散度定理得 $\\int_\\Omega u\\Delta u\\,dx=\\int_{\\partial\\Omega}u\\partial_\\nu u\\,dS-\\int_\\Omega|\\nabla u|^2\\,dx$。因 $u=0$，边界积分为零。", "The divergence theorem for $u\\nabla u$ gives $\\int_\\Omega u\\Delta u\\,dx=\\int_{\\partial\\Omega}u\\partial_\\nu u\\,dS-\\int_\\Omega|\\nabla u|^2\\,dx$. The boundary integral vanishes since $u=0$ there.", "$u\\nabla u$ に発散定理を使うと $\\int_\\Omega u\\Delta u\\,dx=\\int_{\\partial\\Omega}u\\partial_\\nu u\\,dS-\\int_\\Omega|\\nabla u|^2\\,dx$。境界では $u=0$ なので境界積分が消える。"]
    },
    {
      id: "f", type: "theorem", from: ["a", "b", "c"],
      title: ["庞加莱不等式", "Poincaré inequality", "ポアンカレの不等式"],
      text: ["每个正时刻都有 $u(t)\\in H_0^1(\\Omega)$。因此存在只依赖区域的常数 $C_P>0$。", "At each positive time $u(t)\\in H_0^1(\\Omega)$. Hence the inequality holds with $C_P>0$ depending only on the domain.", "各正時刻で $u(t)\\in H_0^1(\\Omega)$ である。領域だけに依存する定数 $C_P>0$ で次の不等式が成り立つ。"],
      latex: "\\|u\\|_2\\le C_P\\|\\nabla u\\|_2",
      detail: ["在有界光滑区域上，零边界迹的 $H^1$ 函数属于 $H_0^1$。庞加莱不等式在此空间成立，平方后得到 $\\|\\nabla u\\|_2^2\\ge\\|u\\|_2^2/C_P^2$。", "On a bounded smooth domain, functions in $H^1$ with zero trace belong to $H_0^1$. Squaring the Poincaré inequality on this space gives $\\|\\nabla u\\|_2^2\\ge\\|u\\|_2^2/C_P^2$.", "有界な滑らかな領域では、境界でのトレースが零の $H^1$ 関数は $H_0^1$ に属する。この空間のポアンカレの不等式を二乗すると $\\|\\nabla u\\|_2^2\\ge\\|u\\|_2^2/C_P^2$ となる。"]
    },
    {
      id: "h", type: "deduction", from: ["e", "f"],
      title: ["能量微分不等式", "Differential bound", "微分不等式"],
      text: ["记 $c=\\kappa/C_P^2>0$。将梯度的下界乘以 $-\\kappa$，得到能量导数的上界。", "Set $c=\\kappa/C_P^2>0$. Multiplying the lower bound for the squared gradient norm by $-\\kappa$ gives an upper bound on the energy derivative.", "$c=\\kappa/C_P^2>0$ と置く。勾配の二乗ノルムの下界に $-\\kappa$ を掛けるとエネルギーの導関数の上界を得る。"],
      latex: "E'(t)\\le -2cE(t)",
      detail: ["$E'=-\\kappa\\|\\nabla u\\|_2^2\\le -\\kappa\\|u\\|_2^2/C_P^2$。利用 $\\|u\\|_2^2=2E$ 即得结论。", "$E'=-\\kappa\\|\\nabla u\\|_2^2\\le -\\kappa\\|u\\|_2^2/C_P^2$. Now use $\\|u\\|_2^2=2E$.", "$E'=-\\kappa\\|\\nabla u\\|_2^2\\le -\\kappa\\|u\\|_2^2/C_P^2$ に $\\|u\\|_2^2=2E$ を代入すればよい。"]
    },
    {
      id: "g", type: "conclusion", from: ["b", "d", "h"],
      title: ["指数衰减", "Exponential decay", "指数減衰"],
      text: ["用积分因子得到 $E(t)\\le e^{-2ct}E(0)$。开平方得到所求估计。", "An integrating factor gives $E(t)\\le e^{-2ct}E(0)$. Take square roots to obtain the desired bound.", "積分因子を使うと $E(t)\\le e^{-2ct}E(0)$ である。平方根を取れば求める評価になる。"],
      latex: "\\|u(t)\\|_2\\le e^{-ct}\\|u_0\\|_2",
      detail: ["因为 $(e^{2ct}E(t))'=e^{2ct}(E'+2cE)\\le0$，故该乘积不增。在零时刻利用连续性和 $E(0)=\\|u_0\\|_2^2/2$ 即可。全过程无需除以可能为零的能量。", "Since $(e^{2ct}E(t))'=e^{2ct}(E'+2cE)\\le0$, the product is nonincreasing. Use continuity at zero and $E(0)=\\|u_0\\|_2^2/2$. This works even if the energy vanishes.", "$(e^{2ct}E(t))'=e^{2ct}(E'+2cE)\\le0$ なので積は単調非増加である。零時刻での連続性と $E(0)=\\|u_0\\|_2^2/2$ を使う。エネルギーが零でもこの議論は成立する。"]
    }
  ],
  mistake: [
    "由 $E(t)\\le e^{-2ct}E(0)$ 直接给范数写同一指数，忽略了能量是范数平方的一半。开平方时指数也应减半。",
    "Copying the energy exponent $-2ct$ to the norm misses the square root. Taking the square root changes the exponent to $-ct$.",
    "$E(t)\\le e^{-2ct}E(0)$ の指数をそのままノルムに使うのは誤りである。平方根を取るので指数も $-ct$ となる。"
  ]
};

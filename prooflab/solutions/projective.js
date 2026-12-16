(window.ProofSolutions ||= {}).projective = {
  nodes: [
    {
      id: "b", type: "definition", from: ["a"],
      title: ["球面二重覆盖", "Double cover", "球面による二重被覆"],
      text: ["将单位向量映到其张成的直线，得到光滑二重覆盖 $\\pi(x)=[x]$。", "Sending each unit vector to the line it spans defines a smooth double cover $\\pi(x)=[x]$.", "単位ベクトルをその張る直線に送る写像 $\\pi(x)=[x]$ は滑らかな二重被覆である。"],
      latex: "\\pi:S^m\\to\\mathbb{RP}^m",
      detail: ["每条直线有两个单位代表元 $x,-x$。在某一坐标非零的射影坐标图上，选该坐标为正或负的单位代表元，得到两个光滑局部逆映射。", "Each line has two unit representatives $x,-x$. In a projective chart with one coordinate nonzero, choosing that coordinate positive or negative gives two smooth local inverses.", "各直線の単位代表元は $x,-x$ の二つである。ある座標が零でない射影座標近傍で、その座標が正または負の単位代表元を選ぶと、二つの滑らかな局所逆写像が得られる。"]
    },
    {
      id: "c", type: "construction", from: ["b"],
      title: ["拉回假定的定向", "Pull back orientation", "向きの引き戻し"],
      text: ["反设 $\\mathbb{RP}^m$ 有定向 $o$。由局部微分同胚 $\\pi$ 拉回得到球面定向。", "Suppose $\\mathbb{RP}^m$ admits an orientation $o$. Pull it back along the local diffeomorphism $\\pi$ to orient the sphere.", "$\\mathbb{RP}^m$ に向き $o$ があると仮定する。局所微分同相写像 $\\pi$ で引き戻して球面に向きを入れる。"],
      latex: "\\widetilde o=\\pi^*o",
      detail: ["规定 $T_xS^m$ 的有序基为正，当且仅当它经 $d\\pi_x$ 映到正基。微分处处可逆且随点光滑变化，故该规定给出连续定向。", "A basis of $T_xS^m$ is declared positive precisely when its image under $d\\pi_x$ is positive. These differentials are invertible and vary smoothly, so this defines a continuous orientation.", "$T_xS^m$ の順序付き基底は、$d\\pi_x$ による像が正の基底のときに限り正と定める。微分は各点で可逆で滑らかに変化するので、連続な向きが得られる。"]
    },
    {
      id: "d", type: "deduction", from: ["b", "c"],
      title: ["对径映射应保定向", "Preservation required", "向きを保つ条件"],
      text: ["对径映射 $A(x)=-x$ 满足 $\\pi\\circ A=\\pi$，必须保持拉回的定向。", "The antipodal map $A(x)=-x$ satisfies $\\pi\\circ A=\\pi$ and must preserve the pulled-back orientation.", "対蹠写像 $A(x)=-x$ は $\\pi\\circ A=\\pi$ を満たすので、引き戻した向きを保つ。"],
      latex: "A^*\\widetilde o=\\widetilde o",
      detail: ["由拉回的复合律，$A^*(\\pi^*o)=(\\pi\\circ A)^*o=\\pi^*o$。这说明每个正基经 $dA$ 仍为正基。", "Functoriality gives $A^*(\\pi^*o)=(\\pi\\circ A)^*o=\\pi^*o$. Thus $dA$ takes every positive basis to a positive basis.", "引き戻しの合成則より $A^*(\\pi^*o)=(\\pi\\circ A)^*o=\\pi^*o$ である。したがって $dA$ は正の基底を正の基底へ送る。"]
    },
    {
      id: "e", type: "lemma", from: ["a", "b"],
      title: ["计算对径映射的符号", "Orientation sign", "向きの符号の計算"],
      text: ["以外法向量在前的约定给球面定向。此时 $A(x)=-x$ 反转定向。", "Orient the sphere by the outward-normal-first convention. The antipodal map $A(x)=-x$ reverses this orientation.", "外向き法線を先頭に置く規約で球面を向き付ける。対蹠写像 $A(x)=-x$ はこの向きを逆にする。"],
      latex: "(-1)^{m+1}=-1",
      detail: ["若 $(x,v_1,\\ldots,v_m)$ 是环境空间的正基，则像点处的外法向量和切向量为 $(-x,-v_1,\\ldots,-v_m)$。共 $m+1=2n+1$ 个向量变号，故新基为负。", "If $(x,v_1,\\ldots,v_m)$ is a positive ambient basis, the outward normal and tangent vectors at the image are $(-x,-v_1,\\ldots,-v_m)$. All $m+1=2n+1$ vectors change sign, giving a negative basis.", "$(x,v_1,\\ldots,v_m)$ が周囲の空間の正の基底なら、像での外向き法線と接ベクトルは $(-x,-v_1,\\ldots,-v_m)$ である。$m+1=2n+1$ 個の符号が変わるので負の基底になる。"]
    },
    {
      id: "g", type: "conclusion", from: ["a", "d", "e"],
      title: ["定向矛盾", "Nonorientability", "向きの矛盾"],
      text: ["连通球面上，$A$ 对任一定向都反向，与拉回定向的要求矛盾。故该射影空间不可定向。", "On the connected sphere $A$ reverses either orientation. This contradicts preservation of the pullback, proving nonorientability.", "連結な球面では $A$ はどちらの向きも逆にする。引き戻した向きを保つことに矛盾するので、実射影空間は向き付け不可能である。"],
      latex: "\\mathbb{RP}^{2n},\\quad n\\ge 1",
      detail: ["$m\\ge2$ 保证 $S^m$ 连通。两个定向之间的相对符号局部常值，因而全局常值。同时改变源和靶的定向不改变自微分同胚的定向符号。", "Since $m\\ge2$, $S^m$ is connected. The relative sign of two orientations is locally constant and thus constant globally. Reversing both source and target orientations leaves the sign of a self-diffeomorphism unchanged.", "$m\\ge2$ より $S^m$ は連結である。二つの向きの相対符号は局所定数なので全体で一定である。定義域と値域の向きを同時に変えても自己微分同相写像の符号は変わらない。"]
    }
  ],
  mistake: [
    "只数 $m$ 个切向量的负号，会遗漏像点处外法向量的变化。两个切空间的定向须按同一外法向量约定比较。",
    "Counting only the $m$ tangent signs misses the change of outward normal. The two tangent orientations must use the same ambient convention.",
    "$m$ 個の接ベクトルの符号だけを数えると、外向き法線の変化を見落とす。二つの接空間を同じ向きの規約で比較する必要がある。"
  ]
};

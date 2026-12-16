(window.ProofSolutions ||= {}).linear = {
  nodes: [
    {
      id: "c", type: "construction", from: ["a"],
      title: ["按维数归纳", "Induct on dimension", "次元による帰納法"],
      text: ["对 $\\dim V$ 用强归纳法。若全为标量算子，任意基都可用。否则选一个非标量算子。", "Use strong induction on $\\dim V$. If all operators are scalar, any basis works. Otherwise choose a nonscalar operator.", "$\\dim V$ について強い帰納法を使う。すべてスカラー作用素なら任意の基底でよい。そうでなければスカラー作用素でないものを選ぶ。"],
      latex: "A\\in\\mathcal F,\\quad A\\notin\\mathbb C I",
      detail: ["零维和一维时算子必为标量。假设所有更低维空间上的这类算子族均有公共特征向量基。选取 $A$ 的分支只在维数至少为二时出现。", "In dimensions zero and one every operator is scalar. Assume the assertion for all such families in smaller dimensions. The nonscalar case only arises in dimension at least two.", "零次元と一次元ではすべての作用素がスカラー作用素である。より低い次元では主張が成り立つと仮定する。スカラー作用素でない $A$ を選ぶ場合は次元が二以上となる。"]
    },
    {
      id: "d", type: "deduction", from: ["a", "c"],
      title: ["特征空间直和", "Eigenspace splitting", "固有空間への直和分解"],
      text: ["记 $E_\\lambda=\\ker(A-\\lambda I)$。这些特征空间的直和是 $V$，且每个分量维数都较小。", "Set $E_\\lambda=\\ker(A-\\lambda I)$. These eigenspaces split $V$ into summands of smaller dimension.", "$E_\\lambda=\\ker(A-\\lambda I)$ と置く。$V$ はこれらの固有空間の直和であり、各成分の次元は元より小さい。"],
      latex: "V=\\bigoplus_{\\lambda\\in\\sigma(A)}E_\\lambda",
      detail: ["按特征值分组排列 $A$ 的一组特征向量基，就得到直和。只有一个特征值的可对角化算子是标量算子，因此这里至少有两个非零分量。", "Group an eigenbasis of $A$ by eigenvalue to obtain the direct sum. A diagonalizable operator with a single eigenvalue is scalar, so there are at least two nonzero summands.", "$A$ の固有ベクトル基底を固有値ごとに分けると直和になる。固有値が一つしかない対角化可能な作用素はスカラー作用素なので、零でない成分が少なくとも二つある。"]
    },
    {
      id: "e", type: "lemma", from: ["b", "d"],
      title: ["特征空间不变", "Invariance", "固有空間の不変性"],
      text: ["每个 $B\\in\\mathcal F$ 都保持 $A$ 的每个特征空间。", "Every $B\\in\\mathcal F$ preserves every eigenspace of $A$.", "各 $B\\in\\mathcal F$ は $A$ の各固有空間を保つ。"],
      latex: "B(E_\\lambda)\\subseteq E_\\lambda",
      detail: ["若 $v\\in E_\\lambda$，则 $A(Bv)=B(Av)=B(\\lambda v)=\\lambda Bv$，故 $Bv\\in E_\\lambda$。即便 $Bv=0$，这个包含关系仍成立。", "For $v\\in E_\\lambda$, commutation gives $A(Bv)=B(Av)=B(\\lambda v)=\\lambda Bv$. Thus $Bv\\in E_\\lambda$, including the case $Bv=0$.", "$v\\in E_\\lambda$ なら、可換性より $A(Bv)=B(Av)=B(\\lambda v)=\\lambda Bv$ である。$Bv=0$ の場合も含め $Bv\\in E_\\lambda$ が従う。"]
    },
    {
      id: "f", type: "lemma", from: ["a", "e"],
      title: ["限制仍可对角化", "Restrictions", "制限の対角化可能性"],
      text: ["限制算子 $T=B|_{E_\\lambda}$ 的最小多项式整除 $B$ 的最小多项式，故 $T$ 可对角化。", "For $T=B|_{E_\\lambda}$, the minimal polynomial of $T$ divides that of $B$. Thus $T$ is diagonalizable.", "制限 $T=B|_{E_\\lambda}$ の最小多項式は $B$ の最小多項式を割り切るので、$T$ は対角化可能である。"],
      latex: "m_T(t)\\mid m_B(t)",
      detail: ["不变性保证 $m_B(T)$ 是 $m_B(B)=0$ 的限制。可对角化的充要条件是最小多项式分裂为互异一次因式的乘积，$m_B$ 的因式也有这一性质。", "Invariance makes $m_B(T)$ the restriction of $m_B(B)=0$. Diagonalizability is equivalent to the minimal polynomial splitting into distinct linear factors. Every divisor of $m_B$ retains that property.", "不変性により $m_B(T)$ は $m_B(B)=0$ の制限である。対角化可能性は最小多項式が相異なる一次因子の積に分解することと同値で、その性質は約数にも受け継がれる。"]
    },
    {
      id: "h", type: "deduction", from: ["b", "c", "d", "f"],
      title: ["各分量的公共基", "Bases on summands", "各成分の共通基底"],
      text: ["对每个限制算子族使用归纳假设，得到 $E_\\lambda$ 的公共特征向量基 $\\mathcal B_\\lambda$。", "Apply induction to each restricted family to obtain a common eigenbasis $\\mathcal B_\\lambda$ of $E_\\lambda$.", "各制限作用素族に帰納法の仮定を適用し、$E_\\lambda$ の共通固有ベクトル基底 $\\mathcal B_\\lambda$ を得る。"],
      latex: "\\dim E_\\lambda<\\dim V",
      detail: ["限制后仍两两可交换，因为原来的复合等式可在不变子空间上限制。结合限制的可对角化性和严格降维，归纳假设的条件齐备。", "The original commutation identities restrict to the invariant subspace. Together with diagonalizability of the restrictions and the strict drop in dimension, this verifies all induction hypotheses.", "元の可換関係は不変部分空間に制限しても成り立つ。制限が対角化可能で次元も真に小さいので、帰納法の仮定が使える。"]
    },
    {
      id: "g", type: "conclusion", from: ["d", "h"],
      title: ["同时对角化", "Common eigenbasis", "同時対角化"],
      text: ["合并各分量的基即得 $V$ 的公共特征向量基。", "Combine the bases to obtain a common eigenbasis of $V$.", "各成分の基底を合わせて $V$ の共通固有ベクトル基底を得る。"],
      latex: "\\mathcal B=\\bigcup_\\lambda\\mathcal B_\\lambda",
      detail: ["直和保证并集线性无关且张成 $V$。每个基向量在所属特征空间中都是所有限制算子的特征向量，因而也是原算子族的公共特征向量。", "The direct sum makes the union independent and spanning. Each basis vector is an eigenvector for every restriction on its own summand and hence for every original operator.", "直和なので基底の和集合は一次独立で $V$ を張る。各基底ベクトルは所属する成分で全制限作用素の固有ベクトルであり、元の全作用素の固有ベクトルでもある。"]
    }
  ],
  mistake: [
    "误以为 $A$ 的任一特征向量都是 $B$ 的特征向量。例如 $A=I$，$B=\\operatorname{diag}(1,2)$，向量 $(1,1)$ 就是反例。",
    "An eigenvector of $A$ need not be one of $B$. Take $A=I$, $B=\\operatorname{diag}(1,2)$ and the vector $(1,1)$.",
    "$A$ の固有ベクトルが必ず $B$ の固有ベクトルになるとは限らない。$A=I$、$B=\\operatorname{diag}(1,2)$ として $(1,1)$ を考えればよい。"
  ]
};

/* Total absolute Gaussian curvature. Match the whole question, especially
   the absolute value, the genus term and the absence of boundary data. */
(function(){
  'use strict'
  function matches(value){
    if(typeof value!=='string'||value.length>700)return false
    const s=value.replace(/³/g,'^3').replace(/²/g,'^2').normalize('NFKC')
      .replace(/\\[()[\],;! ]|\\(?:left|right|quad|qquad|displaystyle|limits)\b|\$|\x60/g,'')
      .replace(/\\(?:mathbb|mathbf)\s*\{?R\}?/g,'R').replace(/\^\{([23])\}/g,'^$1')
      .replace(/\\(?:mathrm|operatorname)\{d\}/g,'d').replace(/\\[lr]?vert\b/g,'|')
      .replace(/\\(?:iint|int)(?![a-zA-Z])|∬/g,'∫').replace(/\\_/g,'_').replace(/_\{S\}/g,'_S')
      .replace(/\\geqslant|\\geq?|>=/g,'≥').replace(/\\pi/g,'π')
      .replace(/\s+/g,'').replace(/[.。]$/,'')
    const claim=/^(.*?)∫_S\|K\|dA≥4π\((?:1\+g|g\+1)\)(?:を(?:示せ|証明せよ)|,?其中g[为是]S?的?亏格)?$/.exec(s)
    if(!claim)return false
    const scope=claim[1].replace(/[.,、。:]/g,'')
      .replace(/(?:请|试)?(?:证明|求证)|(?:please)?(?:show|prove)(?:that)?/i,'')
      .replace(/(?:(?:无边界|没有边界|不带边界)的?|境界のない|withoutboundary|boundary-?less|∂S=∅)/i,'')
      .replace(/(?:亏格为g|g为S的亏格|ofgenusg|種数gの)/i,'')
    // Require independent evidence for compactness and orientability.
    const zh=scope.replace(/^(?:在|设|对于?|令|已知)?(?:S[为是])?(?:一个|任意)?/,'')
      .replace(/R\^3中(?:的)?|S(?:\\subset(?:eq)?|⊂|⊆)R\^3[是为]?/,'')
    const cn=/^(?:任意|一个)?((?:(?:连通|二维|2维|紧致|紧|可定向|光滑|正则|C\^2)的?)+)(?:闭)?曲面S?(?:上面?)?(?:有|满足)?$/.exec(zh)
    if(scope.includes('R^3')&&cn&&cn[1].includes('可定向')&&cn[1].includes('紧'))return true
    const en=/^(?:letSbe|Sis|for)?(?:a|any|every)?((?:compact|connected|orientable|smooth|regular|C\^2|closed|two-dimensional)+)surfaceS?inR\^3$/i.exec(scope)
    if(en&&/compact|closed/i.test(en[1])&&/orientable/i.test(en[1]))return true
    const ja=/^(?:Sを)?R\^3(?:内|中)?の((?:(?:連結|コンパクト|向き付け可能|向きづけ可能|滑らか|正則|C\^2|2次元|二次元)(?:で|な|の)?)+)曲面S?(?:とする|に対して|について)?$/.exec(scope)
    return !!ja&&ja[1].includes('コンパクト')&&ja[1].includes('向き')
  }

  const tri=s=>s.split('|')
  window.proveCurvature=function(value){
    if(!matches(value))return null
    const title=tri('曲面的全绝对曲率下界|A lower bound for total absolute curvature|曲面の全絶対曲率の下界')
    const subject=tri('微分几何|Differential geometry|微分幾何学')
    const bound='\\int_S \\lvert K\\rvert\\,dA\\ge 4\\pi(1+g)'
    const statement=[
      '按通常的闭曲面约定，设 $S\\subset\\mathbb R^3$ 是连通、紧致、可定向且无边界的 $C^2$ 正则曲面，亏格为 $g$，高斯曲率为 $K$。证明 $'+bound+'$。',
      'Use the closed surface convention. Let $S\\subset\\mathbb R^3$ be a connected compact orientable regular $C^2$ surface without boundary, with genus $g$ and Gaussian curvature $K$. Prove $'+bound+'$.',
      '閉曲面の慣例に従い、$S\\subset\\mathbb R^3$ を境界のない連結でコンパクトな向き付け可能な $C^2$ 級正則曲面とする。種数を $g$、ガウス曲率を $K$ として $'+bound+'$ を示せ。'
    ]
    const nodes=[]
    function add(id,type,from,name,latex,text,detail){
      nodes.push({id,type,from,title:tri(name),latex,text:tri(text),detail:detail?tri(detail):''})
    }
    add('surface','hypothesis',[],'闭曲面约定|The closed surface convention|閉曲面の仮定',
      'S\\subset\\mathbb R^3,\\quad \\partial S=\\varnothing',
      '以下按连通无边界曲面理解。记 $g$ 为亏格，$K$ 为高斯曲率。|We take the surface to be connected and without boundary. Write $g$ for its genus and $K$ for its Gaussian curvature.|境界のない連結曲面として考える。種数を $g$、ガウス曲率を $K$ と書く。',
      '若允许边界，平面闭圆盘有 $g=0$ 且 $K=0$，左边为 $0$，小于 $4\\pi$。下文用到极值点在曲面内部。|If boundary is allowed, a flat closed disk has $g=0$ and $K=0$, so the left side is $0<4\\pi$. We will use that extrema occur in the interior.|境界を許すと平面の閉円板では $g=0$ かつ $K=0$ なので左辺は $0<4\\pi$ になる。以下では極値点が内点であることを使う。')
    add('normal','construction',['surface'],'选取高斯映射|Choose the Gauss map|ガウス写像を取る',
      'N:S\\to\\mathbb S^2,\\quad \\det dN=K',
      '由可定向性，选取全局单位法向量场 $N$。它是 $C^1$ 映射。形算子为 $-dN$，在二维其行列式等于 $\\det dN$。|Orientability gives a global $C^1$ unit normal $N$. The shape operator is $-dN$, whose determinant in dimension two is $\\det dN$.|向き付け可能なので大域的な $C^1$ 級単位法線場 $N$ が取れる。形作用素は $-dN$ であり、二次元ではその行列式は $\\det dN$ に等しい。')
    add('regular','deduction',['normal'],'几乎所有方向都正则|Almost every direction is regular|ほとんどすべての方向が正則',
      'N(p)=\\pm v\\ \\Longrightarrow\\ K(p)\\ne 0',
      '由萨德定理，$N$ 的临界值集面积为零。对径映射保持面积，所以对几乎每个 $v\\in\\mathbb S^2$，$v$ 和 $-v$ 都是正则值。固定这样的 $v$。|By Sard’s theorem the critical values of $N$ have area zero. The antipodal map preserves area, so for almost every $v\\in\\mathbb S^2$ both $v$ and $-v$ are regular values. Fix such a $v$.|サードの定理より $N$ の臨界値の集合の面積はゼロである。対蹠写像は面積を保つので、ほとんどすべての $v\\in\\mathbb S^2$ で $v$ と $-v$ はともに正則値である。このような $v$ を取る。')
    add('height','construction',['surface','regular'],'考察高度的最大值和最小值|Take the highest and lowest points|高さの最大点と最小点を取る',
      'h_v(p)=\\langle p,v\\rangle',
      '紧致性保证高度函数取得最大值和最小值。因无边界，在两处 $dh_v=0$，故法向量都是 $\\pm v$。两点不同，否则高度恒定，曲面在平面内，处处 $K=0$，与正则性矛盾。|Compactness gives a maximum and a minimum. At both points $dh_v=0$ since there is no boundary, so $N=\\pm v$. The points are distinct, since constant height would force a planar surface with $K=0$ everywhere, contradicting regularity.|コンパクト性により最大値と最小値を取る。境界がないので両点で $dh_v=0$、従って $N=\\pm v$ となる。両点が一致すると高さが一定で曲面は平面に含まれ、至る所 $K=0$ となり正則性に矛盾する。')
    add('positive','lemma',['height','regular'],'两个极值点均为正曲率点|Positive curvature at both extrema|両極値点で曲率は正',
      'D^2 h_v=\\pm\\mathrm{II},\\quad K>0',
      '在极值点取正交归一的坐标基。高度的海森矩阵是第二基本形式矩阵或其相反数，且半正定或半负定。故其行列式 $K\\ge 0$。再由正则性知 $K>0$。|At each extremum use local coordinates with an orthonormal basis there. The height Hessian is the second fundamental form up to sign and is semidefinite. Its determinant is $K\\ge 0$, so regularity gives $K>0$.|各極値点で座標基底が正規直交となる局所座標を取る。高さのヘッセ行列は符号を除けば第二基本形式の行列で、半正定値または半負定値である。行列式は $K\\ge 0$ なので正則性から $K>0$ となる。',
      '若 $X$ 是局部参数化，则 $\\partial_{ij}h_v=\\langle X_{ij},v\\rangle=\\pm\\langle X_{ij},N\\rangle$。|In a parametrization $X$, we have $\\partial_{ij}h_v=\\langle X_{ij},v\\rangle=\\pm\\langle X_{ij},N\\rangle$.|局所表示を $X$ とすると $\\partial_{ij}h_v=\\langle X_{ij},v\\rangle=\\pm\\langle X_{ij},N\\rangle$ である。')
    add('count','deduction',['positive'],'把相反方向合在一起计数|Count opposite normals together|対蹠方向を合わせて数える',
      'm(v)+m(-v)\\ge 2',
      '令 $S_+=\\{p:K(p)>0\\}$，$m(v)$ 为其中法向量等于 $v$ 的点数。对几乎每个 $v$，两处极值点都被左边计入。|Set $S_+=\\{p:K(p)>0\\}$ and let $m(v)$ count points there with normal $v$. For almost every $v$, the sum counts both extrema.|$S_+=\\{p:K(p)>0\\}$ とし、そのうち法線が $v$ である点の個数を $m(v)$ とする。ほとんどすべての $v$ で両極値点が左辺に数えられる。')
    add('area','deduction',['normal','count'],'用面积公式计算正曲率积分|Apply the area formula|面積公式を適用する',
      'P=\\int_{S_+}K\\,dA=\\int_{\\mathbb S^2}m(v)\\,d\\omega',
      '在 $S_+$ 上，高斯映射的面积雅可比为 $\\lvert K\\rvert=K$。带重数的面积公式给出上式，其中 $d\\omega$ 是单位球面面积元。|On $S_+$ the area Jacobian of $N$ is $\\lvert K\\rvert=K$. The area formula counts preimages with multiplicity, with $d\\omega$ the area element on the unit sphere.|$S_+$ 上で $N$ の面積ヤコビアンは $\\lvert K\\rvert=K$ である。重複度を数える面積公式を使う。$d\\omega$ は単位球面の面積要素である。')
    add('lower','deduction',['count','area'],'球面上的积分下界|Integrate over the sphere|球面上で積分する',
      '2P\\ge 2\\cdot 4\\pi,\\quad P\\ge 4\\pi',
      '对计数不等式在单位球面上积分。对径换元说明 $m(v)$ 和 $m(-v)$ 的积分都等于 $P$，而球面面积为 $4\\pi$。|Integrate the counting inequality over the unit sphere. Antipodal substitution shows that the integrals of $m(v)$ and $m(-v)$ both equal $P$. The sphere has area $4\\pi$.|個数の不等式を単位球面上で積分する。対蹠写像で変数変換すると $m(v)$ と $m(-v)$ の積分はともに $P$ である。球面の面積は $4\\pi$ である。')
    add('signed','theorem',['surface'],'高斯–博内定理|Gauss–Bonnet theorem|ガウス・ボンネの定理',
      '\\int_S K\\,dA=2\\pi\\chi(S)=4\\pi(1-g)',
      '闭曲面没有边界项。连通可定向闭曲面的欧拉示性数为 $2-2g$，故得到带符号的曲率积分。|There is no boundary term. The Euler characteristic of a connected closed orientable surface is $2-2g$, giving the signed curvature integral.|境界項はなく、連結で向き付け可能な閉曲面のオイラー標数は $2-2g$ である。従って符号付きの曲率積分が得られる。')
    add('bound','conclusion',['lower','signed'],'合并两个积分|Combine the integrals|二つの積分を合わせる',
      bound,
      '由 $\\lvert K\\rvert=2\\max(K,0)-K$，左边等于 $2P-4\\pi(1-g)$，故至少为 $8\\pi-4\\pi(1-g)=4\\pi(1+g)$。|Since $\\lvert K\\rvert=2\\max(K,0)-K$, the left side equals $2P-4\\pi(1-g)$, at least $8\\pi-4\\pi(1-g)=4\\pi(1+g)$.|$\\lvert K\\rvert=2\\max(K,0)-K$ より左辺は $2P-4\\pi(1-g)$ であり、$8\\pi-4\\pi(1-g)=4\\pi(1+g)$ 以上となる。')
    return {title,subject,statement,nodes}
  }
})()

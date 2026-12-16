/* Homogeneity of connected topological manifolds. Recognize the whole
   assertion, including the two points, the map and any boundary convention. */
(function () {
  'use strict'

  function readClaim(input) {
    if(typeof input!=='string'||input.length>800)return null
    let s=input.normalize('NFKC').toLowerCase()
      .replace(/\$|\\[()[\],;! ]|\\(?:left|right|quad|qquad|displaystyle)\b/g,'')
      .replace(/\\(?:to|rightarrow)(?![a-z])|->/g,'→')
      .replace(/\\(?:colon|mathpunct\{:\})/g,':')
      .replace(/\\in(?![a-z])/g,'∈').replace(/\\forall(?![a-z])/g,'∀')
      .replace(/\\partial(?![a-z])/g,'∂').replace(/\\(?:varnothing|emptyset)\b/g,'∅')
      .replace(/[\s,、.。;]+/g,'').replace(/[?!]$/,'')
      .replace(/(?:请(?:你|帮我)?|帮我|试|如何|怎么|怎样)?(?:证明(?:一下)?|求证|说明)|(?:please)?(?:prove|show)(?:that)?/,'')
      .replace(/(?:こと)?を(?:証明せよ|示せ|証明してください|示してください)$/,'')
      .replace(/聯通|連通|联通/g,'连通').replace(/拓撲/g,'拓扑').replace(/拓扑流行/g,'拓扑流形')
      .replace(/[‐‑–−]/g,'-').replace(/\\(?:operatorname|mathrm|text)\{(homeo|autohomeo)\}/g,'$1')
      .replace(/\\exists(?![a-z])/g,'∃')
      .replace(/自动胚/g,'自同胚').replace(/同胚映射/g,'同胚').replace(/[:：](?!m→)/g,'')
      .replace(/^(?:the)?homogeneityof(.+)$/,'$1ishomogeneous')

    const without=/(?:且|并且)?(?:没有|不带|无)边界的?|境界(?:の|が)ない|without(?:a)?boundary|boundary-?less|∂m=∅/
    const withBoundary=/(?:且|并且)?(?:允许有?|可能有|带有?|有)边界的?|境界(?:付き|つき|のある|がある|をもつ)の?|(?:possibly)?with(?:a)?boundary/
    const boundary=without.test(s)?'none':withBoundary.test(s)?'allowed':'implicit'
    if(boundary!=='implicit')s=s.replace(boundary==='none'?without:withBoundary,'')

    // A connected space, a disconnected manifold and a manifold of
    // unspecified connectedness must all fall through to the other solvers.
    const hypothesis=/^(?:对于?|设|假设|若|令|已知|给定|let|suppose(?:that)?|assume(?:that)?|given|if|for)?(?:m(?:是|为|be|is|を|は|が))?(?:一个|任意的?|每个|任何|所有的?|any|every|all|the|a)?(?:连通的?(?:拓扑)?流形|connected(?:topological)?manifolds?|連結な?(?:位相)?多様体)m?(?:とする|であるとする|とし)?/
    if(!hypothesis.test(s))return null
    s=s.replace(hypothesis,'').replace(/^(?:那么|则|then)?(?:在?m)?(?:上|中)?/,'')
    if(/^(?:的?(?:齐性|齐次性|同质性)|(?:都?是|为|具有)(?:一个)?(?:齐性|齐次|同质)(?:的|空间|流形|性)?|(?:is|are)homogeneous|の等質性|は等質(?:空間)?である)$/.test(s))return boundary

    if(/^(?:任意|任何)两(?:个)?点(?:之间|间)(?:都|一定)?存在(?:一个)?(?:转移)?自同胚(?:就是转移自同胚)?$/.test(s))return boundary
    // Require a point-moving homeomorphism, with no extra conditions.
    // The variables may be renamed, but must agree throughout the question.
    s=s.replace(/^(?:和|及|与|且|的|の|and)?(?:对于?|给定|取|任取|for|let)?(?:任意の|任意的?|任何|任|每|随意|any|all|every|∀)?(?:两点|二点|2点|两个点|twopoints|points|pairsofpoints|pairofpoints)?/,'')
    const pair=/^(p[和与及]?q|x[和与及]?y|pandq|xandy|pとq|xとy)(?:∈m|inm|[是为]m(?:上|中)的?任意两点)?(?:之间|间|に対し(?:て)?|について|を取る)?/.exec(s)
    if(pair)s=s.slice(pair[0].length)
    // Normalize the existence phrase only after both the hypothesis and the
    // optional point pair. Negations and uniqueness claims must not match.
    s=s.replace(/^(?:(?:都|均)?(?:一定|必然|必定|必|总|总是)?(?:存在着?|有|能找到|可以找到|可找到)|∃)/,'存在')
      .replace(/^存在([fgh])∈homeo\(m\)/,'存在自同胚$1')
    if(!/^(?:存在|thereis|thereexists|exists|find)/.test(s)&&!/(?:が存在する|がある)$/.test(s))return null
    const moving=/(?:([fgh])\(([px])\)=([qy])|(?:sends?|taking|sending|mapping|maps?)([px])to([qy])|[把将]([px])(?:映射|映|送)到([qy])|([px])を([qy])に移す)/.exec(s)
    if(!moving)return null
    const p=moving[2]||moving[4]||moving[6]||moving[8]
    const q=moving[3]||moving[5]||moving[7]||moving[9]
    if((p+q!=='pq'&&p+q!=='xy')||(pair&&!pair[1].startsWith(p)))return null
    s=s.replace(moving[0],'').replace(/^(?:を満たす|となるような|となる)/,'')
    const map=/^(?:存在|there(?:is|exists)|exists|find)?(?:一个|一|a|an)?(?:m上的?|m到自身的?|m到m的?)?(?:自?同胚|(?:(?:self|auto)-?)?homeo(?:morphism)?|自己同相写像|同相写像)([fgh])?(?::?m→m|ofm|frommtom)?(?:使得?|满足|suchthat|with|that|が存在する|がある)?$/.exec(s)
    if(!map||(map[1]&&moving[1]&&map[1]!==moving[1]))return null
    return boundary
  }

  const tri=s=>s.split('|')
  window.proveManifold=function(problem) {
    const boundary=readClaim(problem)
    if(!boundary)return null
    const review=boundary==='none'?null:{
      conditional:boundary==='implicit',
      counterexample:'M=[0,1],\\qquad p=0,\\quad q=\\tfrac12',
      explanation:tri('闭区间是连通的带边界一维流形。去掉 $0$ 后，$(0,1]$ 连通。去掉 $1/2$ 后，剩下两个不相交的非空开集 $[0,1/2)$ 和 $(1/2,1]$。若有这样的同胚，限制到去点后的空间仍是同胚，这与连通性不同矛盾。|The closed interval is a connected one-dimensional manifold with boundary. Deleting $0$ leaves the connected interval $(0,1]$. Deleting $1/2$ leaves two disjoint nonempty open pieces, $[0,1/2)$ and $(1/2,1]$. A homeomorphism taking $0$ to $1/2$ would restrict to a homeomorphism between these complements, contradicting preservation of connectedness.|閉区間は境界をもつ連結な一次元多様体である。$0$ を除いた $(0,1]$ は連結だが、$1/2$ を除くと二つの空でない開集合 $[0,1/2)$ と $(1/2,1]$ に分かれる。$0$ を $1/2$ に移す同相写像があれば、制限により両者の補集合は同相になり、連結性の違いに矛盾する。')
    }
    const subject=tri('拓扑学|Topology|位相幾何学')
    const title=tri('连通流形的齐性|Homogeneity of connected manifolds|連結多様体の等質性')
    const statement=tri('设 $M$ 是连通的无边界拓扑流形。对任意两点 $p,q\\in M$，证明存在自同胚 $f:M\\to M$ 使得 $f(p)=q$。|Let $M$ be a connected topological manifold without boundary. For any $p,q\\in M$, prove that there is a self-homeomorphism $f:M\\to M$ with $f(p)=q$.|境界のない連結な位相多様体 $M$ の任意の二点 $p,q$ に対し、$f(p)=q$ を満たす自己同相写像 $f:M\\to M$ が存在することを示せ。')
    const corrected=statement.slice()
    if(boundary==='implicit') {
      const note=tri('（题目未注明边界，这里按无边界流形理解。）| Here “manifold” follows the convention of having no boundary.|（境界の指定がないので、多様体は境界をもたないものとする。）')
      statement.forEach((s,i)=>statement[i]=s+note[i])
    }
    const nodes=[]
    function add(id,type,from,name,latex,text,detail) {
      nodes.push({id,type,from:from?from.split(' '):[],title:tri(name),latex,text:tri(text),detail:tri(detail)})
    }
    add('space','hypothesis','','连通无边界流形|Connected manifold without boundary|境界のない連結多様体',
      'p,q\\in M,\\quad \\dim M=n',
      '设 $M$ 是连通的无边界拓扑流形，任取 $p,q\\in M$。|Let $M$ be a connected topological manifold without boundary and take any $p,q\\in M$.|$M$ を境界のない連結な位相多様体とし、任意の $p,q\\in M$ を取る。',
      '按流形的通常定义，$M$ 是豪斯多夫空间，每点都有与欧氏开集同胚的邻域。|By the usual definition, $M$ is Hausdorff and each point has a neighborhood homeomorphic to a Euclidean open set.|通常の定義により $M$ はハウスドルフ空間で、各点はユークリッド空間の開集合と同相な近傍をもつ。')
    add('zero','deduction','space','零维情形|Dimension zero|零次元の場合',
      'n=0\\implies M=\\{p\\},\\quad f=\\mathrm{id}_M',
      '若 $n=0$，每个单点集都是开集。由连通性，$M$ 只有一点，恒等映射即可。以下设 $n\\ge 1$。|If $n=0$, every singleton is open. Connectedness forces $M$ to be a singleton, so the identity works. Now assume $n\\ge 1$.|$n=0$ なら各一点集合が開なので、連結性から $M$ は一点だけであり、恒等写像でよい。以下 $n\\ge 1$ とする。',
      '零维坐标空间 $\\mathbb R^0$ 只有一个点。|The coordinate space $\\mathbb R^0$ consists of one point.|座標空間 $\\mathbb R^0$ は一点からなる。')
    add('ball','construction','space','选取闭坐标球|Choose a closed coordinate ball|閉座標球を取る',
      '\\begin{gathered}\\varphi(x)=0\\\\K=\\varphi^{-1}(\\overline B),\\quad V=\\varphi^{-1}(B)\\end{gathered}',
      '任取 $x\\in M$，平移并缩放局部坐标，使坐标像包含闭单位球 $\\overline B$，且 $x$ 对应球心。令 $B$ 为开单位球。|At any $x\\in M$, translate and rescale a chart so its image contains the closed unit ball $\\overline B$ and $x$ maps to its center. Write $B$ for the open unit ball.|任意の $x\\in M$ で座標を平行移動して拡大縮小し、像が閉単位球 $\\overline B$ を含み、$x$ が中心に移るようにする。開単位球を $B$ と書く。',
      '坐标像是开集，所以能在其中放入以 $\\varphi(x)$ 为心的小闭球。$K$ 紧，而 $M$ 是豪斯多夫空间，故 $K$ 闭。|The chart image is open, so a small closed ball around the image of $x$ fits inside it. The compact set $K$ is closed in the Hausdorff space $M$.|座標の像は開なので、$x$ の像を中心とする小さな閉球が入る。$K$ はコンパクトで $M$ はハウスドルフだから、$K$ は閉集合である。')
    add('cone','construction','ball','移动球心，固定球面|Move the center and fix the sphere|球面を固定して中心を移す',
      '\\begin{gathered}H(tu)=(1-t)a+tu\\\\u\\in\\partial B,\\quad 0\\le t\\le 1\\end{gathered}',
      '任取 $y\\in V$，令 $a=\\varphi(y)$。把从球心到 $u$ 的每条线段线性地映到从 $a$ 到同一个 $u$ 的线段。|Take any $y\\in V$ and set $a=\\varphi(y)$. Map each segment from the center to $u$ linearly onto the segment from $a$ to the same $u$.|任意に $y\\in V$ を取り、$a=\\varphi(y)$ とおく。中心から $u$ への線分を、$a$ から同じ $u$ への線分に一次式で写す。',
      '当 $t=0$ 时，结果总为 $a$，与方向无关。当 $t=1$ 时，$H(u)=u$。|At $t=0$ every direction gives $a$. At $t=1$ we have $H(u)=u$.|$t=0$ では方向によらず値は $a$ となり、$t=1$ では $H(u)=u$ となる。')
    add('homeo','lemma','cone','验证球上的同胚|Verify the ball homeomorphism|閉球の同相写像であること',
      'H(z)=z+(1-\\lVert z\\rVert)a',
      '此式说明 $H$ 连续。除 $a$ 外，闭球中的每一点都确定从 $a$ 出发的一条射线，它与球面的唯一交点确定 $u$，再由线段比例确定 $t$。又只有球心映到 $a$，故 $H$ 是紧豪斯多夫空间上的连续双射，从而是同胚。|This formula gives continuity. Each point other than $a$ determines a ray from $a$ meeting the sphere at a unique $u$. The fraction of the segment traversed gives $t$. Only the center maps to $a$. Thus $H$ is a continuous bijection of a compact Hausdorff space, hence a homeomorphism.|この式から連続性が分かる。閉球の $a$ 以外の各点を通る $a$ からの半直線は球面とただ一点 $u$ で交わり、線分の比から $t$ が定まる。$a$ の逆像は中心だけなので $H$ はコンパクトなハウスドルフ空間上の連続全単射であり、同相写像である。',
      '由于 $a$ 在球的内部，每条射线在闭球内的部分都是从 $a$ 到球面的线段。|Since $a$ is interior, each ray intersects the closed ball in a segment from $a$ to the sphere.|$a$ は内点なので、各半直線と閉球の共通部分は $a$ から球面への線分になる。')
    add('extend','construction','homeo ball','在球外取恒等映射|Extend by the identity|球の外で恒等写像に延長',
      'h(z)=\\begin{cases}\\varphi^{-1}H\\varphi(z)&z\\in K\\\\z&z\\in M\\setminus V\\end{cases}',
      '在闭集 $K$ 与 $M\\setminus V$ 的交集上，两种定义一致，因为 $H$ 逐点固定球面。由粘贴引理，$h$ 连续。把 $H$ 换成 $H^{-1}$ 同样得到连续的逆映射。|The two formulas agree on the overlap of the closed sets $K$ and $M\\setminus V$ because $H$ fixes the sphere pointwise. The pasting lemma gives continuity, and replacing $H$ by $H^{-1}$ gives a continuous inverse.|$H$ は球面を各点で固定するので、二つの閉集合 $K$ と $M\\setminus V$ の共通部分で式は一致する。貼り合わせの補題から $h$ は連続で、$H^{-1}$ を用いれば連続な逆写像も得られる。',
      '这样，对 $x$ 的某个开邻域 $V$ 中的每个 $y$，都有 $M$ 的自同胚 $h$ 满足 $h(x)=y$。|Thus for each $y$ in an open neighborhood $V$ of $x$, a self-homeomorphism $h$ of $M$ satisfies $h(x)=y$.|従って $x$ の開近傍 $V$ のどの $y$ に対しても、$h(x)=y$ となる $M$ の自己同相写像が得られる。')
    add('orbit','definition','','自同胚群的轨道|Orbits of homeomorphisms|自己同相群の軌道',
      'O(p)=\\{g(p):g\\in\\operatorname{Homeo}(M)\\}',
      '一点的轨道是所有自同胚能把它送到的点组成的集合。各轨道把 $M$ 划分为互不相交的非空子集。|The orbit of a point consists of all its images under self-homeomorphisms. The distinct orbits partition $M$ into disjoint nonempty subsets.|点の軌道とは自己同相写像によるその点の像全体である。異なる軌道は互いに交わらず、全体で $M$ を覆う。',
      '恒等映射、逆映射与复合分别给出自反性、对称性与传递性。|The identity, inverses and composition give reflexivity, symmetry and transitivity, respectively.|恒等写像、逆写像、合成からそれぞれ反射律、対称律、推移律が従う。')
    add('open','deduction','extend orbit','每条轨道都是开集|Every orbit is open|各軌道は開集合',
      'y=h(x)=(h\\circ g)(p)',
      '若 $x\\in O(p)$，则上述邻域 $V$ 中的每个 $y$ 也在 $O(p)$ 中，故 $O(p)$ 是开集。任意轨道都可用同一论证。|If $x\\in O(p)$, the neighborhood $V$ just constructed lies in $O(p)$ by composition. Hence $O(p)$ is open. The same argument applies to every orbit.|$x\\in O(p)$ なら、写像の合成により先ほどの近傍 $V$ は $O(p)$ に含まれる。従って $O(p)$ は開集合であり、他の軌道でも同様である。',
      '因此 $M\\setminus O(p)$ 是其余轨道的并，也是开集。|The complement $M\\setminus O(p)$ is a union of the other open orbits, hence open.|補集合 $M\\setminus O(p)$ も他の開軌道の和集合だから開集合である。')
    add('answer','conclusion','zero open space','连通性给出唯一轨道|Connectedness forces one orbit|連結性から軌道は一つ',
      '\\begin{gathered}O(p)=M\\\\ \\exists f\\in\\operatorname{Homeo}(M),\\quad f(p)=q\\end{gathered}',
      '轨道 $O(p)$ 含有 $p$，且它和补集都是开集。由 $M$ 连通，补集只能为空。于是 $q\\in O(p)$，所求同胚存在。|The orbit $O(p)$ contains $p$, and both it and its complement are open. Connectedness of $M$ forces the complement to be empty. Thus $q\\in O(p)$, giving the required homeomorphism.|$O(p)$ は $p$ を含み、それ自身も補集合も開集合である。$M$ は連結だから補集合は空である。従って $q\\in O(p)$ となり、求める同相写像が存在する。',
      '这就把坐标球内的局部构造推广到了任意两点。|The local construction inside a coordinate ball thus suffices for any two points.|こうして座標球内の局所的な構成から任意の二点についての主張が従う。')
    const result={title,subject,statement,nodes}
    if(review){
      review.correction={
        statement:corrected,
        change:tri('明确要求流形没有边界，保留连通性和任意两点的结论。这样每一点附近都能取完整的欧氏坐标球。|Require the connected manifold to have no boundary. Keep the conclusion for arbitrary points. Every point now has a full Euclidean coordinate ball around it.|連結性と任意の二点に関する結論を保ち、境界がないことを明記する。これで各点の周りにユークリッド空間の座標球を取れる。'),
        nodes,title,subject
      }
      if(boundary==='allowed')return review
      result.review=review
    }
    return result
  }
})()

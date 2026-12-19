// Degree of a linear map restricted to a sphere, with the self-map
// condition stated explicitly. Do not match the normalized map Ax / ||Ax||.
(function(){
  'use strict'

  function matches(value){
    if(typeof value!=='string'||!value.trim()||value.length>4800||value.includes('@'))return false
    let s=value.normalize('NFKC').replace(/\\+(?=\s*\n)/g,'').replace(/\\{2,}/g,'\\')
      .replace(/\\left\.|\\(?:left|right|quad|qquad|displaystyle|big|Big)\b|\\[,;!()[\] ]|\$|\x60/g,'')
      .replace(/\\(?:operatorname|mathrm)\{(deg|det)\}|\\(deg|det)\b/g,'$1$2')
      .replace(/\\(?:to|rightarrow)\b|->/g,'→').replace(/\\subset(?:eq)?\b|⊂/g,'⊆')
      .replace(/\\(?:mathbb|mathbf)\s*\{?([RS])\}?/g,'$1')
      .replace(/\\(?:restriction|vert|rvert)(?![a-zA-Z])|↾|∣/g,'|').replace(/\\_/g,'_')
      .replace(/\s+/g,'').replace(/[。，、,;:]|\.(?!\d)/g,'')
      .replace(/\^\{([MmNn])\}/g,'^$1').replace(/_\{(S\^[MmNn])\}/g,'_$1')
      .replace(/R\^\(([MmNn])\+1\)/g,'R^{$1+1}').replace(/det\(A\)/g,'detA')
    // A pasted draft must itself state both the sphere condition and
    // the equality before the proof. Never adopt its argument as a premise.
    if(s.length>450){
      const marker=s.indexOf('证明')
      if(marker<0||marker>360||/[?？]|请|求证|不用|不使用|不得|禁止|只能用|必须用|要求|证明.*证明|反驳|检验|评价|错误在哪/.test(s))return false
      const claim=s.slice(0,marker)
      return /^设AR\^\{M\+1\}→R\^\{M\+1\}是线性变换/.test(claim)&&
        /(?:A把单位球面S\^M映入自身|A\(S\^M\)⊆S\^M)/.test(claim)&&
        claim.endsWith('deg(A|_S^M)=detA')&&
        /综上.*A\|_S\^M.*映射度等于detA/.test(s.slice(marker))
    }
    if(!/(?:映射度|映照度|写像度|degree|deg\()/i.test(s))return false
    // Keep all occurrences of the dimension consistent.
    const dims=[...s.matchAll(/R\^\{([MmNn])\+1\}|S\^([MmNn])/g)].map(m=>m[1]||m[2])
    if(new Set(dims).size>1)return false
    s=s.replace(/R\^\{[MmNn]\+1\}/g,'@R').replace(/S\^[MmNn]/g,'@S')
      .replace(/A\|_@S/g,'@f').replace(/A\(@S\)[⊆=]@S/g,'@maps')
      .replace(/(?:deg\(@f\)|@f的映射度)(?:=|等于|是|为)detA/g,'@goal')
    if(s==='@goal')return true
    const zh=s.replace(/(?:请|试)?(?:证明|求证)/,'')
      .replace(/^(?:设|令|若|已知|对于?)?/,'')
      .replace(/^(?:正交变换|线性变换|线性映射)(?=限制在|在单位球面)/,'@A')
      .replace(/^A(?:@R→@R)?(?:为|是)?(?:一个|任意)?(?:正交变换|正交线性变换|正交矩阵|线性变换|线性映射)/,'@A')
      .replace(/^(?:@R上的?)?(?:正交变换|正交线性变换|正交矩阵|线性变换|线性映射)A/,'@A')
      .replace(/^(?:@A|A)(?:且)?(?:满足)?(?:@maps|A?(?:把|将)(?:单位)?球面(?:@S)?映入自身)/,'@A')
      .replace(/^(?:@A(?:则)?(?:A的?|其)?|A的?)(?:限制在|在)(?:单位)?球面(?:@S)?上(?:的限制(?:映射)?)?的?(?:映射度|映照度)/,'@degree')
    if(/^(?:(?:@A|@maps)(?:则)?)?@goal$/.test(zh)||/^@degree(?:等于|是|=|为)(?:detA|A的行列式|其?行列式)$/.test(zh))return true
    if(/^@A(?:则)?@f(?:@S→@S)?的映射度(?:等于|为|是|=)(?:detA|A的行列式)$/.test(zh))return true
    const en=s.replace(/(?:please)?(?:prove|show)(?:that)?/i,'')
      .replace(/^(?:let|suppose|assume)?A(?:@R→@R)?(?:be|is)(?:an?)?(?:orthogonal|linear)(?:transformation|map|matrix)?/i,'@A')
    if(/^@A(?:with@maps)?(?:@goal|(?:the)?degreeof@f(?:is|equals|=)detA)$/i.test(en))return true
    return /^A(?:@R→@R)?を(?:直交変換|線形写像|線形変換)とする(?:@mapsのとき)?(?:@goal|@fの写像度がdetAであること)を(?:示せ|証明せよ)$/.test(s)
  }

  const tri=s=>s.split('|')
  window.proveSphereDegree=value=>matches(value)?example():null
  window.proveSphereDegree.example=example
  function example(){
    const title=tri('球面限制映射的度|Degree of a restriction to a sphere|球面への制限写像の写像度')
    const subject=tri('微分拓扑|Differential topology|微分位相幾何学')
    const statement=[
      '设 $A:\\mathbb R^{M+1}\\to\\mathbb R^{M+1}$ 线性。要把限制看成球面自映射，须有 $A(S^M)\\subseteq S^M$。在此前提下证明 $\\deg(A|_{S^M})=\\det A$。',
      'Let $A:\\mathbb R^{M+1}\\to\\mathbb R^{M+1}$ be linear. To restrict it to a self-map of the sphere we require $A(S^M)\\subseteq S^M$. Under this assumption prove $\\deg(A|_{S^M})=\\det A$.',
      '$A:\\mathbb R^{M+1}\\to\\mathbb R^{M+1}$ を線形写像とする。制限を球面の自己写像とみなすために $A(S^M)\\subseteq S^M$ を仮定する。このとき $\\deg(A|_{S^M})=\\det A$ を示せ。'
    ]
    const nodes=[]
    function step(id,type,from,name,latex,text,detail){
      nodes.push({id,type,from,title:tri(name),latex,text:tri(text),detail:detail?tri(detail):''})
    }
    step('sphere','hypothesis',[],'明确陪域|Specify the target|終域を明確にする',
      'f=A\\vert_{S^M}:S^M\\to S^M',
      '假设 $A$ 将单位球面映入自身。任意线性映射都能限制定义域，但只有在此条件下才能把陪域也取为单位球面。|Assume $A$ maps the unit sphere into itself. Every linear map restricts to the sphere as a domain. This assumption lets us use the sphere as the target too.|$A$ は単位球面をその中に写すと仮定する。定義域は常に球面に制限できるが、終域も球面に取るにはこの仮定が必要である。',
      '例如 $A=2I$ 把单位向量送到长度为 $2$ 的向量，无法直接得到球面自映射。|For instance, $A=2I$ sends a unit vector to a vector of length $2$, so this restriction fails to be a self-map.|例えば $A=2I$ は単位ベクトルを長さ $2$ のベクトルに写すため、制限は球面の自己写像にならない。')
    step('norm','deduction',['sphere'],'由单位向量推广到全空间|Extend norm preservation|全空間でノルムを保つ',
      '\\lVert Ax\\rVert=\\lVert x\\rVert',
      '对 $x\\ne0$ 写 $x=\\lVert x\\rVert u$，其中 $u$ 是单位向量。由线性和 $\\lVert Au\\rVert=1$ 得等式。零向量也满足。|For $x\\ne0$ write $x=\\lVert x\\rVert u$ with $u$ a unit vector. Use linearity and $\\lVert Au\\rVert=1$. The equality also holds at zero.|$x\\ne0$ に対して単位ベクトル $u$ を用いて $x=\\lVert x\\rVert u$ と書く。線形性と $\\lVert Au\\rVert=1$ から等式を得る。零でも成立する。')
    step('orthogonal','deduction',['norm'],'保内积与正交性|Preservation of inner products|内積の保存と直交性',
      'A^TA=I,\\qquad \\det A=\\pm1',
      '对 $x+y$ 的范数平方展开，消去两个平方项，得到 $\\langle Ax,Ay\\rangle=\\langle x,y\\rangle$。因此 $A$ 正交，取行列式得 $(\\det A)^2=1$。|Expanding the squared norm of $x+y$ before and after applying $A$ and cancelling the two squares gives $\\langle Ax,Ay\\rangle=\\langle x,y\\rangle$. Thus $A$ is orthogonal and $(\\det A)^2=1$.|$x+y$ のノルムの二乗を $A$ の作用前後で展開し、二つの二乗項を消すと $\\langle Ax,Ay\\rangle=\\langle x,y\\rangle$ を得る。従って $A$ は直交行列で $(\\det A)^2=1$ となる。')
    step('fiber','deduction',['orthogonal'],'每个值恰有一个原像|A single preimage|逆像はただ一点',
      'f^{-1}(\\{y\\})=\\{A^Ty\\}',
      '由 $A^{-1}=A^T$ 且逆也正交，$f$ 是球面的微分同胚。任取 $y\\in S^M$，它是正则值，唯一原像为 $x=A^Ty$。|Since $A^{-1}=A^T$ is also orthogonal, $f$ is a diffeomorphism. Every $y\\in S^M$ is a regular value with exactly one preimage $x=A^Ty$.|$A^{-1}=A^T$ も直交行列なので $f$ は微分同相写像である。任意の $y\\in S^M$ は正則値で、逆像は $x=A^Ty$ のみである。')
    step('boundary','definition',[],'球面的边界定向|Boundary orientation|球面の境界の向き',
      'T_xS^M=x^{\\perp}',
      '当 $M\\ge1$ 时，取外法向在前的约定。切基 $(v_1,\\ldots,v_M)$ 为正向，当且仅当 $(x,v_1,\\ldots,v_M)$ 在环境空间中为正向。|For $M\\ge1$ use the outward-normal-first convention. A tangent basis $(v_1,\\ldots,v_M)$ is positive exactly when $(x,v_1,\\ldots,v_M)$ is positive in the ambient space.|$M\\ge1$ のとき外向き法線を先頭に置く。接基底 $(v_1,\\ldots,v_M)$ が正であることは、周囲の空間で $(x,v_1,\\ldots,v_M)$ が正であることと同値である。')
    step('sign','deduction',['orthogonal','boundary'],'比较两组定向基|Compare orientations|向きの比較',
      '\\det[Ax,Av_1,\\ldots,Av_M]=\\det A\\cdot\\det[x,v_1,\\ldots,v_M]',
      '取 $x$ 处的正向切基。由正交性，$df_x(v_i)=Av_i$ 垂直于 $Ax$。又 $Ax$ 正是像点的外法向，因此切基的定向变化恰好由 $\\det A$ 的符号给出。|Choose a positive tangent basis at $x$. By orthogonality, $df_x(v_i)=Av_i$ is perpendicular to $Ax$. Since $Ax$ is the outward normal at the image, the tangent orientation changes by the sign of $\\det A$.|$x$ で正の接基底を取る。直交性により $df_x(v_i)=Av_i$ は $Ax$ に垂直で、$Ax$ は像での外向き法線である。従って接基底の向きの変化は $\\det A$ の符号と一致する。')
    step('local','deduction',['fiber','sign'],'正则值的带符号计数|Count a regular fiber with signs|正則値の逆像を符号付きで数える',
      '\\deg f=\\sum_{x\\in f^{-1}(y)}\\operatorname{sgn}(df_x)=\\det A',
      '当 $M\\ge1$ 时，映射度等于正则值各原像处的定向符号之和。这里只有一项。保持定向时为 $1$，反转时为 $-1$。|For $M\\ge1$ the degree is the sum of the orientation signs at the preimages of a regular value. There is just one term, $1$ if orientation is preserved and $-1$ if it is reversed.|$M\\ge1$ のとき写像度は正則値の各逆像での向きの符号の和である。ここでは一項だけで、向きを保てば $1$、逆にすれば $-1$ となる。',
      '反射 $D=\\operatorname{diag}(-1,1,\\ldots,1)$ 是线性的。取目标点 $-e_1$，唯一原像为 $e_1$，该处局部度是 $-1$。只需计算这个纤维，无须对整个剖分求和。|The reflection $D=\\operatorname{diag}(-1,1,\\ldots,1)$ is linear. The only preimage of $-e_1$ is $e_1$, with local degree $-1$. Only this fiber enters the count.|鏡映 $D=\\operatorname{diag}(-1,1,\\ldots,1)$ は線形である。$-e_1$ の逆像は $e_1$ だけで、その点での局所写像度は $-1$ である。この逆像だけを数えればよい。')
    step('zero','deduction',['orthogonal'],'零维球面的约定|The zero-dimensional case|零次元の場合',
      '\\widetilde H_0(S^0;\\mathbb Z)=\\mathbb Z\\langle[1]-[-1]\\rangle',
      '若 $M=0$，用约化同调定义映射度。矩阵 $[1]$ 固定两个点，矩阵 $[-1]$ 交换它们，诱导映射分别将生成元乘以 $1$ 和 $-1$。|For $M=0$ use reduced homology. The matrix $[1]$ fixes the two points and $[-1]$ swaps them, so their induced maps multiply the generator by $1$ and $-1$, respectively.|$M=0$ では被約ホモロジーを使う。行列 $[1]$ は二点を固定し、$[-1]$ は交換するため、誘導写像は生成元をそれぞれ $1$ 倍、$-1$ 倍する。')
    step('degree','conclusion',['local','zero'],'映射度等于行列式|The degree equals the determinant|写像度は行列式に等しい',
      '\\deg(A\\vert_{S^M})=\\det A',
      '两种维数情形都得到同一公式。条件 $A(S^M)\\subseteq S^M$ 保证了正交性，因而行列式本身就是定向符号。|The same formula holds in both cases. The self-map condition forces orthogonality, so the determinant itself is the orientation sign.|いずれの場合も同じ公式が成り立つ。自己写像の条件から直交性が従うので、行列式そのものが向きの符号となる。',
      '推广到可逆矩阵 $B$ 时，归一化映射 $x\\mapsto Bx/\\lVert Bx\\rVert$ 的度为 $\\operatorname{sgn}\\det B$。写极分解 $B=QP$，其中 $Q$ 正交，$P$ 正定。将 $P$ 沿 $(1-t)P+tI$ 连续变到 $I$，始终正定。归一化后得到与 $Q$ 的同伦，且 $\\det P>0$。|For invertible $B$, the normalized map $x\\mapsto Bx/\\lVert Bx\\rVert$ has degree $\\operatorname{sgn}\\det B$. In the polar decomposition $B=QP$, $Q$ is orthogonal and $P$ is positive definite. Replacing $P$ by $(1-t)P+tI$ preserves positivity, so normalization gives a homotopy to $Q$. Also $\\det P>0$.|可逆行列 $B$ に対し、正規化写像 $x\\mapsto Bx/\\lVert Bx\\rVert$ の写像度は $\\operatorname{sgn}\\det B$ である。極分解 $B=QP$ で $Q$ は直交行列、$P$ は正定値である。$(1-t)P+tI$ は正定値のままなので、正規化により $Q$ へのホモトピーを得る。さらに $\\det P>0$ である。')
    return {title,subject,statement,nodes}
  }
})()

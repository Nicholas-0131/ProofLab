/* Degree-zero real de Rham cohomology. The parser supplies the space,
   component information and the requested claim, never a proof. */
(function () {
  'use strict'
  window.proveDeRham=function(problem) {
    const data=window.readDeRham(problem)
    if(!data)return null
    const {space:X,kind,count,goal,dimension,implicit}=data
    const D='H^0_{\\mathrm{dR}}'
    const H=D+'('+X+')'
    const discrete=kind==='discrete'
    const infinite=discrete||kind==='infinite'||kind==='punctured'
    const known=kind==='finite'
    const fill=s=>s.replaceAll('@X',X).replaceAll('@H',H)
      .replaceAll('@D',D).replaceAll('@k',String(count))
    const tri=s=>s.split('|').map(fill)
    const nodes=[]
    function add(id,type,from,title,latex,text,detail) {
      nodes.push({id,type,from:from?from.split(' '):[],title:tri(title),latex:fill(latex),text:tri(text),detail:tri(detail)})
    }
    const subject=tri('微分几何|Differential geometry|微分幾何学')
    const intro={
      discrete:implicit&&X==='\\mathbb{Z}'?
        '这里将 $Z$ 理解为带离散拓扑的整数集 $\\mathbb Z$。|Here $Z$ denotes the integers $\\mathbb Z$ with the discrete topology.|ここで $Z$ は離散位相を入れた整数全体 $\\mathbb Z$ を表す。':
        '将 $@X$ 视为无限离散光滑流形。|Regard $@X$ as an infinite discrete smooth manifold.|$@X$ を無限離散な滑らかな多様体とする。',
      punctured:'从实直线去掉所有整数。|Remove the integers from the real line.|実直線から整数をすべて取り除く。',
      infinite:'设光滑流形 $@X$ 有无穷多个连通分支。|Let $@X$ be a smooth manifold with infinitely many connected components.|滑らかな多様体 $@X$ は無限個の連結成分をもつとする。',
      finite:'$@X$ 有 $@k$ 个连通分支。|$@X$ has $@k$ connected components.|$@X$ の連結成分は $@k$ 個である。',
      compact:'设 $@X$ 是紧致光滑流形。|Let $@X$ be a compact smooth manifold.|$@X$ はコンパクトな滑らかな多様体とする。',
      unknown:'设 $@X$ 是光滑流形。|Let $@X$ be a smooth manifold.|$@X$ を滑らかな多様体とする。'
    }[kind]
    if(!intro)return null
    const claim=goal==='infinite'&&infinite?'证明 $@H$ 是无穷维的。|Prove that $@H$ is infinite-dimensional.|$@H$ が無限次元であることを示せ。':
      goal==='infinite'?'判定 $@H$ 是否无穷维。|Is $@H$ infinite-dimensional?|$@H$ は無限次元か。':
      goal==='finite'?'判定 $@H$ 是否有限维。|Is $@H$ finite-dimensional?|$@H$ は有限次元か。':
      goal==='dimension'?'判定 $@H$ 的维数是否为 $@d$。|Does $@H$ have dimension $@d$?|$@H$ の次元は $@d$ か。':
      '求 $@H$ 并讨论其维数。|Compute $@H$ and determine its dimension.|$@H$ とその次元を求めよ。'
    const standardConnected=known&&(X.startsWith('\\mathbb{R}')||X.startsWith('S^'))
    const assumptions=standardConnected?['','','']:tri(intro)
    const statement=tri(claim.replaceAll('@d',String(dimension))).map((s,i)=>assumptions[i]+(assumptions[i]&&i===1?' ':'')+s)
    const title=tri('$@X$ 的零阶德拉姆上同调|Degree-zero de Rham cohomology of $@X$|$@X$ の 0 次ド・ラームコホモロジー')
    if(discrete) {
      add('space','hypothesis','','离散空间|Discrete space|離散空間','\\dim @X=0',intro,
        '每个单点都是开集，可作为到 $\\mathbb R^0$ 的坐标邻域。因此每点的切空间都是零空间。|Each singleton is open and forms a chart to $\\mathbb R^0$. Every tangent space is zero.|各一点集合は開集合で、$\\mathbb R^0$ への座標近傍になる。したがって各点の接空間は零空間である。')
    } else {
      const reason=!standardConnected?'':X.startsWith('S^')?
        (count===2?'零维球面由两个孤立点组成。|The zero-sphere consists of two isolated points. |零次元球面は二つの孤立点からなる。':
        '正维球面上任意两点能用圆弧相连，故球面连通。|Any two points on a positive-dimensional sphere can be joined by a circular arc. |正次元の球面上の任意の二点は円弧で結べるので連結である。'):
        '欧氏空间的任意两点之间都有线段相连，故它连通。|Any two points in Euclidean space are joined by a line segment, so it is connected. |ユークリッド空間の任意の二点は線分で結べるので連結である。'
      const lines=tri(intro)
      const description=reason?tri(reason).map((r,i)=>r+lines[i]).join('|'):intro
      add('space',standardConnected?'theorem':'hypothesis','','连通分支|Connected components|連結成分','I=\\pi_0(@X)',description,
        '用 $I$ 记所有连通分支组成的集合。流形在每一点都有连通的坐标邻域，故每个连通分支都是开集。|Let $I$ index the connected components. Each point has a connected coordinate neighborhood, so every component is open.|連結成分全体を $I$ とする。各点に連結な座標近傍があるので、各連結成分は開集合である。')
    }
    add('degree','definition','','零阶上同调|Cohomology in degree zero|0 次コホモロジー',
      '@H=\\ker d_0',
      '零形式就是光滑实值函数。由于 $\\Omega^{-1}=0$，零阶没有非零恰当形式。|A zero-form is a smooth real function. Since $\\Omega^{-1}=0$, the only exact zero-form is zero.|0 形式は滑らかな実数値関数である。$\\Omega^{-1}=0$ なので、完全な 0 形式は零だけである。',
      '这里 $d_0 f=df$。因此两个闭零形式代表同一个类，当且仅当它们是同一个函数。|Here $d_0 f=df$. Two closed zero-forms represent the same class precisely when they are equal as functions.|ここで $d_0 f=df$。閉 0 形式が同じ類を定めるのは、関数として等しいときに限る。')
    if(discrete) {
      add('closed','deduction','space','每个函数都是闭零形式|All zero-forms are closed|すべての 0 形式は閉形式',
        '\\Omega^1(@X)=0,\\quad df=0',
        '任意函数 $f:@X\\to\\mathbb R$ 在每个单点邻域上都是常值函数，所以光滑且微分为零。|Every function $f:@X\\to\\mathbb R$ is constant on each singleton neighborhood. It is smooth and its differential vanishes.|どの関数 $f:@X\\to\\mathbb R$ も一点近傍で定数となるので、滑らかで微分は零である。',
        '不同点上的函数值互不约束。|Values at distinct points can be chosen independently.|異なる点での値は独立に選べる。')
      add('product','deduction','degree closed','全部实值函数|All real functions|実数値関数全体',
        '@H\\cong\\prod_{n\\in @X}\\mathbb R',
        '对应 $[f]\\mapsto(f(n))_{n\\in @X}$ 是线性双射。|The assignment $[f]\\mapsto(f(n))_{n\\in @X}$ is a linear bijection.|対応 $[f]\\mapsto(f(n))_{n\\in @X}$ は線形全単射である。',
        '这里是直积。普通德拉姆上同调没有紧支撑限制，例如常值函数 $1$ 也在其中。|This is a product. Ordinary de Rham cohomology imposes no compact support condition, so the constant function $1$ also occurs.|ここは直積である。通常のド・ラームコホモロジーでは台をコンパクトに限らず、定数関数 $1$ も含む。')
    } else {
      add('closed','deduction','space','分支上取常值|Constants on components|成分ごとに定数',
        'df=0\\iff f|_{C}=\\mathrm{const.}\\ (\\forall C\\in I)',
        '若 $df=0$，在坐标球内沿线段的导数为零，所以 $f$ 局部常值，在每个连通分支上也就恒定。|If $df=0$, derivatives along line segments in a coordinate ball vanish. Thus $f$ is locally constant and hence constant on each connected component.|$df=0$ なら、座標球の線分に沿った微分は零である。従って $f$ は局所定数で、各連結成分上で一定である。',
        '反之，各分支都是开集，分支上分别取常值的函数光滑且微分为零。|Conversely, components are open, so functions constant on each component are smooth with zero differential.|逆に、各成分は開集合なので、成分ごとに定数である関数は滑らかで微分が零になる。')
      add('product','deduction','degree closed','每个分支一个坐标|One coordinate per component|各成分に一つの座標',
        '@H\\cong\\prod_{C\\in I}\\mathbb R',
        '把每个类送到它在各个分支上的常值组成的族。|Send each class to its family of constant values on the components.|各コホモロジー類を各連結成分上での定数値の族に対応させる。',
        '这是线性双射。各分支的值唯一决定函数，反过来每一族实数都能这样实现。|This is linear and bijective. The values determine the function, and every family of real numbers gives one.|この写像は線形全単射である。各成分の値で関数が決まり、任意の実数族からそのような関数が得られる。')
    }
    const dimensionFormula='\\dim_{\\mathbb R} @H'
    let components='space'
    if(kind==='punctured') {
      add('intervals','deduction','space','数出区间|Count the intervals|区間を数える','C_n=(n,n+1),\\quad n\\in\\mathbb Z',
        '相邻整数之间的开区间恰好是全部连通分支。|The open intervals between successive integers are precisely the components.|隣り合う整数の間の開区間がすべての連結成分である。',
        '每个区间连通，而实线上的连通集不能越过缺失的整数。|Each interval is connected. A connected subset of the line cannot cross a deleted integer.|各区間は連結で、実直線の連結部分集合が除かれた整数をまたぐことはない。')
      components='intervals'
    }
    if(infinite) {
      add('indicators','construction',components,'构造指示函数|Indicator functions|指示関数を作る',
        discrete?'\\delta_n(m)=\\begin{cases}1&m=n\\\\0&m\\ne n\\end{cases}':'e_C(x)=\\begin{cases}1&x\\in C\\\\0&x\\notin C\\end{cases}',
        discrete?'对每个 $n\\in @X$，令 $\\delta_n$ 只在 $n$ 处取值 $1$，其余点取值 $0$。|For every $n\\in @X$, let $\\delta_n$ equal $1$ at $n$ and $0$ elsewhere.|各 $n\\in @X$ に対し $\\delta_n$ を $n$ で $1$、他の点で $0$ とする。':
          '对每个分支 $C$，取它的指示函数 $e_C$。|For each component $C$, take its indicator $e_C$.|各成分 $C$ の指示関数 $e_C$ を取る。',
        '这些函数在各个分支上分别恒定，因而都是闭零形式。|Each is constant on each component, hence a closed zero-form.|どれも各成分上で定数なので、閉 0 形式である。')
      add('independent','deduction','product indicators','逐点检验线性无关|Evaluate one coordinate|各座標で一次独立性を示す',
        discrete?'\\sum_{j=1}^r a_j[\\delta_{n_j}]=0\\implies a_i=0':'\\sum_{j=1}^r a_j[e_{C_j}]=0\\implies a_i=0',
        discrete?'任取互异的 $n_1,\\ldots,n_r$。若这些类的线性组合为零，在 $n_i$ 处取值便得到 $a_i=0$。|Choose distinct $n_1,\\ldots,n_r$. If a linear combination of the classes vanishes, evaluating at $n_i$ gives $a_i=0$.|相異なる $n_1,\\ldots,n_r$ を取る。これらの類の線形結合が零なら、$n_i$ での値から $a_i=0$ を得る。':
          '任取互异的 $C_1,\\ldots,C_r$。若相应类的线性组合为零，在 $C_i$ 中任取一点代入，只有第 $i$ 项可能非零，所以 $a_i=0$。|Choose distinct $C_1,\\ldots,C_r$. If the combination of classes vanishes, evaluation at a point of $C_i$ isolates $a_i$, which must vanish.|相異なる $C_1,\\ldots,C_r$ を取る。類の線形結合が零なら、$C_i$ の一点で評価して $a_i=0$ を得る。',
        '这对每个 $i$ 都成立。因而任意有限子族都线性无关。|This works for each $i$, so every finite subfamily is linearly independent.|すべての $i$ で成り立つので、任意の有限部分族が一次独立である。')
      add('answer','conclusion','independent','无穷维|Infinite dimension|無限次元',dimensionFormula+'=\\infty',
        '存在无穷多个线性无关的上同调类，故 $@H$ 是无穷维实向量空间。|There are infinitely many linearly independent classes, so $@H$ is infinite-dimensional over $\\mathbb R$.|一次独立な類が無限個あるので、$@H$ は実数上無限次元である。',
        '无需证明它们张成整个空间。事实上，有限线性组合无法得到常值函数 $1$。|Spanning is unnecessary. In fact, no finite combination gives the constant function $1$.|空間全体を生成する必要はない。実際、有限線形結合では定数関数 $1$ は表せない。')
    } else if(known) {
      add('answer','conclusion','space product','数出维数|Count the dimensions|次元を数える',dimensionFormula+'=@k',
        '共有 $@k$ 个分支，故 $@H\\cong\\mathbb R^{@k}$。|There are $@k$ components, so $@H\\cong\\mathbb R^{@k}$.|連結成分は $@k$ 個なので $@H\\cong\\mathbb R^{@k}$ となる。',
        '有限多个分支的指示函数构成一组基，各点的函数值由所在分支的系数给出。|The finitely many component indicators form a basis. Each point takes the coefficient for its component.|有限個の成分の指示関数が基底をなし、各点での値はその成分の係数で決まる。')
    } else if(kind==='compact') {
      add('cover','deduction','space','分支开覆盖|Cover by components|連結成分による開被覆',
        '\\#I<\\infty',
        '连通分支构成开覆盖。由紧致性，可取有限子覆盖。|The components form an open cover, so compactness gives a finite subcover.|連結成分による開被覆から、コンパクト性によって有限部分被覆を取れる。',
        '各分支彼此不交，没有任何分支可以省略。|The components are disjoint, so none can be omitted.|成分は互いに交わらないので、一つも省けない。')
      add('answer','conclusion','product cover','有限维|Finite dimension|有限次元',dimensionFormula+'=\\#I<\\infty',
        '每个分支贡献一个独立坐标，分支数有限。|There is one independent coordinate per component, and only finitely many components.|各成分に独立な座標が一つあり、成分の数は有限である。',
        '仅凭紧致性不能指定确切维数。一点和两点组成的离散空间都是紧的，维数分别为 $1$ 和 $2$。|Compactness alone does not give an exact dimension. A point and a discrete pair are both compact, with dimensions $1$ and $2$ in degree zero.|コンパクト性だけでは次元は定まらない。一点と離散二点空間はともにコンパクトで、0 次の次元は $1$ と $2$ である。')
    } else {
      add('finite','deduction','product','有限个分支|Finitely many components|有限個の成分',
        '\\#I=k<\\infty\\implies @H\\cong\\mathbb R^k',
        '若有 $k$ 个分支，则维数恰为 $k$。|With $k$ components, the dimension is exactly $k$.|連結成分が $k$ 個なら次元はちょうど $k$ である。',
        '每个分支上的常值给出一个坐标。例如，非空连通流形的零阶上同调是一维的。|The constant on each component gives one coordinate. For instance a nonempty connected manifold has dimension one in degree zero.|成分ごとの定数が一つの座標となる。例えば空でない連結多様体の 0 次は一次元である。')
      add('many','deduction','product','无穷多个分支|Infinitely many components|無限個の成分',
        'e_C=\\mathbf{1}_C,\\quad C\\in I',
        '若分支无穷多，各分支的指示函数给出无穷多个线性无关的类。|With infinitely many components, the component indicators give infinitely many independent classes.|成分が無限個なら、それぞれの指示関数が無限個の一次独立な類を与える。',
        '在任一有限线性关系中，到对应分支上取值即得该项系数为零。例如整数集取离散拓扑便符合此情形。|In a finite relation, evaluation on a component isolates its coefficient and forces it to vanish. The discrete integers are an example.|有限な一次関係を各成分で評価すれば対応する係数は零になる。離散位相を入れた整数全体がその例である。')
      add('answer','conclusion','finite many','维数判据|Dimension criterion|次元の判定',
        dimensionFormula+'=\\infty\\iff\\#I=\\infty',
        '$@H$ 无穷维当且仅当 $@X$ 有无穷多个连通分支。|$@H$ is infinite-dimensional exactly when $@X$ has infinitely many connected components.|$@H$ が無限次元であることと、$@X$ が無限個の連結成分をもつことは同値である。',
        '题中没有说明分支个数，因此不能断定具体维数。|The number of components was not specified, so no particular dimension follows.|成分数の指定がないので、具体的な次元は決まらない。')
    }
    return {nodes,subject,title,statement}
  }
})()

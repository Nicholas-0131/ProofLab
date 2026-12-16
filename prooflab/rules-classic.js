// Local theorem rules. Match entire statements so a familiar phrase embedded
// in a different problem cannot silently replace the requested conclusion.
(function () {
  'use strict'

  function normalize(problem) {
    return problem.trim().replace(/²/g, '^2').normalize('NFKC').toLowerCase()
      .replace(/^(?:(?:请|请帮我|试|求)?(?:证明一下|证明|证|推导)|(?:please\s+)?(?:show|prove)(?:\s+that)?\b|proof\s+of\b)\s*[:：]?\s*/, '')
      .replace(/[。.!?？！\s]+$/, '')
      .replace(/(?:である)?(?:こと)?を(?:示せ|示しなさい|示してください|証明せよ|証明しなさい|証明してください)$/, '')
      .replace(/\\(?:longrightarrow|rightarrow)/g,'to').replace(/\\[dt]frac/g, '\\frac')
      .replace(/\\(?:left|right|quad|qquad|[!,;:\[\]() ])|\$|\s+/g, '')
      .replace(/[，、]/g, ',').replace(/[–—−‐‑]/g, '-')
      .replace(/\\geq?|>=/g, '≥').replace(/\\leq?|<=/g, '≤')
      .replace(/\^\{([2n]+)\}/g, '^$1').replace(/\\mathbb\{(rp|[rc])\}/g, '$1').replace(/\\mathbb([rc])/g, '$1')
      .replace(/\\operatorname\{div\}/g, 'div').replace(/\\(omega|tau|mu|int|in|to|div)/g, '$1')
      .replace(/[ωτμ∈∫→]/g, c => ({ω:'omega',τ:'tau',μ:'mu','∈':'in','∫':'int','→':'to'})[c])
      .replace(/[.。]$/, '').replace(/poincare/g, 'poincaré').replace(/(证明|求证):/g,'$1')
  }

  // These shorter formulations are aliases for the example with the
  // displayed hypotheses. A negative or extra clause must fail the match.
  const examplePatterns = {
    compact: [
      /^(?:在|任意|任何|每个)?紧致?的?度量空间(?:x|\(x,d\))?上[,的]?(?:任意|任何|每个|一个|所有)?(?:连续的?(?:实值)?|实值连续)函数f?(?:都|总|必|一定|也|均|必定|必然)?(?:是|为)?一致连续(?:的|函数|的函数)?$/,
      /^(?:设|若|已知)?(?:\(x,d\)|x)(?:为|是)(?:一个)?紧致?度量空间[,。.]?(?:且|设)?(?:f[:∶]xtor|f)(?:为|是)?(?:x上(?:的)?)?连续的?(?:实值)?(?:函数)?[,。.]?(?:则|证明|求证)?f(?:在x上)?(?:是|为|必|必定)?一致连续的?$/,
      /^(?:若|设|如果)?(?:函数)?f(?:为|是|在)紧致?度量空间x?上(?:的)?连续(?:实值)?(?:函数)?[,。.]?(?:则|那么|证明|求证)?f(?:在x上)?(?:是|为|必)?一致连续的?$/,
      /^(?:every|any|a|all)?continuous(?:real-?valued)?functions?f?(?:defined)?on(?:a|any|the)?compactmetricspaces?(?:x)?(?:is|are|mustbe)uniformlycontinuous$/,
      /^(?:on(?:a|any)compactmetricspace,?)(?:every|any|a|all)?continuous(?:real-?valued)?functions?(?:is|are)uniformlycontinuous$/,
      /^(?:let|if)(?:x|\(x,d\))(?:be|is)acompactmetricspace(?:and|,|\.)(?:let|if)?f:xtor(?:be|is)?continuous[.,](?:(?:prove|show)(?:that)?|then)?fisuniformlycontinuous$/,
      /^iff(?::xtor)?iscontinuouson(?:a|the)compactmetricspacex?,?(?:then)?fisuniformlycontinuous$/,
      /^(?:the)?heine-?cantor(?:theorem|定理)$/,
      /^(?:海涅|海因)[-·]?康托(?:尔)?定理$/,
      /^コンパクト(?:な)?距離空間x?上(?:で定義された|の)?(?:任意の|すべての)?(?:連続(?:な)?実(?:数)?値関数|実(?:数)?値連続関数|連続関数)f?は(?:必ず|すべて)?一様連続(?:である|だ)?$/
    ],
    linear: [
      /^(?:在)?(?:有限维复(?:向量|线性)空间v?上(?:的)?)?(?:可对角化(?:的)?(?:且|并且|又|,|和)?两两(?:可)?交换|两两(?:可)?交换(?:且|并且|的|,|和)?可对角化)(?:的)?复?(?:线性)?(?:算子族|矩阵族|复矩阵|矩阵)(?:都|必|一定)?(?:可以|可|能|能够)同时对角化$/,
      /^(?:any|a|every)?(?:familyof)?(?:pairwise)?commutingdiagonali[zs]able(?:complexmatrices|(?:linear)?operatorsonafinite-?dimensionalcomplex(?:vector)?space)(?:is|are|canbe)simultaneouslydiagonali[zs](?:able|ed)$/,
      /^(?:any|a|every)?(?:familyof)?diagonali[zs]ablecomplexmatrices(?:that|which)(?:pairwisecommute|commutepairwise|commute)(?:is|are|canbe)simultaneouslydiagonali[zs](?:able|ed)$/,
      /^(?:有限次元複素(?:ベクトル|線形)空間上の)?互いに可換(?:な|で)?対角化可能な(?:複素行列|線形作用素)(?:の族)?は同時(?:に)?対角化(?:可能|できる)(?:である)?$/
    ],
    projective: [
      /^偶数维实射影空间不可定向:rp\^2n,n≥1$/,
      /^(?:正)?偶数维(?:的)?实射影空间(?:rp\^2n)?(?:是)?不(?:可|能)定向(?:的)?(?:,?n≥1)?$/,
      /^(?:n≥1(?:时|のとき)?[,]?)?(?:实射影空间)?rp\^2n(?:是)?不可定向(?:的)?(?:,?n≥1)?$/,
      /^(?:the)?(?:positive)?even-?dimensionalrealprojectivespace(?:rp\^2n)?is(?:non-?orientable|notorientable)$/,
      /^rp\^2nis(?:non-?orientable|notorientable),?(?:for)?n≥1$/,
      /^rp\^2n(?:,?n≥1|\(n≥1\))は(?:向き付け不可能|向き付けられない)(?:である)?$/,
      /^(?:正の)?偶数次元(?:の)?実射影空間(?:rp\^2n)?は(?:向き付け不可能|向き付けられない)(?:である)?$/
    ],
    forms: [
      /^(?:设)?m(?:是|为)光滑流形,omega(?:是|为)闭k-?形式,(?:且)?k(?:≥1|>0)[。,.](?:证明)?对(?:于)?任意pinm,存在与omega(?:上)?同调的闭形式tau,(?:使其|使得它|使得tau|它)?在p的(?:某个|一个)?邻域(?:内|上)恒为(?:零|0)$/,
      /^光滑流形上(?:的)?(?:正次(?:数)?|正阶)闭(?:微分)?形式(?:可|可以)(?:在)?(?:任意|给定)(?:一)?点附近(?:化为|变为)(?:零|0)(?:而|且)?保持(?:上)?同调类不变$/,
      /^光滑流形上(?:的)?(?:任意|每个)?(?:正次(?:数)?|正阶)闭(?:微分)?形式(?:都)?(?:存在|有)(?:一个)?在给定一点(?:的某个邻域内|附近)(?:消失|为零|恒为零)的(?:上同调|同调)代表(?:元)?$/,
      /^(?:every|any|a)closed(?:differential)?formofpositivedegreeonasmoothmanifold(?:is|canbemade)cohomologousto(?:a|one)(?:closed)?(?:form)?(?:that)?vanish(?:es|ing)near(?:any|agiven|each)point$/,
      /^滑らかな多様体上の正次数の閉形式は任意の一点の近傍で消える閉形式と(?:コホモローグ|同じコホモロジー類に属する)$/
    ],
    lie: [
      /^(?:设)?m(?:为|是)紧致无边界定向光滑流形,mu(?:为|是)体积形式,x(?:为|是)满足div_(?:\{mu\}|mu)x=0的光滑向量场[。,.](?:证明:?)?int_mx\(f\)gmu=-int_mfx\(g\)mu$/,
      /^紧致无边界定向光滑流形上(?:的)?(?:无散|散度为零的)光滑向量场的分部积分公式$/,
      /^integrationbypartsfor(?:a)?divergence-?free(?:smooth)?vectorfieldon(?:a)?closedoriented(?:smooth)?manifold$/,
      /^向き付けられた閉多様体上の発散が(?:零|0)の(?:滑らかな)?ベクトル場の部分積分公式$/
    ],
    heat: [
      /^(?:在)?有界光滑区域(?:omega)?上,?(?:(?:利用|用)能量(?:方)?法(?:和|与)(?:poincaré|庞加莱)不等式证明)?(?:满足)?齐次(?:dirichlet|狄利克雷)(?:边界)?条件(?:下|下的|的)热方程(?:经典)?解(?:的)?l\^?2范数(?:呈)?指数衰减$/,
      /^(?:在)?有界光滑区域(?:omega)?上,?(?:满足)?齐次(?:dirichlet|狄利克雷)(?:边界)?条件下(?:的)?热方程(?:经典)?解(?:在|的)l\^?2(?:中|意义下)?指数衰减$/,
      /^(?:the)?(?:l\^?2-?normof(?:the)?solutions?of(?:the)?heat(?:equation)|heat(?:equation)solutions?)withhomogeneousdirichlet(?:boundary)?conditionson(?:a)?boundedsmoothdomain(?:decays?|decreases?)exponentially(?:inl\^?2)?$/,
      /^(?:the)?exponential(?:l\^?2)?decay(?:inl\^?2)?of(?:the)?heat(?:equation)solutions?withhomogeneousdirichlet(?:boundary)?conditionson(?:a)?boundedsmoothdomain$/,
      /^有界(?:な)?滑らかな領域(?:上)?(?:で|における)?斉次ディリクレ(?:境界)?条件(?:下の|を満たす)熱方程式の解のl\^?2ノルムは指数(?:的に)?減衰する$/
    ]
  }

  const tr = text => text.split(/(?<!\\)\|/)
  const node = (id,type,from,title,text,latex,detail) =>
    ({id,type,from:from ? from.split(' ') : [],title:tr(title),text:tr(text),latex,detail:tr(detail)})
  const proof = (title,subject,nodes) => ({title:tr(title),subject:tr(subject),nodes})
  const algebra = '代数|Algebra|代数学'
  const linearAlgebra = '线性代数|Linear algebra|線形代数学'
  const inequalities = '不等式|Inequalities|不等式'

  function pythagoras() {
    return proof('勾股定理|Pythagorean theorem|三平方の定理','欧氏几何|Euclidean geometry|ユークリッド幾何',[
      node('a','hypothesis','','直角三角形|A right triangle|直角三角形',
        '设 $ABC$ 是直角三角形，直角顶点为 $C$，两直角边长为 $a,b$，斜边长为 $c$。|Let $ABC$ be right-angled at $C$ with legs $a,b$ and hypotenuse $c$.|$C$ を直角とする直角三角形 $ABC$ の直角を挟む辺の長さを $a,b$、斜辺の長さを $c$ とする。',
        'BC=a,\\quad CA=b,\\quad AB=c',
        '在欧氏平面中讨论非退化三角形。|Work with a nondegenerate triangle in the Euclidean plane.|ユークリッド平面上の退化していない三角形を考える。'),
      node('b','construction','a','作斜边上的高|Draw the altitude|斜辺に垂線を下ろす',
        '从 $C$ 向 $AB$ 作垂线，垂足记作 $D$。|Drop a perpendicular from $C$ to $AB$, with foot $D$.|$C$ から $AB$ に垂線を下ろし、垂足を $D$ とする。',
        'AD+DB=c',
        '两个底角均为锐角，故 $D$ 位于 $A,B$ 之间。|Both base angles are acute, so $D$ lies between $A$ and $B$.|二つの底角は鋭角なので $D$ は $A,B$ の間にある。'),
      node('c','deduction','a b','比较靠近 A 的三角形|Compare at A|A 側の相似',
        '由两个对应角相等，$\\triangle ACD\\sim\\triangle ABC$。|Two matching angles give $\\triangle ACD\\sim\\triangle ABC$.|二組の角が等しいので $\\triangle ACD\\sim\\triangle ABC$。',
        '\\frac{AD}{AC}=\\frac{AC}{AB}\\quad\\Rightarrow\\quad b^2=c\\cdot AD',
        '两三角形共用角 $A$，且各有一个直角。|They share angle $A$ and each has a right angle.|角 $A$ は共通で、どちらにも直角がある。'),
      node('d','deduction','a b','比较靠近 B 的三角形|Compare at B|B 側の相似',
        '同理，$\\triangle BCD\\sim\\triangle BAC$。|Likewise, $\\triangle BCD\\sim\\triangle BAC$.|同様に $\\triangle BCD\\sim\\triangle BAC$。',
        '\\frac{DB}{BC}=\\frac{BC}{BA}\\quad\\Rightarrow\\quad a^2=c\\cdot DB',
        '两三角形共用角 $B$，且各有一个直角。|They share angle $B$ and each has a right angle.|角 $B$ は共通で、どちらにも直角がある。'),
      node('e','conclusion','b c d','相加得到结论|Add the identities|両式を加える',
        '两条直角边的平方和等于斜边的平方。|The sum of the squares of the legs equals the square of the hypotenuse.|直角を挟む二辺の平方和は斜辺の平方に等しい。',
        'a^2+b^2=c(DB+AD)=c^2',
        '将两式相加，提取公因子 $c$，再代入 $DB+AD=c$。|Add the equations, factor out $c$ and use $DB+AD=c$.|二式を加えて $c$ でくくり、$DB+AD=c$ を代入する。')
    ])
  }

  function primes() {
    return proof('素数有无穷多个|Infinitely many primes|素数の無限性','数论|Number theory|数論',[
      node('a','hypothesis','','任取有限列表|A finite list|有限個の素数',
        '任取有限个素数。|Take any finite list of primes.|有限個の素数を任意に取る。',
        'p_1,\\ldots,p_n',
        '只需找到列表之外的素数。空列表可先加入 $2$。|It suffices to find a prime outside this list. Start with $2$ if the list is empty.|このリストにない素数を見つければよい。空ならまず $2$ を加える。'),
      node('b','construction','a','乘积加一|Add one|積に一を加える',
        '将这些素数相乘后加一。|Add one to the product of the listed primes.|すべての積に一を加える。',
        'N=p_1\\cdots p_n+1>1',
        '这样构造的整数不一定是素数。|This integer need not itself be prime.|この整数自体が素数とは限らない。'),
      node('c','lemma','b','取最小因子|Least divisor|最小の約数',
        '取 $N$ 大于一的最小正因子 $q$，它必为素数。|The least divisor $q>1$ of $N$ is prime.|$N$ の $1$ より大きい最小の約数 $q$ は素数である。',
        'q\\mid N',
        '若它是合数，则有更小的大于一的因子也整除 $N$，矛盾。|A proper factor larger than one would divide $N$ and contradict minimality.|合成数なら $1$ より大きく $q$ より小さい約数が $N$ を割り、最小性に反する。'),
      node('d','deduction','b','各余数均为一|Remainder one|余りは一',
        '列表中的素数都不能整除 $N$。|None of the listed primes divides $N$.|リスト中のどの素数も $N$ を割り切らない。',
        'N\\equiv1\\pmod{p_i}',
        '每个 $p_i$ 都整除乘积，却不能整除一。|Each $p_i$ divides the product, but none divides one.|各 $p_i$ は積を割るが、$1$ は割らない。'),
      node('g','conclusion','a c d','列表之外|A new prime|新しい素数',
        '任意有限列表都遗漏素数，故素数有无穷多个。|Every finite list misses a prime. Hence there are infinitely many primes.|どの有限リストにも入らない素数がある。よって素数は無限に存在する。',
        'q\\notin\\{p_1,\\ldots,p_n\\}',
        '素因子 $q$ 整除 $N$，而所列的每个素数都不整除 $N$。|The prime $q$ divides $N$, unlike each listed prime.|素数 $q$ は $N$ を割るため、どの $p_i$ とも異なる。')
    ])
  }

  function finiteDomain() {
    return proof('有限整环是域|Every finite integral domain is a field|有限整域は体である',algebra,[
      node('a','hypothesis','','有限整环|Finite domain|有限整域',
        '设 $R$ 是有限整环，任取非零元 $a$。|Let $R$ be a finite integral domain and take any nonzero $a$.|有限整域 $R$ の零でない元 $a$ を任意に取る。',
        'a\\in R\\setminus\\{0\\}',
        '整环是无零因子的含幺交换环，且 $1\\ne0$。|An integral domain is a commutative ring with $1\\ne0$ and no zero divisors.|整域は零因子を持たず、$1\\ne0$ を満たす可換単位環である。'),
      node('b','construction','a','乘法映射|Multiplication map|乗法写像',
        '在 $R$ 上定义左乘 $a$ 的映射。|Define multiplication by $a$ on $R$.|$R$ 上で $a$ を掛ける写像を定める。',
        'T:R\\to R,\\quad x\\mapsto ax',
        '乘法封闭保证像仍在 $R$ 中。|Closure under multiplication ensures the image lies in $R$.|積に関して閉じているので、像は $R$ に含まれる。'),
      node('c','deduction','a b','消去律|Cancellation|消去則',
        '若 $T(x)=T(y)$，则 $a(x-y)=0$，故 $x=y$。|If $T(x)=T(y)$ then $a(x-y)=0$, so $x=y$.|$T(x)=T(y)$ なら $a(x-y)=0$ より $x=y$ である。',
        'ax=ay\\Rightarrow x=y',
        '由 $a\\ne0$ 及无零因子性得 $x-y=0$，因此 $T$ 单射。|Since $a\\ne0$ and there are no zero divisors, $x-y=0$. This gives injectivity.|$a\\ne0$ で零因子がないから $x-y=0$ となり、$T$ は単射である。'),
      node('d','lemma','a c','有限集上满射|Surjectivity|全射性',
        '有限集到自身的单射是满射。|An injective self-map of a finite set is surjective.|有限集合から自身への単射は全射である。',
        'T(R)=R',
        '像与有限集合 $R$ 等势，所以不能是真子集。|The image has as many elements as $R$, so it cannot be a proper subset.|像の元の個数は $R$ と等しく、真部分集合になり得ない。'),
      node('g','conclusion','a d','取一的原像|Preimage of one|単位元の逆像',
        '存在 $b\\in R$ 使 $ab=1$。任意非零元都有逆元，所以 $R$ 为域。|Some $b\\in R$ satisfies $ab=1$. Every nonzero element is invertible, so $R$ is a field.|$ab=1$ となる $b\\in R$ がある。零でない元はすべて可逆なので $R$ は体である。',
        'ab=ba=1',
        '满射性给出 $T(b)=1$。交换性保证它也是左逆。|Surjectivity gives $T(b)=1$. Commutativity gives the left inverse as well.|全射性により $T(b)=1$ となる。可換性から左逆元にもなる。')
    ])
  }

  function square() {
    return proof('和的平方下界|A bound on the squared sum|和の二乗の下界',inequalities,[
      node('a','hypothesis','','两个实数|Two real numbers|二つの実数',
        '任取两个实数。|Take two arbitrary real numbers.|実数を二つ任意に取る。',
        'a,b\\in\\mathbb R',
        '本证明对负数也成立。|Negative inputs are allowed as well.|負の数の場合も含める。'),
      node('b','construction','a','两边作差|Take the difference|両辺の差',
        '计算左边减去右边。|Subtract the right side from the left.|左辺から右辺を引く。',
        'D=(a+b)^2-4ab',
        '证明原不等式等价于证明 $D\\ge0$。|It suffices to show $D\\ge0$.|$D\\ge0$ を示せばよい。'),
      node('c','deduction','b','配成平方|Complete the square|平方完成',
        '展开后合并交叉项，得到差的平方。|Expand and combine the cross terms to get a square.|展開して交差項をまとめると差の二乗になる。',
        'D=a^2-2ab+b^2=(a-b)^2',
        '中间项为 $2ab-4ab=-2ab$。|The middle term is $2ab-4ab=-2ab$.|交差項は $2ab-4ab=-2ab$ である。'),
      node('g','conclusion','a c','平方非负|Nonnegative square|二乗は非負',
        '实数的平方非负，故所求不等式成立。|A real square is nonnegative, giving the bound.|実数の二乗は非負だから不等式が成り立つ。',
        '(a+b)^2\\ge 4ab',
        '等号成立当且仅当 $a=b$。|Equality holds exactly when $a=b$.|等号成立は $a=b$ のときに限る。')
    ])
  }

  function pairMeans() {
    return proof('二元均值不等式|AM–GM for two numbers|二数の相加相乗平均',inequalities,[
      node('a','hypothesis','','非负实数|Nonnegative inputs|非負実数',
        '取两个非负实数。|Take two nonnegative real numbers.|二つの非負実数を取る。',
        'a,b\\ge0',
        '非负性保证实数平方根存在。|Nonnegativity ensures that real square roots exist.|非負なので実数の平方根が存在する。'),
      node('b','construction','a','取平方根|Take square roots|平方根を取る',
        '记两个非负平方根为 $u,v$。|Call the nonnegative roots $u,v$.|それぞれの非負の平方根を $u,v$ とする。',
        'u=\\sqrt a,\\quad v=\\sqrt b',
        '二者乘积非负，且 $(uv)^2=ab$，故 $uv=\\sqrt{ab}$。|Their product is nonnegative and $(uv)^2=ab$, so $uv=\\sqrt{ab}$.|積は非負で $(uv)^2=ab$ だから $uv=\\sqrt{ab}$ である。'),
      node('c','deduction','b','差的平方|Square the difference|差の二乗',
        '差的平方非负。|The squared difference is nonnegative.|差の二乗は非負である。',
        '0\\le(u-v)^2=u^2+v^2-2uv',
        '等号成立当且仅当 $u=v$。|Equality holds exactly when $u=v$.|等号成立は $u=v$ のときに限る。'),
      node('d','deduction','b c','还原变量|Substitute back|元の変数に戻す',
        '将乘积项移到左侧并代回原变量。|Move the product term to the left and substitute the original inputs.|積の項を左辺に移し、元の変数に戻す。',
        '2\\sqrt{ab}\\le a+b',
        '这里使用 $u^2=a$ 与 $v^2=b$。|Use $u^2=a$ and $v^2=b$.|$u^2=a$ と $v^2=b$ を使う。'),
      node('g','conclusion','c d','比较两种均值|Compare the means|平均の比較',
        '除以二，算术平均不小于几何平均。|Divide by two to compare the arithmetic and geometric means.|両辺を二で割ると相加平均は相乗平均以上になる。',
        '\\frac{a+b}{2}\\ge\\sqrt{ab}',
        '等号成立当且仅当 $a=b$。|Equality holds exactly when $a=b$.|等号成立は $a=b$ のときに限る。')
    ])
  }

  function amgm() {
    return proof('算术平均与几何平均|The AM–GM inequality|相加相乗平均の不等式',inequalities,[
      node('a','hypothesis','','非负实数|Nonnegative inputs|非負実数',
        '取 $n\\ge1$ 个非负实数，记算术平均为 $A$。|Take $n\\ge1$ nonnegative reals with mean $A$.|$n\\ge1$ 個の非負実数の相加平均を $A$ とする。',
        'A=\\frac1n\\sum_{i=1}^n x_i',
        '若有零项，则积为零而均值非负。以下只需处理各项为正的情形。|A zero entry makes the product zero, so only positive entries remain to be considered.|零の項があれば積は零である。あとは正の項だけを考えればよい。'),
      node('b','theorem','','对数估计|Logarithm bound|対数の評価',
        '对任意 $t>0$，对数不超过其在一处的切线。|For $t>0$, the logarithm lies below its tangent at one.|$t>0$ で対数関数は $1$ における接線を超えない。',
        '\\log t\\le t-1',
        '$t-1-\\log t$ 的导数为 $1-1/t$，先负后正，故在一处取得最小值零。|The derivative of $t-1-\\log t$ is $1-1/t$, negative below one and positive above it. The minimum is zero at one.|$t-1-\\log t$ の導関数は $1-1/t$ で、$1$ の前後で負から正に変わる。最小値は零である。'),
      node('c','construction','a','按均值归一化|Normalize by the mean|平均で割る',
        '当各项为正时，令 $t_i=x_i/A$。|For positive inputs set $t_i=x_i/A$.|各項が正なら $t_i=x_i/A$ と置く。',
        '\\sum_{i=1}^n t_i=n',
        '所有项的和是 $nA$，且 $A>0$。|The sum is $nA$ and $A>0$.|各項の和は $nA$ で $A>0$ である。'),
      node('d','deduction','b c','求和|Sum the bounds|総和を取る',
        '对每个 $t_i$ 使用对数估计后求和。|Sum the logarithm bounds for all $t_i$.|各 $t_i$ に対する対数の評価を足す。',
        '\\log\\prod_i t_i\\le\\sum_i(t_i-1)=0',
        '由对数的乘法公式，左侧是所有对数的和。|The logarithm of a product equals the sum of the logarithms.|積の対数は対数の和に等しい。'),
      node('g','conclusion','a d','还原均值|Recover the means|平均の比較',
        '取指数得到 $\\prod_i x_i\\le A^n$，再开 $n$ 次方。|Exponentiate to obtain $\\prod_i x_i\\le A^n$, then take the $n$th root.|指数を取って $\\prod_i x_i\\le A^n$ を得て、両辺の $n$ 乗根を取る。',
        '\\frac{x_1+\\cdots+x_n}n\\ge\\sqrt[n]{x_1\\cdots x_n}',
        '等号恰在所有项相等时成立。两项时即 $(a+b)/2\\ge\\sqrt{ab}$。|Equality holds exactly for equal entries. For two terms this gives $(a+b)/2\\ge\\sqrt{ab}$.|等号成立は全項が等しいときに限る。二項では $(a+b)/2\\ge\\sqrt{ab}$ となる。')
    ])
  }

  function cauchy() {
    return proof('柯西–施瓦茨不等式|Cauchy–Schwarz inequality|コーシー・シュワルツの不等式',linearAlgebra,[
      node('a','hypothesis','','内积空间|Inner product space|内積空間',
        '取实或复内积空间的两个向量，约定内积对第一项线性。|Take vectors in a real or complex inner product space, with linearity in the first argument.|実または複素内積空間で二つのベクトルを取る。内積は第一変数について線形とする。',
        'x,y\\in V',
        '若 $y=0$，两边都为零。以下设 $y\\ne0$。|If $y=0$ both sides vanish. Otherwise $y\\ne0$.|$y=0$ なら両辺は零である。以下 $y\\ne0$ とする。'),
      node('b','construction','a','减去投影|Subtract a projection|射影を引く',
        '设 $z=x-cy$，选取系数使余项与 $y$ 正交。|Write $z=x-cy$ and choose $c$ to make the remainder orthogonal to $y$.|$z=x-cy$ とし、残りが $y$ と直交するように $c$ を選ぶ。',
        'c=\\frac{\\langle x,y\\rangle}{\\|y\\|^2}',
        '由 $y\\ne0$ 可知分母严格为正。|The denominator is positive since $y\\ne0$.|$y\\ne0$ なので分母は正である。'),
      node('c','deduction','b','验证正交|Orthogonality|直交性',
        '根据线性，内积为零。|By linearity, the inner product vanishes.|線形性より内積は零になる。',
        '\\langle z,y\\rangle=\\langle x,y\\rangle-c\\|y\\|^2=0',
        '代入 $c$ 后两项相消，故 $z$ 也正交于 $cy$。|Substitution cancels the terms, so $z$ is also orthogonal to $cy$.|$c$ を代入すると二項が打ち消し合う。よって $z$ は $cy$ とも直交する。'),
      node('d','lemma','b c','勾股恒等式|Pythagorean identity|三平方の定理',
        '展开 $x=z+cy$ 的范数平方，交叉项均为零。|Expand the squared norm of $x=z+cy$. The cross terms vanish.|$x=z+cy$ のノルムの二乗を展開すると交差項が消える。',
        '\\|x\\|^2=\\|z\\|^2+|c|^2\\|y\\|^2',
        '右边第一项非负，去掉它得到下界。|Dropping the nonnegative first term gives a lower bound.|右辺の非負な第一項を除くと下界が得られる。'),
      node('g','conclusion','a b d','代回系数|Substitute back|係数を戻す',
        '代回 $c$，乘以 $\\|y\\|^2$ 后开平方。|Substitute $c$, multiply by $\\|y\\|^2$ and take square roots.|$c$ を戻して $\\|y\\|^2$ を掛け、平方根を取る。',
        '|\\langle x,y\\rangle|\\le\\|x\\|\\|y\\|',
        '等号当且仅当两向量线性相关。|Equality holds exactly for linearly dependent vectors.|等号成立は二つのベクトルが一次従属のときに限る。')
    ])
  }

  function spectral() {
    return proof('实对称矩阵的正交对角化|Orthogonal diagonalization|実対称行列の直交対角化',linearAlgebra,[
      node('a','hypothesis','','实对称矩阵|Real symmetric matrix|実対称行列',
        '对实对称矩阵的阶数 $n$ 归纳。一阶情形显然，设 $n>1$。|Induct on the size $n$ of a real symmetric matrix. The case $n=1$ is immediate. Take $n>1$.|実対称行列の次数 $n$ に関する帰納法を使う。一次は明らかなので $n>1$ とする。',
        'A=A^{\\mathsf T}\\in\\mathbb R^{n\\times n}',
        '只需构造一组由特征向量组成的标准正交基。|We seek an orthonormal basis of eigenvectors.|固有ベクトルからなる正規直交基底を求めればよい。'),
      node('b','construction','a','球面极大值|Sphere maximum|球面上の最大値',
        '在单位球面上取二次型的极大点 $v$。|Maximize the quadratic form on the unit sphere at $v$.|単位球面上で二次形式が最大となる点 $v$ を取る。',
        'v^TAv=\\max_{\\|x\\|=1}x^TAx',
        '有限维单位球面紧致，二次型连续，故最大值可达。|The sphere is compact in finite dimensions and the quadratic form continuous, so a maximum exists.|有限次元の単位球面はコンパクトで二次形式は連続なので、最大値が存在する。'),
      node('c','deduction','a b','得到特征向量|An eigenvector|固有ベクトル',
        '约束 $x^Tx=1$ 的梯度在球面上非零。由拉格朗日乘数法，$2Av=2\\lambda v$。|The constraint $x^Tx=1$ has nonzero gradient on the sphere. Lagrange multipliers give $2Av=2\\lambda v$.|制約 $x^Tx=1$ の勾配は球面で零でない。ラグランジュの未定乗数法により $2Av=2\\lambda v$ を得る。',
        'Av=\\lambda v',
        '对称性给出二次型梯度 $(A+A^T)x=2Ax$。|Symmetry gives the gradient $(A+A^T)x=2Ax$.|対称性より二次形式の勾配は $(A+A^T)x=2Ax$ である。'),
      node('d','lemma','a c','正交补不变|Invariant complement|直交補空間の不変性',
        '对 $w\\perp v$ 有 $v^TAw=(Av)^Tw=\\lambda v^Tw=0$。|If $w\\perp v$ then $v^TAw=(Av)^Tw=\\lambda v^Tw=0$.|$w\\perp v$ なら $v^TAw=(Av)^Tw=\\lambda v^Tw=0$ となる。',
        'A(v^\\perp)\\subseteq v^\\perp',
        '因此可以把算子限制在正交补上，且它在任一标准正交基下仍是对称的。|The restriction to this complement is symmetric in any orthonormal basis.|ゆえに直交補空間に制限でき、その行列は任意の正規直交基底で対称である。'),
      node('e','deduction','a d','应用归纳假设|Apply induction|帰納法を適用',
        '在 $v^\\perp$ 上取标准正交特征基，再添加 $v$。|Choose an orthonormal eigenbasis of $v^\\perp$ and adjoin $v$.|$v^\\perp$ の正規直交固有基底を取り、$v$ を加える。',
        '\\dim v^\\perp=n-1',
        '归纳假设适用于这个低一维的实对称限制。|The symmetric restriction has smaller dimension, so induction applies.|実対称な制限の次元は一つ小さいので帰納法の仮定を使える。'),
      node('g','conclusion','c e','组成正交矩阵|Assemble the basis|直交行列を作る',
        '将这些单位特征向量作为 $Q$ 的列，便得到正交对角化。|Using these unit eigenvectors as the columns of $Q$ gives an orthogonal diagonalization.|これらの単位固有ベクトルを列とする $Q$ により直交対角化が得られる。',
        'Q^TAQ=\\operatorname{diag}(\\lambda_i)',
        '逐列可得 $AQ=QD$，其中 $D$ 为特征值对角阵，再左乘 $Q^T$。|Column by column, $AQ=QD$ with eigenvalues on the diagonal of $D$. Multiply by $Q^T$ on the left.|各列の関係から固有値を並べた対角行列 $D$ について $AQ=QD$ となる。左から $Q^T$ を掛ける。')
    ])
  }

  const rules = [
    [pythagoras,/^(?:勾股定理|毕达哥拉斯定理|(?:the)?pythagor(?:ean|as['’]?s?)theorem|三平方の定理|ピタゴラスの定理)$/],
    [primes,
      /^(?:(?:质数|素数)(?:的个数|的数量)?(?:是|有|为|共有|存在|集合是)?(?:无穷|无限)(?:多个|多|个|集)?的?|(?:有|存在)(?:无穷|无限)多(?:个|的|个的)?(?:素数|质数))$/,
      /^(?:there(?:are|exist)infinitelymanyprime(?:numbers|s)|(?:the)?(?:setof)?prime(?:numbers|s)(?:is|are)infinite|(?:the)?infinitudeofprime(?:numbers|s)|(?:the)?numberofprime(?:numbers|s)isinfinite)$/,
      /^素数(?:が|は|の)?(?:無限(?:個|に|性)?)(?:ある|存在する|あること)?$/,
      /^無限個の素数が(?:ある|存在する)$/],
    [finiteDomain,
      /^(?:任意|任何|每个|每一个|所有)?(?:的)?有限(?:的)?整(?:环|域)(?:一定|必定|必|都|均)?(?:是|为)(?:一?个)?域$/,
      /^(?:设|若|已知)r(?:是|为)(?:一个)?有限整环[,。.](?:则|证明|求证)?r(?:是|为)(?:一个)?域$/,
      /^(?:(?:every|any|a)?finiteintegraldomainis(?:a)?field|allfiniteintegraldomainsarefields)$/,
      /^(?:任意の|すべての)?有限整域は(?:必ず)?体(?:である|になる)?$/],
    [spectral,
      /^(?:任意|任何|每个|每一个|所有)?(?:的)?(?:实对称矩阵|实对称方阵|对称实矩阵)(?:都|均|一定|必定|必)?(?:可以|能|可|能够)(?:被|用正交矩阵)?(?:正交|正交相似)?对角化$/,
      /^(?:设|若|已知)a(?:是|为)(?:一个)?(?:n阶)?实对称矩阵[,。.](?:则|证明|求证)?a(?:可以|能|可|能够)正交对角化$/,
      /^(?:every|any|a|all)?real-?symmetricmatri(?:x|ces)(?:is|are|canbe)orthogonallydiagonali[zs](?:able|ed)$/,
      /^(?:任意の|すべての)?実対称行列(?:は|を)(?:直交行列で|直交行列により|直交行列によって|直交)対角化(?:できる|可能)(?:である)?$/],
    [cauchy,
      /^(?:(?:实|复)?内积空间(?:上|中)的?)?(?:柯西(?:[-·]?(?:施瓦茨|施瓦兹|施瓦尔茨|施瓦茲|许瓦兹|舒瓦茨))?|cauchy-?schwart?z)(?:的)?不等式$/,
      /^(?:the)?cauchy-?(?:schwarz|schwartz)(?:inequality)?(?:in(?:an?|any)?(?:real|complex)?inner-?productspace)?$/,
      /^(?:コーシー|コーシ)(?:[・-]?シュワルツ)?の不等式$/],
    [square,
      /^(?:(?:(?:设|已知|若|对于?|任意|任取)?(?:a,?b|a和b)(?:(?:为|是|均为|都是)(?:任意)?实数|inr)|(?:对于?|任意|任取)?实数a,b|forall(?:real)?a,b(?:inr)?|∀a,binr|任意の実数a,bについて)[,。.](?:证明|则|有)?)?(?:\(a\+b\)\^2≥4ab|4ab≤\(a\+b\)\^2)$/],
    [pairMeans,
      /^(?:二元|二项|两数|两个非负实数的|两个正数的)(?:均值|基本|算术平均(?:数|值)?(?:与|-|和)?几何平均(?:数|值)?|am-?gm)(?:不等式)?$/,
      /^(?:the)?(?:two-?(?:variable|term))am-?gm(?:inequality)?$/,
      /^(?:设|若|已知|对于?|任意|for(?:all)?|let|if|任意の)?(?:a,b(?:(?:为|是|均为|都是)(?:非负|正)(?:实)?数|[≥>]0)|(?:非负|正)(?:实)?数a,b|(?:positive|nonnegative)(?:real)?a,b|(?:非負の|正の)実数a,b)(?:について|に対して)?[,。.](?:证明|则|有|show|prove|then)?(?:(?:\(a\+b\)\/2|\\frac\{a\+b\}(?:\{2\}|2))≥|a\+b≥2)(?:\\sqrt\{ab\}|√\(ab\)|sqrt\(ab\))$/],
    [amgm,
      /^(?:(?:n元|一般)?(?:均值|基本|算术平均(?:数|值)?(?:与|-|和)?几何平均(?:数|值)?|am-?gm)不等式|算术平均(?:数|值)?(?:大于等于|不小于|≥)几何平均(?:数|值)?)$/,
      /^(?:the)?(?:am-?gm|arithmetic(?:mean)?-?geometricmean)(?:inequality)?$/,
      /^(?:相加(?:平均)?[・-]?相乗平均|算術平均と幾何平均|am-?gm)の不等式$/]
  ]

  window.proveClassic = function (problem) {
    if (typeof problem !== 'string' || !problem.trim() || problem.length > 2500) return null
    const input = normalize(problem)
    for (const example of window.ProofExamples || []) {
      if (example.problem.some(p => normalize(p) === input)) return {example:example.id}
    }
    for (const [example, patterns] of Object.entries(examplePatterns)) {
      if (patterns.some(p => p.test(input))) return {example}
    }
    for (const [generate,...patterns] of rules) {
      if (patterns.some(p => p.test(input))) return generate()
    }
    return null
  }
})()

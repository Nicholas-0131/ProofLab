/* All derivations run in the page. Each solver must match the entire claim,
   then produce a proof with one reachable conclusion or an explicit witness. */
(function () {
  'use strict'
  const C=window.ProofCore
  function checked(nodes) {
    const ordered=C.order(nodes)
    const goals=ordered.filter(n=>n.type==='conclusion')
    if(goals.length!==1||ordered.some(n=>n.type==='goal')||C.audit(ordered,goals[0].id).size!==ordered.length||
      [...C.audit(ordered).values()].some(Boolean))throw Error('incomplete')
    return ordered
  }

  const samples=[
    [['德拉姆上同调','De Rham cohomology','ド・ラームコホモロジー'],
     ['证明 $H^0_{\\mathrm{dR}}(\\mathbb{Z})$ 是无穷维的。','Prove that $H^0_{\\mathrm{dR}}(\\mathbb{Z})$ is infinite-dimensional.','$H^0_{\\mathrm{dR}}(\\mathbb{Z})$ が無限次元であることを示せ。']],
    [['拓扑流形','Topological manifolds','位相多様体'],
     ['设 $M$ 是连通的无边界拓扑流形。对任意两点 $p,q\\in M$，证明存在同胚 $f:M\\to M$ 使得 $f(p)=q$。','Let $M$ be a connected topological manifold without boundary. For any $p,q\\in M$, prove that there is a homeomorphism $f:M\\to M$ with $f(p)=q$.','境界のない連結な位相多様体 $M$ の任意の二点 $p,q$ に対し、$f(p)=q$ を満たす同相写像 $f:M\\to M$ が存在することを示せ。']],
    [['矩阵求逆','Matrix inverses','逆行列'],
     ['设 $A,B$ 是同阶可逆方阵。证明 $AB$ 可逆，并求其逆矩阵。','Let $A,B$ be invertible matrices of the same size. Prove that $AB$ is invertible and find its inverse.','$A,B$ を同じ次数の正則行列とする。$AB$ が正則であることを示し、その逆行列を求めよ。']],
    [['多项式恒等式','Polynomial identities','多項式の恒等式'],
     ['证明 $(x+y)^3=x^3+3x^2y+3xy^2+y^3$','Prove $(x+y)^3=x^3+3x^2y+3xy^2+y^3$','$(x+y)^3=x^3+3x^2y+3xy^2+y^3$ を証明せよ']],
    [['二次不等式','Quadratic inequalities','二次不等式'],
     ['证明 $4x^2+9y^2\\ge 12xy$','Prove $4x^2+9y^2\\ge 12xy$','$4x^2+9y^2\\ge 12xy$ を示せ']],
    [['数论','Number theory','整数論'],
     ['证明 √13 是无理数','Prove that √13 is irrational','√13 が無理数であることを示せ']],
    [['命题逻辑','Propositional logic','命題論理'],
     ['证明 (P→Q)↔(¬Q→¬P)','Prove (P→Q)↔(¬Q→¬P)','(P→Q)↔(¬Q→¬P) を証明せよ']],
    [['集合运算','Set operations','集合の演算'],
     ['证明 A∩(B∪C)=(A∩B)∪(A∩C)','Prove A∩(B∪C)=(A∩B)∪(A∩C)','A∩(B∪C)=(A∩B)∪(A∩C) を示せ']],
    [['实分析','Real analysis','実解析'],
     ['证明每个紧致度量空间都是完备的。','Prove that every compact metric space is complete.','コンパクト距離空間は完備であることを示せ。']],
    [['欧氏几何','Euclidean geometry','ユークリッド幾何'],
     ['证明勾股定理','Prove the Pythagorean theorem.','三平方の定理を証明せよ。']],
    [['抽象代数','Abstract algebra','抽象代数'],
     ['证明有限整环是域','Prove that every finite integral domain is a field.','有限整域は体であることを示せ。']]
  ]
  function restricted(prefs) {
    return Boolean(prefs.ban?.trim()||prefs.allow?.trim()||Number(prefs.style)||Number(prefs.coords))
  }
  function local(problem,given='',prefs={}) {
    if(typeof problem!=='string'||!problem.trim()||restricted(prefs))return null
    const hypotheses=given.trim()
    if(!hypotheses) {
      const ex=window.ProofExamples.find(x=>[...x.title,...x.problem].includes(problem))
      if(ex)return {example:ex.id}
    }
    // When the optional field is used, only try statements containing every
    // assumption. A proof of an unrelated or weaker claim is never substituted.
    const requests=hypotheses
      ? ['。',', ','. '].map(sep=>hypotheses.replace(/[.。,，]+$/,'')+sep+problem)
      : [problem]
    for(const request of requests) {
      for(const solve of [window.proveSphereDegree,window.proveDeRham,window.proveManifold,window.proveIntegral,window.proveMatrix,window.proveLogic,window.proveSets,window.proveAlgebra,window.proveAnalysis,
        window.proveIdentity,window.proveQuadratic,window.proveClassic,window.proveGroup]) {
        if(!solve)continue
        const result=solve(request)
        if(!result)continue
        if(result.example||result.counterexample)return result
        return {...result,nodes:checked(result.nodes),source:'rules'}
      }
    }
    return null
  }
  window.ProofSolver={local,checked,samples,restricted}
})()

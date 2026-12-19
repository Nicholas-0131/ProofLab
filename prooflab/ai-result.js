// Treat model output as data. Only copy fields belonging to a proof step.
(function () {
  'use strict'
  const C = window.ProofCore
  const limit = 30
  function check(ok, reason = 'invalid') {
    if (!ok) throw Error(reason)
  }

  // Math is exported verbatim to TeX. KaTeX's trust setting alone does not
  // prevent macro definitions, or commands with different meanings in TeX.
  const commands = new Set((
    'alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa varkappa lambda mu nu xi omicron pi varpi rho varrho sigma varsigma tau upsilon phi varphi chi psi omega ' +
    'Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega ' +
    'frac dfrac tfrac cfrac sqrt binom dbinom tbinom sum prod coprod int iint iiint oint limits nolimits substack ' +
    'sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh coth log ln lg exp arg deg dim ker hom det gcd Pr lim limsup liminf sup inf max min ' +
    'infty partial nabla pm mp times div cdot cdots dots ldots vdots ddots circ ast star bullet oplus otimes odot ominus oslash bigoplus bigotimes bigodot ' +
    'le leq leqslant ge geq geqslant lt gt ne neq equiv approx sim simeq cong asymp propto ll gg prec succ preceq succeq parallel perp mid nmid not ' +
    'in notin ni subset supset subseteq supseteq subsetneq supsetneq nsubseteq nsupseteq emptyset varnothing cap cup bigcap bigcup sqcup sqcap setminus smallsetminus uplus biguplus ' +
    'forall exists nexists neg lnot land lor wedge vee bigwedge bigvee top bot implies iff impliedby therefore because vdash models ' +
    'to gets mapsto longmapsto rightarrow leftarrow leftrightarrow Rightarrow Leftarrow Leftrightarrow longrightarrow longleftarrow longleftrightarrow Longrightarrow Longleftarrow Longleftrightarrow uparrow downarrow nearrow searrow hookrightarrow twoheadrightarrow xrightarrow xleftarrow ' +
    'mathbb mathcal mathfrak mathrm mathsf mathit mathtt mathbf mathnormal mathop mathbin mathrel boldsymbol operatorname text textbf textit textrm textsf texttt mbox ' +
    'left right middle big Big bigg Bigg bigl Bigl biggl Biggl bigr Bigr biggr Biggr langle rangle lvert rvert vert Vert lVert rVert lceil rceil lfloor rfloor lbrace rbrace backslash ' +
    'quad qquad thinspace medspace thickspace displaystyle textstyle scriptstyle scriptscriptstyle boxed overset underset stackrel overbrace underbrace overline underline bar hat widehat vec tilde widetilde dot ddot check breve acute grave overrightarrow overleftarrow ' +
    'ell hbar imath jmath Re Im aleph beth wp prime dagger ddagger angle triangle triangleq square Box Diamond wr bmod pmod mod pod'
  ).split(' '))
  const environment = /^\\(begin|end)\s*\{(aligned|alignedat|gathered|cases|array|[pbBvV]?matrix|smallmatrix)\}/
  function formula(value) {
    check(value.trim() && value.length <= 2000 && !value.includes('^^'), 'unsafe')
    const stack = []
    for (let pos = 0; pos < value.length; pos++) {
      const ch = value[pos]
      if (ch === '\\') {
        const tail = value.slice(pos)
        const env = environment.exec(tail)
        if (env) {
          if (env[1] === 'begin') stack.push(env[2])
          else check(stack.pop() === env[2], 'unsafe')
          pos += env[0].length - 1
        } else {
          const word = /^\\([a-zA-Z@]+)/.exec(tail)
          if (word) {
            check(commands.has(word[1]), 'unsafe')
            pos += word[1].length
          } else {
            check(/[\\,;:! {}|%#&_]/.test(value[++pos]), 'unsafe')
          }
        }
      } else if (ch === '{') stack.push('{')
      else if (ch === '}') check(stack.pop() === '{', 'unsafe')
      else check(!'#$%'.includes(ch), 'unsafe')
      check(stack.length <= 40, 'unsafe')
    }
    check(!stack.length, 'unsafe')
    if (window.katex) {
      try {
        window.katex.renderToString(value, {throwOnError:true, trust:false, strict:'ignore', maxExpand:500, maxSize:8})
      } catch { throw Error('invalid') }
    }
    return value
  }

  function field(value, max, optional = false) {
    if (optional && value == null) return ''
    check(typeof value === 'string' && value.length <= max && (optional || value.trim()))
    check(!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value))
    // Some JSON replies escape the TeX backslashes twice. Preserve row
    // breaks in already-decoded matrices and aligned equations.
    let s = value.trim()
    if (/(?:^|[^\\])\\begin\s*\{/.test(s)) return s
    if (/\\\\(?:begin\s*\{|[([])/.test(s)) s = s.replace(/\\\\/g, '\\')
    else s = s.replace(/\\\\(?=[a-zA-Z])/g, '\\')
    return s
  }
  function prose(value, max, optional) {
    const s = field(value, max, optional)
    const parts = C.parts(s)
    check(parts.length <= 129)
    parts.forEach((part, i) => {
      if (i % 2) formula(C.mathSource(part))
      else check(!/\$|\\[()[\]]/.test(part))
    })
    return s
  }
  function equation(value) {
    const s = field(value, 2010, true)
    if (!s) return ''
    const parts = C.parts(s)
    return formula((parts.length === 3 && parts[1] === s ? C.mathSource(s) : s).trim())
  }
  function id(value) {
    if (Number.isSafeInteger(value) && value >= 0) return String(value)
    const key = field(value, 70)
    check(/^[a-zA-Z0-9_-]+$/.test(key))
    return key
  }
  function node(step) {
    check(step && Array.isArray(step.from) && step.from.length < limit)
    const latex = equation(step.latex)
    const text = prose(step.text, 4000, !!latex) || '$$' + latex + '$$'
    return C.cleanNode({
      id:id(step.id), type:field(step.type, 24).toLowerCase(), from:step.from.map(id),
      title:prose(step.title, 200), text, latex, detail:prose(step.detail, 4000, true)
    })
  }
  function statementResult(answer,verdict) {
    const message=field(answer.message,16000)
    const reply={verdict,message}
    if(verdict==='counterexample'&&answer.correction){
      try {
        const {statement,change,proof}=answer.correction
        reply.correction={statement:field(statement,4000),change:field(change,4000),proof:field(proof,16000)}
      } catch { /* An incomplete repair cannot be presented as a proof. */ }
    }
    try {
      prose(message,16000)
      for (const value of Object.values(reply.correction||{}))prose(value,16000)
    } catch { reply.plain=true }
    return reply
  }
  function parse(answer) {
    const verdict = field(answer?.verdict, 24).toLowerCase()
    if (verdict === 'unresolved' || verdict === 'counterexample'){
      const result=statementResult(answer,verdict)
      check(!result.plain,'unsafe')
      return result
    }
    check(verdict === 'proof' && Array.isArray(answer.steps) && answer.steps.length >= 2 && answer.steps.length <= limit)
    const title = prose(answer.title, 300)
    const subject = prose(answer.subject, 120, true)
    const nodes = window.ProofSolver.checked(answer.steps.map(node))
    return {source:'ai', title, subject, nodes}
  }
  // Rendering problems do not invalidate explicit premises. Keep a
  // formula that cannot be verified as literal text, never as TeX.
  function recoverGraph(answer){
    const literal=s=>s.replace(/\$/g,'＄').replace(/\\(?=[()[\]])/g,'＼')
    function safe(value,max,optional=false){
      const s=field(value,max,optional)
      const text=C.parts(s).map((p,i)=>i%2&&readableFormula(p)?p:literal(p)).join('')
      return prose(text,max,optional)
    }
    check(answer.steps.length>=2)
    const nodes=window.ProofSolver.checked(answer.steps.map(step=>{
      check(step&&Array.isArray(step.from)&&step.from.length<limit)
      let latex='',text=safe(step.text,16000,true)
      try{latex=equation(step.latex)}
      catch{
        const raw=literal(field(step.latex,4000))
        if(!text.includes(raw))text=[text,raw].filter(Boolean).join('\n')
      }
      return C.cleanNode({id:id(step.id),type:field(step.type,24).toLowerCase(),
        from:step.from.map(id),title:safe(step.title,1000),
        text:text||latex&&'$$'+latex+'$$',latex,detail:safe(step.detail,16000,true)})
    }))
    return {source:'ai',title:safe(answer.title,1000,true)||nodes.at(-1).title,
      subject:safe(answer.subject,500,true),nodes}
  }
  // Missing, cyclic or inconsistent edges must never be guessed.
  function forReading(answer) {
    const verdict=field(answer?.verdict,24).toLowerCase()
    let message
    if (verdict==='proof') {
      check(Array.isArray(answer.steps) && answer.steps.length>0 && answer.steps.length<=limit)
      try{return recoverGraph(answer)}catch{ /* Keep a readable transcript below. */ }
      message=answer.steps.map((step,i)=>{
        const title=field(step?.title,1000,true)
        const text=field(step?.text,16000,true)
        const latex=field(step?.latex,4000,true)
        const detail=field(step?.detail,16000,true)
        check(text || latex || detail)
        const equation=latex && !text.includes(latex) ? (latex.startsWith('$')?latex:'$$'+latex+'$$') : ''
        return [String(i+1)+'. '+title,text,equation,detail].filter(Boolean).join('\n')
      }).join('\n\n')
    } else {
      check(['explanation','unresolved','counterexample'].includes(verdict))
      return statementResult(answer,verdict)
    }
    check(message.length<=64000)
    let plain=false
    try { prose(message,64000) } catch { plain=true }
    return {verdict:verdict==='proof'?'explanation':verdict,message,plain}
  }
  // In reading-only views, one bad formula should not hide the other ones.
  // A null result must stay literal text in any later export.
  function readableFormula(raw){
    try{return formula(C.mathSource(raw))}catch{return null}
  }
  window.ProofAIResult = {parse,forReading,readableFormula}
})()

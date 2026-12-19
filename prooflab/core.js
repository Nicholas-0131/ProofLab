/* The single list 'from' on each statement represents jointly required premises.
   A different argument is a separate project, never extra incoming edges. */
(function () {
  'use strict'
  const types = ['hypothesis','definition','lemma','theorem','construction','deduction','goal','conclusion']
  const isID = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,70}$/.test(id) &&
    !['constructor','prototype','__proto__'].includes(id)
  const id = () => 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2,9)
  const clone = value => JSON.parse(JSON.stringify(value))
  function requireField(test, message='invalid') {
    if (!test) throw new Error(message)
  }
  function order(nodes) {
    requireField(Array.isArray(nodes) && nodes.length && nodes.length <= 300)
    const index = new Map(nodes.map(n => [n.id,n]))
    requireField(index.size === nodes.length, 'duplicate')
    const done = new Set(), path = new Set(), sorted = []
    function visit(key) {
      if (done.has(key)) return
      requireField(!path.has(key),'cycle')
      const n = index.get(key)
      requireField(n && isID(n.id) && types.includes(n.type) && Array.isArray(n.from),'badLink')
      requireField(new Set(n.from).size === n.from.length && n.from.length <= 100,'badLink')
      path.add(key)
      n.from.forEach(visit)
      path.delete(key)
      done.add(key)
      sorted.push(n)
    }
    nodes.forEach(n => visit(n.id))
    return sorted
  }
  function invalidate(nodes,ids) {
    const changed = new Set(ids)
    for (const n of order(nodes)) {
      if (changed.has(n.id) || n.from.some(x=>changed.has(x))) {
        changed.add(n.id)
        if (n.status || n.report) n.status='stale'
        delete n.report
      }
    }
  }
  const rootTypes = ['hypothesis','definition','theorem']
  function audit(nodes,target) {
    const sorted = order(nodes), issues = new Map()
    const hasHypothesis=sorted.some(n=>n.type==='hypothesis')
    const fromHypothesis=new Set()
    let hasGoal=false
    // A path to one goal says nothing about the other goals. Compute ancestry
    // before filtering to a single step, so both checks see the same premises.
    for(const n of sorted) {
      const goal=n.type==='conclusion'||n.type==='goal'
      if(goal) hasGoal=true
      if(n.type==='hypothesis'||n.from.some(id=>fromHypothesis.has(id))) fromHypothesis.add(n.id)
      let issue=''
      if(n.pending || n.branch) issue='unfinished'
      else if (!rootTypes.includes(n.type) && !n.from.length) issue='missing'
      else if (n.from.length && n.type==='hypothesis') issue='derived'
      else if (n.from.some(x=>issues.get(x))) issue='gap'
      else if(goal && hasHypothesis && !fromHypothesis.has(n.id)) issue='noPath'
      issues.set(n.id,issue)
    }
    if(target) {
      if(!issues.has(target))return new Map([['','noGoal']])
      const reachable=new Set([target])
      for(const n of sorted.reverse()) {
        if(reachable.has(n.id)) n.from.forEach(id=>reachable.add(id))
        else issues.delete(n.id)
      }
    }
    // A good individual step does not fix a graph with no goal. Preserve
    // the legacy global path indicator for callers that check get('').
    if(!hasGoal) issues.set('', 'noGoal')
    else if(!target&&[...issues.values()].includes('noPath')) issues.set('', 'noPath')
    return issues
  }

  function cleanText(v,required=false) {
    if(v==null && !required) return ''
    const values = Array.isArray(v) ? v : [v]
    requireField((!Array.isArray(v) || values.length===3) && values.some(s=>typeof s==='string') &&
      values.every(s=>s===null || typeof s==='string' && s.length<=16000 && (!required || s.trim())))
    return v
  }
  function cleanNode(n) {
    requireField(n && isID(n.id) && types.includes(n.type) && Array.isArray(n.from))
    const out = {id:n.id, type:n.type, title:cleanText(n.title,true), text:cleanText(n.text || n.statement || n.latex,true),
      latex:cleanText(n.latex),detail:cleanText(n.detail || n.justification),from:n.from.slice(),pending:!!n.pending,
      collapsed:!!n.collapsed,branch:['stuck','flaw','need','abandon'].includes(n.branch)?n.branch:''}
    requireField(typeof out.latex==='string')
    if(Number.isFinite(n.x) && Number.isFinite(n.y) && Math.max(Math.abs(n.x),Math.abs(n.y))<100000) {
      out.x=n.x; out.y=n.y
    }
    if(Array.isArray(n.notes)) out.notes=n.notes.slice(-100).map(note=>({
      q:cleanText(note.q),a:cleanText(note.a),...(note.kind==='review'?{kind:'review'}:{})
    }))
    if(Number.isInteger(n.hint) && n.hint>0 && n.hint<=5) out.hint=n.hint
    if(out.hint && Array.isArray(n.hintHistory)) {
      out.hintHistory=n.hintHistory.slice(0,out.hint).map(s=>typeof s==='string'?cleanText(s):'')
    }
    return out
  }
  function parseJSON(raw) {
    requireField(raw.length<=2000000)
    try { return JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')) }
    catch { throw new Error('invalid') }
  }
  function read(raw) {
    const data=parseJSON(raw)
    requireField(data && Array.isArray(data.nodes))
    const nodes=data.nodes.map(cleanNode)
    order(nodes)
    const problem=cleanText(data.problem || data.title,true)
    const prefs={}
    for(const key of ['level','style','rigor','coords','allow','ban']) {
      if(typeof data.prefs?.[key]==='string') prefs[key]=data.prefs[key].slice(0,2000)
    }
    return {title:cleanText(data.title||problem,true),problem,subject:cleanText(data.subject),nodes,prefs,
      ...(data.reading===true&&data.mode!=='guide'?{reading:true}:{}),
      ...(['zh','en','ja'].includes(data.proofLanguage)?{proofLanguage:data.proofLanguage}:{}),
      mode:data.mode==='guide'?'guide':'tree',example:isID(data.example)?data.example:'',
      source:data.source==='deepseek'?'ai':['rules','model','ai'].includes(data.source)?data.source:''}
  }

  // Only a fixed set of math delimiters is recognized. User prose is TeX-escaped.
  const parts = text=>text.split(/(\$\$[^$]+\$\$|\$[^$\n]+\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\])/g)
  const mathSource = raw=>raw.startsWith('$$')?raw.slice(2,-2):raw.startsWith('$')?raw.slice(1,-1):raw.slice(2,-2)
  function localized(value,lang,original){
    if(!Array.isArray(value))return value||''
    const langs=['zh','en','ja']
    return value[langs.indexOf(lang)]??value[langs.indexOf(original)]??value.find(s=>s!=null)??''
  }
  function tex(project,lang,full,details) {
    const tr=s=>localized(s,lang,project.proofLanguage)
    const names=tr([['定理','证明','引理','证明缺口'],['Theorem','Proof','Lemma','Proof gap'],['定理','証明','補題','未証明']])
    const prose=s=>s.replace(/[\\%#&{}^_~$]/g,c=>({'\\':'\\textbackslash{}','^':'\\textasciicircum{}','~':'\\textasciitilde{}'}[c]||'\\'+c))
    function formula(s) {
      // Reject arbitrary TeX commands, including file I/O and macro definitions.
      if(/\\(?:input|include|open|read|write|catcode|csname|newcommand|renewcommand|def|gdef|edef|xdef|let|expandafter|special|directlua|usepackage|documentclass|end\s*\{document|immediate|verb|loop|scantokens)|\^\^/i.test(s)) throw Error('unsafe')
      return s
    }
    const mixed=s=>parts(tr(s)).map((p,i)=>i%2?'\\('+formula(mathSource(p))+'\\)':prose(p)).join('')
    const out=[]
    if(full) {
      const cjk=/[\u3000-\u9fff]/.test(JSON.stringify(project.nodes.map(n=>[tr(n.text),tr(n.detail),tr(n.title)]))+tr(project.problem))
      out.push('% !TeX program = xelatex','\\documentclass{article}','\\usepackage{amsmath,amssymb,amsthm}')
      if(lang!=='en'||cjk) out.push('\\usepackage{xeCJK}','\\setCJKmainfont{'+(lang==='ja'?'HaranoAjiMincho-Regular.otf':'FandolSong-Regular.otf')+'}')
      out.push('\\newtheorem{theorem}{'+names[0]+'}','\\newtheorem{lemma}{'+names[2]+'}',
        '\\renewcommand{\\proofname}{'+names[1]+'}','\\begin{document}')
    }
    if(['model','ai','deepseek'].includes(project.source))out.push('% AI-generated draft. Check the mathematical arguments before using it.')
    if(project.reading){
      const note=tr(['按原文顺序排列的解答，逻辑依赖未经核实。','Solution in reading order. Logical dependencies are unverified.','原文順の解答です。論理的な依存関係は未確認です。'])
      out.push('\\noindent\\textit{'+note+'}\\par',mixed(project.problem))
    }else out.push('\\begin{theorem}',mixed(project.problem),'\\end{theorem}','\\begin{proof}')
    const issues=project.reading?new Map():audit(project.nodes)
    for(const n of order(project.nodes)) {
      if(n.type==='lemma') out.push('\\begin{lemma}')
      out.push('\\par\\textbf{'+mixed(n.title)+'.} '+mixed(n.text))
      if(n.latex && !tr(n.text).includes(n.latex)) out.push('\\['+formula(n.latex)+'\\]')
      if(n.type==='lemma') out.push('\\end{lemma}')
      if(details && n.detail) out.push(mixed(n.detail))
      if(issues.get(n.id)) out.push('\\textbf{['+names[3]+']}')
    }
    if(issues.get('')==='noGoal') out.push('\\textbf{['+names[3]+']}')
    if(!project.reading)out.push('\\end{proof}')
    if(full) out.push('\\end{document}')
    return out.join('\n')+'\n'
  }

  function storage() {
    let connection
    function open() {
      // Open lazily. A failed open or a closed connection can be retried.
      if(connection) return connection
      connection=new Promise((resolve,reject)=>{
        const req=indexedDB.open('nicholas.prooflab',1)
        req.onupgradeneeded=()=>req.result.createObjectStore('projects',{keyPath:'id'})
        let failed=false
        req.onerror=req.onblocked=()=>{failed=true;reject(Error('storage'))}
        req.onsuccess=()=>{
          const db=req.result
          if(failed) return db.close()
          db.onversionchange=db.onclose=()=>{connection=null;db.close()}
          resolve(db)
        }
      }).catch(err=>{connection=null;throw err})
      return connection
    }
    return async (op,arg)=>{
      const db=await open()
      return new Promise((resolve,reject)=>{
        const tx=db.transaction('projects',op==='getAll'?'readonly':'readwrite')
        const records=tx.objectStore('projects')
        let result
        tx.oncomplete=()=>resolve(result)
        tx.onabort=()=>reject(Error('storage'))
        if(op!=='save'&&op!=='remove'&&op!=='favorite'){
          const req=records[op](arg)
          req.onsuccess=()=>{result=req.result}
          return
        }
        // Compare and write in one transaction so other tabs cannot interleave.
        // Old records have only 'updated'. New revisions also distinguish edits
        // committed within the same millisecond.
        const {project,base,viewOnly,copyTitle}=arg
        const read=records.get(project.id)
        read.onsuccess=()=>{
          try {
            const latest=read.result
            const same=base?latest&&base.revision===latest.localRevision&&base.updated===latest.updated:!latest
            if(op==='remove'){
              if(latest&&!same) result={stale:true}
              else records.delete(project.id)
              return
            }
            // Stars belong to this browser record, not the editable proof.
            // Update only the flag, leaving the content revision and date alone.
            if(op==='favorite'){
              if(!same||!latest){result={stale:true};return}
              if(project.favorite)latest.favorite=true
              else delete latest.favorite
              records.put(latest)
              return
            }
            if(viewOnly){
              const mode=project.mode
              if(!same||!latest?.[mode]){result={stale:true};return}
              latest.mode=mode
              latest[mode].selected=project[mode].selected
              latest[mode].view=project[mode].view
              records.put(latest)
              result={favorite:latest.favorite===true}
              return
            }
            const saved={...project,localRevision:id()}
            // A stale editor must not undo another tab's star. A new record
            // (including a conflict copy) starts outside the favorites list.
            if(same&&latest?.favorite===true)saved.favorite=true
            else delete saved.favorite
            if(!same){
              saved.id=id()
              saved.created=Date.now()
              saved.title=copyTitle
              records.add(saved)
            } else records.put(saved)
            result={saved,conflict:!same,latest:!same?latest:null}
          } catch {tx.abort()}
        }
      })
    }
  }
  window.ProofCore={types,id,clone,order,invalidate,audit,cleanNode,parseJSON,read,tex,localized,parts,mathSource,storage}
})()

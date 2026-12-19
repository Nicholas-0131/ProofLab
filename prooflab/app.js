(async function () {
  'use strict'
  const C=window.ProofCore, A=window.ProofArt, icons=A.icon
  const root=document.getElementById('prooflab'), dialog=document.getElementById('pl-dialog')
  const $=id=>document.getElementById(id)
  const languages=['zh','en','ja']
  const tr=s=>C.localized(s,lang,current?.proofLanguage)
  const t=k=>ProofWords[k]?tr(ProofWords[k].split('|')):k||''
  const esc=v=>String(v??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]))
  const txt=s=>esc(tr(s))
  const symbol=s=>window.katex?katex.renderToString(s,{throwOnError:false,strict:'ignore',trust:false,maxExpand:500,maxSize:15}):esc(s)
  const math=value=>C.parts(tr(value)).map((s,i)=>i%2?symbol(C.mathSource(s)):esc(s).replaceAll('\n','<br>')).join('')
  const readableMath=value=>C.parts(tr(value)).map((part,index)=>{
    const source=index%2&&ProofAIResult.readableFormula(part)
    return source?symbol(source):esc(part).replaceAll('\n','<br>')
  }).join('')
  const btn=(act,key,icon,css='',attr='')=>`<button type="button" data-act="${act}" class="pl-btn ${css}" title="${esc(t(key))}" aria-label="${esc(t(key))}" ${attr}>${icon?icons(icon):''}${css.includes('square')?'':`<span>${esc(t(key))}</span>`}</button>`
  const field=(key,html)=>`<label class="pl-field"><span>${t(key)}</span>${html}</label>`
  const options=(array,value)=>array.map(([v,label])=>`<option value="${esc(v)}" ${v===value?'selected':''}>${esc(label)}</option>`).join('')
  const input=(name,v='',attr='')=>`<input name="${name}" value="${esc(v)}" maxlength="500" ${attr}>`
  const area=(name,v='',attr='')=>`<textarea name="${name}" rows="3" maxlength="16000" ${attr}>${esc(v)}</textarea>`
  const muted=s=>`<p class="pl-muted">${s}</p>`
  let lang=document.documentElement.dataset.lang, pane='home', current=null, mode='tree', draft='', given='', prefs={}, active=[]
  let attempt=''
  let canvas, historyBack=[], historyNext=[], toastTimer, modalSubmit, storageFailed=false, busy=false
  let picker,photo='',preparing=false,photoResult=null
  const sharedKey='prooflab.shared.v1'
  function readShared() {
    try{return sessionStorage.getItem(sharedKey)==='1'}catch{return false}
  }
  let temporary=readShared(), restarting=false, writes=Promise.resolve()
  const shared=()=>temporary
  const store=shared()?null:C.storage(), projects=new Map()
  const versions=new WeakMap(), failedEdits=new Set()
  let favoritesOnly=false
  const example=id=>id===PracticeTour.example.id?PracticeTour.example:ProofExamples.find(x=>x.id===id)
  const graph=()=>current[current.mode]
  const nodes=()=>graph().nodes
  const node=id=>nodes().find(n=>n.id===id)
  const selected=()=>node(active[0])
  const byDate=()=>[...projects.values()].sort((a,b)=>b.updated-a.updated)
  function toast(key) {
    const el=$('pl-toast')
    el.textContent=t(key); el.hidden=false
    clearTimeout(toastTimer)
    toastTimer=setTimeout(()=>el.hidden=true,3400)
  }
  function error(e) {
    const key=Object.hasOwn(ProofWords,e.message)?e.message:'invalid'
    if(dialog.open) $('pl-error').textContent=t(key)
    else toast(key)
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text) }
    catch {
      const ta=document.createElement('textarea')
      ta.value=text; (dialog.open?dialog:root).append(ta); ta.select()
      const ok=document.execCommand('copy')
      ta.remove()
      if(!ok) throw Error('copyFail')
    }
    if(dialog.open) $('pl-error').textContent=t('copied')
    else toast('copied')
  }
  function download(data,name,type) {
    const a=document.createElement('a')
    a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}))
    a.download=(tr(current.title).slice(0,58).replace(/[^\p{L}\p{N} -]/gu,'_')||'ProofLab')+name
    a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),2000)
  }
  function modal(title,body,submit,fn) {
    dialog.innerHTML=`<form id="pl-form"><div class="pl-bar"><h2 id="dialog-title">${esc(title)}</h2>${btn('close','close','close','square quiet')}</div>
      <div class="pl-body">${body}</div><div id="pl-error" role="status"></div>
      ${submit?`<div class="pl-actions">${btn('close','cancel','','quiet')}<button type="submit" class="pl-btn primary">${t(submit)}</button></div>`:''}</form>`
    modalSubmit=fn
    if(!dialog.open) dialog.showModal()
    dialog.scrollTop=0
    dialog.querySelector('[autofocus]')?.focus()
  }
  dialog.addEventListener('submit',async e=>{
    e.preventDefault()
    try {
      const f=new FormData(e.target)
      if(!modalSubmit || await modalSubmit(Object.fromEntries(f),f)!==false) dialog.close()
    } catch(err) {error(err)}
  })
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog) return
    const r=dialog.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) dialog.close()
  })
  const storageText=key=>tr({
    temporary:['仅在此标签页临时保存，刷新或关闭即清空。','Kept in this tab only. Refreshing or closing clears it.','このタブで一時保存中です。再読み込みやタブを閉じると消去されます。'],
    erase:['从本次临时会话中删除这份证明？','Delete this proof from this temporary session?','この一時セッションからこの証明を削除しますか？'],
    discard:['将清空此标签页中的临时内容和未保存的更改。继续吗？','Clear temporary work and unsaved changes in this tab?','このタブの一時データと未保存の変更を消去しますか？'],
    stale:['其他标签页已修改或删除此证明，请刷新后查看。','Another tab changed or deleted this proof. Reload to see the latest version.','別のタブでこの証明が変更または削除されました。再読み込みしてください。'],
    conflict:['其他标签页已修改或删除原稿。你的编辑已另存为副本。','Another tab changed or deleted the original. Your edits were saved as a copy.','別のタブで元の証明が変更または削除されたため、編集内容をコピーとして保存しました。']
  }[key])
  function storageLabel() {
    return shared()?storageText('temporary'):t(storageFailed?'storage':'local')
  }
  function storageStatus(failed=false) {
    storageFailed=failed||failedEdits.size>0
    for(const el of root.querySelectorAll('[data-storage-label]'))el.textContent=storageLabel()
  }
  function rememberVersion(p,record=p) {
    versions.set(p,{revision:record.localRevision,updated:record.updated})
    projects.set(p.id,p)
  }
  // Each operation uses the revision committed by the preceding one. A failed
  // operation never poisons the queue or turns a later deletion into a UI-only one.
  function enqueue(operation) {
    const pending=writes.then(operation)
    writes=pending.catch(()=>{})
    return pending
  }
  function save(p=current,kind='edit') {
    if(!p||restarting) return
    const manual=kind==='manual', originalId=p.id
    if(kind==='edit'){
      p.updated=Date.now()
      projects.set(p.id,p)
    }
    if(shared()){
      if(manual)toast(storageText('temporary'))
      return
    }
    return enqueue(async()=>{
      if(projects.get(p.id)!==p)return
      const base=versions.get(p)
      const viewOnly=kind==='view'||(manual&&base&&!failedEdits.has(p))
      const {mode}=p
      const project=C.clone(viewOnly?{id:p.id,mode,[mode]:{view:p[mode].view,selected:p[mode].selected}}:p)
      let result
      try {
        result=await store('save',{base,project,viewOnly,copyTitle:tr(p.title)+' · '+t('copySuffix')})
      } catch {
        if(!viewOnly)failedEdits.add(p)
        storageStatus(true)
        toast('storage')
        return
      }
      if(result?.stale){
        if(manual)toast(storageText('stale'))
        return
      }
      if(viewOnly)syncFavorite(p,result.favorite)
      else {
        const {saved,conflict,latest}=result
        if(conflict){
          projects.delete(p.id)
          if(latest)rememberVersion(latest)
          if(partsReturn?.id===p.id)partsReturn.id=saved.id
          p.id=saved.id
          p.created=saved.created
          if(tr(p.title)===tr(project.title))p.title=saved.title
        }
        p.localRevision=saved.localRevision
        rememberVersion(p,saved)
        syncFavorite(p,saved.favorite===true)
        failedEdits.delete(p)
        if(conflict){
          if(current===p){locationOf('project/'+p.id);tools()}
          else if(pane==='library')library()
          else if(pane==='home')home()
          toast(storageText('conflict'))
        }
      }
      storageStatus()
      if(manual&&p.id===originalId&&current===p)toast('saved')
    })
  }
  function toggleFavorite(p) {
    if(!p||restarting)return
    return enqueue(async()=>{
      if(projects.get(p.id)!==p)return
      const favorite=!p.favorite
      if(!shared()){
        const base=versions.get(p)
        if(!base)return toast('storage')
        let result
        try {result=await store('favorite',{project:{id:p.id,favorite},base})}
        catch {storageStatus(true);return toast('storage')}
        if(result?.stale)return toast(storageText('stale'))
        storageStatus()
      }
      syncFavorite(p,favorite)
    })
  }
  function removeProject(p) {
    return enqueue(async()=>{
      if(projects.get(p.id)!==p)return
      if(!shared()){
        let result
        try {result=await store('remove',{project:{id:p.id},base:versions.get(p)})}
        catch {storageStatus(true);throw Error('storage')}
        if(result?.stale){
          $('pl-error').textContent=storageText('stale')
          return false
        }
      }
      failedEdits.delete(p)
      projects.delete(p.id)
      storageStatus()
      library()
    })
  }
  async function restartStorage(next) {
    if(restarting)return false
    await writes
    if((shared()&&projects.size||draft||given||attempt||photo||failedEdits.size)&&!confirm(storageText('discard')))return false
    try {
      if(next)sessionStorage.setItem(sharedKey,'1')
      else sessionStorage.removeItem(sharedKey)
    } catch {toast('storage');return false}
    // Only the mode flag survives. Reload also drops pending callbacks, undo
    // stacks and detached form elements which can contain private drafts.
    restarting=true
    temporary=next
    stopAI()
    projects.clear()
    reset('home')
    root.replaceChildren()
    dialog.close()
    dialog.replaceChildren()
    locationOf('')
    location.reload()
    return true
  }
  async function setShared(next) {
    return next===shared()||restartStorage(next)
  }
  async function clearPrivate() {
    return shared()&&restartStorage(true)
  }
  function locationOf(route) {
    const url=new URL(location.href)
    url.hash=route
    try {history.replaceState(null,'',url)}catch{}
  }
  function reset(page) {
    stopTranslation()
    picker?.dispose()
    picker=null;photo='';preparing=false;photoResult=null
    canvas?.destroy(); canvas=null
    pane=page; current=null; active=[]; historyBack=[]; historyNext=[]
    document.documentElement.classList.toggle('pl-editing',pane==='work')
    window.scrollTo(0,0)
  }
  function newProject(data) {
    const {example='',title,problem,subject='',mode='tree',nodes,prefs:customPrefs=prefs,source=''}=data
    C.order(nodes)
    const p={id:C.id(),example,title,problem,subject,mode,source,created:Date.now(),prefs:{...customPrefs},
      [mode]:{nodes:C.clone(nodes),selected:data.selected||[],read:false}}
    if(languages.includes(data.proofLanguage))p.proofLanguage=data.proofLanguage
    if(data.reading===true&&mode==='tree')p.reading=true
    if(data.request)p.request=data.request
    if(data.repair)p.repair=data.repair
    if(data.recognized)p.recognized=data.recognized
    openProject(p)
  }
  function openProject(p,changed=false) {
    const existing=projects.get(p.id), switching=current===existing
    if(existing&&existing!==p)p=Object.assign(existing,p)
    // Keep projects created before the provider-neutral labels were introduced.
    if(p.source==='deepseek')p.source='ai'
    reset('work'); current=p
    active=graph().selected?.filter(id=>node(id))||[]
    if(!active.length) active=[(nodes().find(n=>current.mode==='guide'?n.type==='goal':n.from.length)||nodes()[0]).id]
    if(!existing||changed)save()
    else if(switching)save(p,'view')
    locationOf('project/'+p.id); workspace()
    if(p.mode==='guide')offerTutorial()
    else translateProof('open')
  }
  let shownTutorial=false
  const tourKey='prooflab.practice-tour.v1'
  function tutorial() {
    PracticeTour({dialog,modal,t,tr,math,icons,launch:data=>newProject({...data,example:data.id,selected:['known']})})
    shownTutorial=true
    if(!shared())try{localStorage.setItem(tourKey,'seen')}catch{}
  }
  function offerTutorial() {
    if(shownTutorial)return
    if(!shared())try{if(localStorage.getItem(tourKey)==='seen')return}catch{}
    if(!dialog.open)return tutorial()
    // A conversion dialog is still submitting. Show the tour after it closes.
    dialog.addEventListener('close',()=>{
      if(!dialog.open&&current?.mode==='guide')tutorial()
    },{once:true})
  }
  const pendingLoads=new Map()
  async function reference(id) {
    const ex=example(id)
    if(!ex) throw Error('unavailable')
    if(ex.solution)return {nodes:[...ex.nodes.filter(n=>n.type!=='goal'),...ex.solution]}
    if(!window.ProofSolutions?.[id] && !pendingLoads.has(id)) {
      const script=document.createElement('script')
      script.src='prooflab/solutions/'+id+'.js?v=1'
      const wait=new Promise((resolve,reject)=>{
        script.onload=resolve
        script.onerror=()=>reject(Error('unavailable'))
      })
      pendingLoads.set(id,wait); document.head.append(script)
    }
    try {await pendingLoads.get(id)} finally {pendingLoads.delete(id)}
    const sol=window.ProofSolutions?.[id]
    if(!sol) throw Error('unavailable')
    return {...sol,nodes:[...ex.nodes.filter(n=>n.type!=='goal'),...sol.nodes]}
  }
  async function startExample(ex) {
    if(busy) return
    busy=true
    try {
      const chosen=mode
      const content=chosen==='guide'?ex.nodes:(await reference(ex.id)).nodes
      if(pane==='home') newProject({...ex,example:ex.id,nodes:content,mode:chosen})
    } finally {busy=false}
  }
  function problemText(s) {
    return !s.includes('$')&&/\\[a-z]/i.test(s)&&!/[\u3000-\u9fff]/.test(s)&&
      !/[A-Za-z]{4,}\s/.test(s.replace(/\\[a-z]+/gi,''))&&!s.includes('\\(')&&!s.includes('\\[')?'$'+s+'$':s
  }
  function adopt(result,problem,assumptions) {
    function generated(data){
      if(data.source==='ai')data.proofLanguage=lang
      newProject(data)
      if(translatedProof(current)&&data.source==='ai')autoTranslate.set(current,translation.key(current))
    }
    if(result.statement) {
      generated({...result,problem:result.statement,request:[assumptions,problem].filter(Boolean).join('\n'),mode:'tree'})
      draft='';given=''
      return
    }
    const title=result.title||problem.slice(0,64)
    const titleWithContext=result.source==='rules'&&/[<>=≥≤]/.test(problem)?problem.slice(0,64):title
    const statement=[assumptions,problem].filter(Boolean).map(problemText).join('\n')
    generated({...result,title:titleWithContext,problem:statement,mode:'tree'})
    draft='';given=''
  }
  function parameters(values) {
    const settings={allow:values.allow||'',ban:values.ban||''}
    for(const [k,fallback] of [['level',2],['style',0],['rigor',1],['coords',0]]) settings[k]=t(k+'s').split(',')[values[k]??fallback]
    return settings
  }
  function formats() {
    const rows=ProofSolver.samples.map(([name,problem],i)=>
      `<button type="button" data-act="sample" data-id="${i}" class="pl-sample">
        <strong>${txt(name)}</strong><span>${math(problem)}</span>${icons('arrow')}</button>`).join('')
    modal(t('formats'),muted(t('sampleHint'))+
      `<div class="pl-samples">${rows}</div>`+btn('revise','revise','','wide'))
  }
  let aiState=null, aiJob=null
  const online=()=>aiState==='online'
  async function checkService() {
    // Update the notice and button in place, leaving the editor and its caret alone.
    try {aiState=await ProofAI.status()} catch {aiState='static'}
    if(pane==='home'&&$('pl-input')) updateEntry()
    else if(pane==='work'&&current) panels()
  }
  function localMiss(reason) {
    if(reason){
      const detail=['aiQuota','aiDaily','aiPhotoDaily','aiNotice','aiDeclined','aiBusy','aiInput','aiLength','aiTimeout'].includes(reason)?reason:
        ['aiFormat','aiGraph','aiEmpty'].includes(reason)?'aiIncomplete':'aiUpstream'
      modal(t(reason==='aiInput'?'unresolved':'aiFailed'),
        '<p>'+esc(t(detail))+'</p>'+btn('revise','revise','','primary wide'))
      return
    }
    const detail=ProofSolver.restricted(prefs)?'methodLimit':'unknownClaim'
    modal(t('aiFailed'),
      '<p>'+esc(t(detail))+'</p>'+btn('revise','revise','','primary wide')+btn('formats','formats','library','wide'))
    // Recheck availability for the next click without sending the draft.
    if(!online())checkService()
  }
  // Keep the original claim distinct from the repaired theorem. Only an
  // explicit mathematical counterexample may enter this view.
  function repairLink(review) {
    const label=t(review.correction?'scopeGraph':'counterGraph')
    return '<button type="button" class="pl-proof-link" data-act="viewRepair">'+
      icons('tree')+'<span>'+esc(label)+'</span>'+icons('arrow')+'</button>'
  }
  let partsReturn
  function openRepair(review,original,part) {
    const change=review.correction
    const reply=review.verdict?review:{verdict:'counterexample',
      message:['$'+review.counterexample+'$',tr(review.explanation)].filter(Boolean).join('\n')}
    const proof=change?.nodes?{...change,source:'rules'}:ProofRepairGraph.build(reply,original,lang)
    if(!review.verdict)proof.source='rules'
    if(review.transcription&&photoResult)proof.recognized=photoResult
    // Retain the counterexample on reopening, but read edited nodes from the project.
    if(change){
      const {nodes:unused,...info}=change
      proof.repair={...review,correction:info}
    }
    if(part)proof.title=part.label+' · '+tr(proof.title)
    stopAI()
    dialog.close()
    adopt(proof,part?.request||original,'')
    if(part){partsReturn={id:current.id,...part};panels()}
    showSide('graph')
  }
  function bindRepair(review,original,graphOpen=false){
    const link=dialog.querySelector('[data-act=viewRepair]')
    link.onclick=e=>{
      e.stopPropagation()
      try{
        if(!graphOpen)return openRepair(review,original)
        dialog.close()
        showSide('graph')
        canvas.fit()
      }catch(err){error(err)}
    }
  }
  function showRepair(review,original,graphOpen=false) {
    const change=review.correction
    const example=review.conditional?'widerExample':'refuteOriginal'
    const render=value=>review.plain?readableMath(value):math(value)
    const section=(key,html)=>'<section><h3>'+t(key)+'</h3>'+html+'</section>'
    const text=value=>'<p>'+render(value)+'</p>'
    const asGraph=change.nodes&&(graphOpen||!change.proof)
    const proof=asGraph?outline(change.nodes):text(change.proof)
    const body='<div class="pl-repair">'+section(review.transcription?'photoTitle':'typed','<p>'+esc(original).replaceAll('\n','<br>')+'</p>'+
      (review.transcription&&!graphOpen?editPhotoButton():''))+
      (review.conditional?'<p class="pl-scope">'+t('scopeNote')+'</p>':'')+
      section(example,(review.counterexample?'<div class="pl-equation">'+symbol(review.counterexample)+'</div>':'')+
        text(review.explanation||review.message))+
      section('howToFix',text(change.change))+
      section('fixedClaim',text(change.statement))+
      section('fixedProof',proof)+'</div>'
    const answer=[original,review.conditional?t('scopeNote'):'',t(example),review.counterexample,
      tr(review.explanation||review.message),t('howToFix'),tr(change.change),t('fixedClaim'),
      tr(change.statement),t('fixedProof'),asGraph?C.order(change.nodes).map(n=>
        [tr(n.title),tr(n.text),n.latex,tr(n.detail)].filter(Boolean).join('\n')).join('\n\n'):tr(change.proof)]
        .filter(Boolean).join('\n\n')
    modal(t(review.conditional?'scopeTitle':'repairTitle'),body+
      (review.verdict?muted(t('aiCaution')):muted(t('ruleReference')))+repairLink(review),'copy',async()=>{
        await copy(answer)
        return false
      })
    bindRepair(review,original,graphOpen)
  }
  const editPhotoButton=()=>muted(t('photoHelp'))+btn('photoEdit','photoEdit','edit','wide')
  function editPhoto(){
    const result=current?.recognized||photoResult
    if(!result)return
    dialog.close()
    draft=result.text
    given=result.given
    mode='tree'
    home()
    $('pl-input').focus()
  }
  // Keep explicit dependencies when present. Plain replies can only
  // supply reading order. Never manufacture a proof from a refusal.
  function answerGraph(reply,original) {
    if(reply.nodes)return reply
    if(reply.verdict!=='explanation')return null
    try{
      const proof=ProofReadingGraph.build(reply,original,lang)
      if(!proof||proof.nodes.length<2)return null
      C.order(proof.nodes)
      if(reply.transcription&&photoResult)proof.recognized=photoResult
      return proof
    }catch{return null}
  }
  function answerLink(proof) {
    return '<button type="button" class="pl-proof-link" data-act="viewAnswer">'+
      icons('tree')+'<span>'+t(proof.reading?'readingGraph':'answerGraph')+'</span>'+icons('arrow')+'</button>'
  }
  function openAnswer(proof,original,part){
    const result={...proof}
    if(part)result.title=part.label+' · '+tr(proof.title)
    stopAI()
    dialog.close()
    adopt(result,part?.request||(result.statement===original?'':original),'')
    if(part){partsReturn={id:current.id,...part};panels()}
    showSide('graph')
  }
  function verdict(reply,reference) {
    const original=[given,reply.transcription,draft].filter(Boolean).join('\n')
    if(reply.verdict==='counterexample'&&reply.correction)
      return showRepair(reply,original)
    const proof=answerGraph(reply,original)
    if(proof&&!reference&&reply.message.length>=160)return openAnswer(proof,original)
    const heading={counterexample:'aiCounter',unresolved:'unresolved',explanation:'aiReading'}[reply.verdict]
    const content=reply.plain?readableMath(reply.message):math(reply.message)
    const comparison=reference?'<h3>'+t('ruleReference')+'</h3><p>'+math(reference.statement)+'</p>'+
      outline(reference.nodes)+'<h3>'+t('aiDraft')+'</h3>':''
    const recognized=reply.transcription?'<h3>'+t('photoTitle')+'</h3><p class="pl-copy">'+
      readableMath(reply.transcription)+'</p>'+editPhotoButton():''
    modal(t(heading),recognized+comparison+(proof?answerLink(proof):'')+'<div class="pl-copy">'+content+'</div>'+
      (reply.verdict==='counterexample'?muted(t('aiCounterOnly')):'')+muted(t('aiCaution'))+
      (reply.verdict==='counterexample'?repairLink(reply):'')+btn('revise','revise','','wide'),'copy',async()=>{
        await copy([reply.transcription,reply.message].filter(Boolean).join('\n\n'))
        return false
      })
    if(proof)dialog.querySelector('[data-act=viewAnswer]').onclick=e=>{
      e.stopPropagation()
      try{openAnswer(proof,original)}catch(err){error(err)}
    }
    if(reply.verdict==='counterexample')bindRepair(reply,original)
  }
  const reading=()=>current?.reading===true&&current.mode==='tree'
  const caution=()=>current?.source==='ai'?muted(t('aiCaution')):current?.source==='model'?muted(t('draftWarning')):''
  function stopAI() {
    if(aiJob){aiJob.abort();aiJob=null}
  }
  dialog.addEventListener('close',()=>{if(!dialog.open)stopAI()})
  window.addEventListener('pagehide',stopAI)
  async function askAI(action,data,success,statement) {
    if(aiJob)return
    const job=aiJob=new AbortController()
    const start=Date.now()
    modal(t(data.image?'photoWait':'aiWait'),'<div class="pl-wait"><progress></progress><span id="pl-elapsed">0 s</span></div>'+btn('close','cancel','','wide'))
    const timer=setInterval(()=>{
      if($('pl-elapsed'))$('pl-elapsed').textContent=Math.floor((Date.now()-start)/1000)+' s'
    },1000)
    try {
      const request={...data,language:lang}
      if(statement){
        request.interpretation=tr(statement)
        request.brief=true
      }
      const reply=action==='prove'?await ProofAI.prove(request,job.signal,status=>{
        if(dialog.open&&!job.signal.aborted)$('dialog-title').textContent=t(status)
      }):await ProofAI.submit(action,request,job.signal)
      if(job.signal.aborted||!dialog.open)return
      if(data.image){
        // No request object, blob or file name may reach the saved graph.
        photoResult=reply.transcription?{text:[reply.transcription,data.problem].filter(Boolean).join('\n\n'),given:data.given}:null
        if(reply.verdict)return verdict(reply)
        return success(reply)
      }
      if(reply.verdict==='unresolved')return localProof(data.problem,data.given,'',reply)
      if(reply.verdict==='explanation')return verdict(reply,statement&&interpretedClaim(data.problem,data.given))
      if(reply.verdict)return verdict(reply)
      success(reply)
    } catch(e) {
      if(job.signal.aborted||!dialog.open)return
      if(e.reviewFailed){
        const reason=['aiQuota','aiDaily','aiPhotoDaily','aiNotice','aiDeclined','aiBusy','aiTimeout','aiInput','aiLength'].includes(e.message)?e.message:'aiUpstream'
        const info=e.message==='aiConflict'?t('aiConflict'):t('reviewFailed')+' '+t(reason)
        return modal(t('undecided'),'<p>'+esc(info)+'</p>'+btn('revise','revise','','primary wide'))
      }
      if(data.image){
        const reason=e.message==='aiInput'?'photoInvalid':['aiQuota','aiDaily','aiPhotoDaily','aiNotice','aiDeclined','aiBusy','aiTimeout','aiLength'].includes(e.message)?e.message:'photoFailed'
        return modal(t('unresolved'),'<p>'+esc(t(reason))+'</p>'+btn('revise','revise','','primary wide'))
      }
      if(action==='prove')return localProof(data.problem,data.given,e.message)
      const reason=['aiQuota','aiDaily','aiPhotoDaily','aiNotice','aiDeclined','aiBusy','aiInput'].includes(e.message)?e.message:'aiUpstream'
      modal(t('aiFailed'),'<p>'+esc(t(reason))+'</p>'+btn('close','close','','wide'))
    } finally {
      clearInterval(timer)
      if(aiJob===job)aiJob=null
    }
  }
  function askNode(action='why',nextLevel) {
    const n=selected()
    if(!n||active.length!==1||!online())return
    const guided=current.mode==='guide'
    const tasks=['why','recall','example','review','ask']
    if(guided)tasks.unshift('hint')
    modal(t(action==='review'?'aiReview':'aiNode'),'<b>'+math(n.title)+'</b>'+muted(t('aiAskInfo'))+
      field('type','<select id="pl-ai-task" name="task">'+options(tasks.map(k=>[k,t(k)]),action)+'</select>')+
      '<p id="pl-ai-scope"></p>'+
      field('question','<textarea name="question" rows="3" id="pl-ai-question" maxlength="3000"></textarea>'),
      'aiSend',d=>{
        const isHint=guided&&d.task==='hint', review=d.task==='review'
        const level=guided?(isHint&&nextLevel?nextLevel:n.hint||1):undefined
        if(isHint&&n.hintHistory?.[level-1]){
          showHint(n,level)
          return false
        }
        const context=nodes().filter(m=>m.type==='hypothesis'||m.id===n.id||n.from.includes(m.id))
          .map(m=>({id:m.id,type:m.type,text:tr(m.text),latex:m.latex||'',reason:tr(m.detail),from:m.from}))
        const noteTitle=d.question.trim()||t(d.task)
        const question=review&&!d.question.trim()?t('reviewQuestion'):d.question
        const payload={problem:tr(current.problem),preferences:parameters(current.prefs),question,
          target:n.id,task:d.task,context,hintLevel:level}
        askAI('assist',payload,answer=>{
          if(current===null||selected()!==n)return
          if(isHint){
            rememberHint(n,level,answer.message)
            return showHint(n,level)
          }
          const note={q:'AI · '+noteTitle,a:answer.message,...(review?{kind:'review'}:{})}
          modal(t(review?'aiReview':'aiNode'),(review?'<b>'+t('reviewScope')+'</b>':'')+
            '<div class="pl-copy">'+math(note.a)+'</div>'+muted(t('aiCaution')),'save',()=>change(list=>{
            const dest=list.find(m=>m.id===n.id)
            ;(dest.notes||=[]).push(note)
          }))
        })
        return false
      })
    const scope=()=>{
      const review=$('pl-ai-task').value==='review'
      $('pl-ai-scope').hidden=!review
      $('pl-ai-scope').textContent=t('reviewScope')
      $('pl-ai-question').placeholder=review?t('reviewQuestion'):''
    }
    $('pl-ai-task').onchange=scope
    scope()
  }
  function localProof(value,assumptions,reason='',reply=null) {
    let result
    try {result=ProofSolver.local(value,assumptions,prefs)} catch {result=null}
    if(!result)return reply?verdict(reply):localMiss(reason)
    if(dialog.open)dialog.close()
    const quota=['aiQuota','aiDaily','aiPhotoDaily','aiNotice','aiDeclined'].includes(reason)
    if(result.example) {
      const ex=example(result.example)
      const open=async()=>{
        try {await startExample(ex)} catch {localMiss(reason);return false}
        if(current){current.request=value;save();draft='';given='';if(quota)toast(reason)}
      }
      if([...ex.problem,...ex.title].includes(value))return open()
      // A shortened request can omit hypotheses. Disclose the exact theorem
      // before opening a reference rather than silently strengthening it.
      if(['linear','lie','heat','forms','projective'].includes(result.example)) {
        modal(t('matched'),math(ex.problem),'solve',open)
        return
      }
      return open()
    }
    if(result.counterexample) {
      if(result.correction)return showRepair(result,[assumptions,value].filter(Boolean).join('\n'))
      modal(t('unresolved'),`<p>${t('counter')}</p><div class="pl-equation">${symbol(result.counterexample)}</div>`+
        (result.explanation?'<p>'+math(result.explanation)+'</p>':'')+(quota?muted(t(reason)):'')+repairLink(result))
      bindRepair(result,[assumptions,value].filter(Boolean).join('\n'))
      return
    }
    adopt(result,value,assumptions)
    if(reason||reply)toast(quota?reason:'aiFallback')
  }
  // Only the full-claim recognizers may supply a standard interpretation.
  // Keep the user's words for display and for any offline recovery. Send no
  // reference solution, saved proof or graph to the model.
  function interpretedClaim(value,assumptions,settings=prefs) {
    if(assumptions||ProofSolver.restricted(settings)||value.length>800)return
    try {
      const claim=window.proveDeRham(value)||window.proveManifold(value)
      if(claim?.statement?.length===3&&claim.nodes?.length)return claim
    } catch {}
  }
  function openParts(data,parts,returning=false) {
    if(!returning)partsReturn=null
    const job=aiJob=new AbortController()
    try{
      const request=[data.given,data.problem].filter(Boolean).join('\n')
      const statement=s=>{
        const selected=s.id+' '+s.question
        const context=[data.given,s.stem,selected].filter(Boolean).join('\n')
        return context.length<=16000?context:selected
      }
      const part=s=>({request,label:s.id,reopen:()=>openParts(data,parts,true)})
      const viewRepair=(review,s)=>openRepair(review,statement(s),part(s))
      const viewAnswer=(proof,s)=>openAnswer(proof,statement(s),part(s))
      const partGraph=(reply,s)=>{
        const proof=answerGraph(reply,statement(s))
        if(!proof)return null
        return {...proof,statement:proof.statement||statement(s)}
      }
      return ProofPartView.open({...data},parts,job.signal,
        {dialog,modal,t,esc,math,readableMath,copy,outline,muted,error,repairLink,viewRepair,partGraph,answerLink,viewAnswer,returning})
    }catch(e){stopAI();throw e}
  }
  async function readPracticePhoto(value){
    if(!online()||!ProofAI.vision)return toast('photoFailed')
    const job=aiJob=new AbortController()
    modal(t('readWait'),'<progress></progress>'+btn('close','cancel','','wide'))
    try{
      const result=await ProofAI.submit('prove',{problem:'',image:photo,language:lang,readOnly:true},job.signal)
      if(job.signal.aborted||!dialog.open)return
      const text=[result.transcription,value].filter(Boolean).join('\n\n')
      if(text.length>16000)throw Error('aiLength')
      modal(t('photoTitle'),muted(t('reviewPhoto'))+area('question',text,'required'), 'apply',d=>{
        if(!d.question.trim())throw Error('invalid')
        picker.clear()
        draft=d.question.trim()
        const source=$('pl-input')
        source.value=draft
        preview(source,$('pl-live'))
      })
    }catch(e){
      if(job.signal.aborted||!dialog.open)return
      modal(t('unresolved'),muted(t(['aiQuota','aiDaily','aiPhotoDaily','aiNotice','aiDeclined','aiBusy','aiLength','aiTimeout'].includes(e.message)?e.message:'photoFailed'))+btn('close','close','','wide'))
    }finally{if(aiJob===job)aiJob=null}
  }
  function start() {
    if(busy||aiJob||preparing)return
    const value=draft.trim()
    if(mode==='guide'&&photo)return readPracticePhoto(value)
    if(mode==='tree'&&photo){
      if(!online()||!ProofAI.vision)return toast('photoFailed')
      photoResult=null
      // The typed text can be just an instruction. Never solve it alone
      // through a rule, the multipart splitter, or an offline fallback.
      return askAI('prove',{problem:value,given:given.trim(),preferences:parameters(prefs),image:photo},reply=>{
        dialog.close()
        adopt({...reply,recognized:photoResult},photoResult.text,photoResult.given)
      })
    }
    if(!value) {toast('required'); $('pl-input').focus(); return}
    if(mode==='tree'){
      if(aiState===null)return
      const assumptions=given.trim()
      // Only use a built-in argument when it matches the entire claim.
      // A different hypothesis or a method restriction must go to the tutor.
      if(!assumptions&&!ProofSolver.restricted(prefs)){
        const knownGraph=window.proveSphereDegree?.(value)||window.proveCurvature(value)
        if(knownGraph)return adopt({...knownGraph,nodes:ProofSolver.checked(knownGraph.nodes),source:'rules'},value,'')
        const known=window.proveManifold?.(value)||window.proveIntegral?.(value)
        if(known?.review)return showRepair(known.review,value)
        if(known?.counterexample&&known.correction)return showRepair(known,value)
      }
      if(!online())return localProof(value,assumptions)
      const statement=interpretedClaim(value,assumptions)?.statement
      const data={problem:value,given:assumptions,preferences:parameters(prefs)}
      const parts=window.ProofSections?.split(value,true)
      if(parts?.length>1&&window.ProofPartView){
        return openParts({...data,language:lang},parts)
      }
      return askAI('prove',data,result=>{
        dialog.close()
        if(statement)result.statement=statement
        adopt(result,value,assumptions)
      },statement)
    }
    // A blank line is part of the problem. Only the optional attempt belongs
    // in a separate draft, out of the exercise, its hints and its export.
    const ex=!given.trim()&&ProofExamples.find(x=>[...x.title,...x.problem].includes(value))
    if(ex&&!attempt.trim()) return startExample(ex)
    const makeNode=(text,type='deduction')=>{
      const formula=!text.includes('\n')&&text.length<=15998&&/^\\[a-z]/i.test(text)&&problemText(text)!==text
      const title=type==='goal'||formula||text.includes('$')?t(type):text.slice(0,30)
      return {id:C.id(),title,text:formula?'$'+text+'$':text,from:[],type,
        latex:formula?text:'',pending:type!=='hypothesis'}
    }
    const hypotheses=ex?C.clone(ex.nodes.filter(n=>n.type==='hypothesis')):
      given.split('\n').map(s=>s.trim()).filter(Boolean).map(s=>makeNode(s,'hypothesis'))
    const statement=ex?C.clone(ex.nodes.find(n=>n.type==='goal')):makeNode(value,'goal')
    const project={id:C.id(),title:ex?ex.title:value.slice(0,64),created:Date.now(),prefs:{...prefs},
      problem:ex?ex.problem:statement.text,mode,...(ex?{example:ex.id,subject:ex.subject}:{})}
    if(hypotheses.length+(attempt.trim()?2:1)>300)return toast('tooManyGiven')
    if(attempt.trim()) {
      const paragraphs=attempt.trim().split(/\n\s*\n/).map(s=>s.trim())
      const steps=(paragraphs.length+hypotheses.length<300?paragraphs:[attempt.trim()]).map(s=>makeNode(s))
      const tree=[...C.clone(hypotheses),...steps,C.clone(statement)]
      C.order(tree)
      project.tree={nodes:tree,draft:true,selected:[steps[0].id]}
    }
    const data=[...hypotheses,statement]
    C.order(data)
    project[mode]={nodes:data,selected:[statement.id]}
    openProject(project)
    draft='';given='';attempt=''
  }
  function preview(source,box,formula=false) {
    const s=source.value.trim()
    if(box.id==='pl-live'&&mode==='tree'&&s) {
      const input=given.trim()?given.trim().replace(/[.。,，]+$/,'')+'。'+s:s
      const parsed=window.readDeRham(input)
      if(parsed) {
        box.hidden=false
        box.innerHTML=symbol('H^0_{\\mathrm{dR}}('+parsed.space+')')
        return
      }
    }
    box.hidden=!s||(!formula&&!/[$\\]/.test(s))
    if(!box.hidden) box.innerHTML=formula||(!s.includes('\n')&&!s.includes('$')&&/^\\[a-z]/i.test(s))?symbol(s):math(s)
  }
  const libraryButton=()=>btn('library','library','library','quiet')
  function modeSelect() {
    return `<div class="pl-segment" role="group" aria-label="${t('mode')}">${['tree','guide'].map(k=>
      `<button data-act="mode" data-id="${k}" aria-pressed="${mode===k}" title="${t(k)}">${icons(k)}${t(k==='tree'?'diagram':'practiceMode')}</button>`).join('')}</div>`
  }
  function updateEntry() {
    const tree=mode==='tree', checking=tree&&aiState===null
    picker?.setEnabled(!!photo||online()&&ProofAI.vision)
    const label=tree?(checking?'loading':photo?'photoSolve':'solve'):photo?'readOnly':'practiceStart'
    $('pl-input').placeholder=t(photo?'photoNote':'hintInput')
    root.querySelector('[data-act=start]').outerHTML=btn('start',label,'arrow','primary reverse',checking||preparing?'disabled':'')
    $('pl-help').textContent=t(!tree?(photo?'practicePhoto':'guideInput'):online()?'aiHelpDirect':checking?'inputTip':'helpInput')
    if(!tree)$('pl-help').insertAdjacentHTML('beforeend',
      '<button type="button" class="pl-tour-entry" data-act="tutorial">'+icons('tips')+t('tutorial')+'</button>')
    $('pl-try').hidden=!tree
    $('pl-attempt-field').hidden=tree
  }
  function home() {
    reset('home'); locationOf('')
    root.innerHTML=`<div class="pl-page">
      <div class="pl-top">${libraryButton()}</div>
      <section class="pl-hero">
        <div class="pl-intro"><h1>${A.mark}ProofLab</h1>
          <p class="pl-tag">${t('tagline')}</p>
          <div class="pl-entry">
            <textarea id="pl-input" maxlength="16000" rows="3" aria-label="${t('problem')}" aria-describedby="pl-help" placeholder="${t('hintInput')}">${esc(draft)}</textarea>
            <div id="pl-live" class="pl-preview" hidden></div>
            <div id="pl-photo" hidden></div>
            <details class="pl-given" ${given?'open':''}><summary>${t('moreOptions')}</summary>
              <div class="pl-bar"><label for="pl-given">${t('hypothesis')}</label>${btn('prefs','prefs','prefs','quiet')}</div>
              <textarea id="pl-given" maxlength="16000" rows="2" placeholder="${t('givenHint')}">${esc(given)}</textarea>
              <div id="pl-given-preview" class="pl-preview" hidden></div>
            </details>
            <div id="pl-attempt-field" hidden>
              <label class="pl-field"><span>${t('attempt')}</span>
                <textarea id="pl-attempt" rows="2" maxlength="16000" placeholder="${t('attemptHint')}">${esc(attempt)}</textarea>
              </label>
              <div id="pl-attempt-preview" class="pl-preview" hidden></div>
            </div>
            <div class="pl-entry-row">${modeSelect()}<button data-act="start"></button></div>
          </div>
          <p id="pl-help" class="pl-help" aria-live="polite"></p>
          <div id="pl-try"><span>${t('tryExample')}</span>
            <button type="button" data-act="quickSample">${t('quickExample')}${icons('arrow')}</button>
            <button type="button" data-act="formats">${t('formats')}</button>
          </div>
        </div>
        ${A.surface()}
      </section>
      <section><div class="pl-section"><h2>${t('examples')}</h2><span>${t(mode)} ${icons(mode)}</span></div>
      <div class="pl-grid">${ProofExamples.map(ex=>`<button class="pl-example" data-act="example" data-id="${ex.id}" title="${txt(ex.problem)}">
        ${A.illustration(ex.id)}<span><small>${txt(ex.subject)}</small><strong>${txt(ex.title)}</strong></span>${icons('out')}</button>`).join('')}</div></section>
      ${projects.size?`<section><div class="pl-section"><h2>${t('recent')}</h2>${libraryButton()}</div>${rows(byDate().slice(0,3),false)}</section>`:''}
      <div class="pl-foot">${btn('import','import','import','quiet')}<span data-storage-label>${storageLabel()}</span></div>
    </div>`
    if(window.ProofAccount)root.querySelector('.pl-top').append(ProofAccount.button())
    const editor=$('pl-input')
    picker=ProofPhoto.mount({container:$('pl-photo'),editor,lang,onChange:state=>{
      photo=state.image;preparing=state.busy;photoResult=null
      updateEntry()
    }})
    updateEntry()
    $('pl-given').oninput=e=>{
      given=e.target.value
      preview(e.target,$('pl-given-preview'))
      preview(editor,$('pl-live'))
    }
    preview($('pl-given'),$('pl-given-preview'))
    $('pl-attempt').oninput=e=>{
      attempt=e.target.value
      preview(e.target,$('pl-attempt-preview'))
    }
    preview($('pl-attempt'),$('pl-attempt-preview'))
    let typed
    editor.oninput=()=>{draft=editor.value; clearTimeout(typed); typed=setTimeout(()=>{if($('pl-live')) preview(editor,$('pl-live'))},100)}
    editor.oninput()
  }
  function status(p) {
    const v=p[p.mode]
    if(v.read) return 'read'
    if(p.mode==='tree') return 'active'
    if(!v.nodes.some(n=>n.from.length)) return 'untouched'
    return [...C.audit(v.nodes).values()].some(Boolean)?'active':'waiting'
  }
  const star='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="m12 2.5 3 6.2 6.8 1-4.9 4.8 1.2 6.7-6.1-3.1-6.1 3.1 1.2-6.7-4.9-4.8 6.8-1Z"/></svg>'
  const favoriteHint=p=>t(p.favorite?'removeFavorite':'addFavorite')
  function favoriteButton(p) {
    return `<button type="button" class="pl-btn square quiet pl-favorite" data-act="favorite" data-id="${esc(p.id)}"
      aria-pressed="${!!p.favorite}" aria-label="${t('favorite')} · ${txt(p.title)}" title="${favoriteHint(p)}">${star}</button>`
  }
  function syncFavorite(p,favorite) {
    if(!!p.favorite===favorite)return
    if(favorite)p.favorite=true
    else delete p.favorite
    // Keep the active editor, home draft, and any photo preview mounted.
    const button=root.querySelector(`[data-act=favorite][data-id="${CSS.escape(p.id)}"]`)
    if(button){
      button.setAttribute('aria-pressed',String(favorite))
      button.title=favoriteHint(p)
    }
    if(pane==='library'){
      if(favoritesOnly)showLibrary()
      else $('pl-favorite-count').textContent=[...projects.values()].filter(item=>item.favorite).length
    }
  }
  function rows(items,controls=true) {
    return items.map(p=>`<div class="pl-project">
      <button class="pl-open" data-act="open" data-id="${p.id}">${icons(p.mode)}<span><strong>${math(p.title)}</strong><small>${txt(p.subject)||t('custom')} · ${t(status(p))} · ${new Date(p.updated).toLocaleDateString(lang)}</small></span></button>
      ${favoriteButton(p)}
      ${controls?['rename','duplicateProject','removeProject'].map((key,i)=>btn(key,['rename','duplicateProject','remove'][i],['edit','copy','remove'][i],'square quiet',`data-id="${p.id}"`)).join(''):icons('arrow')}
      </div>`).join('')
  }
  function showLibrary() {
    const items=byDate(), favorites=items.filter(p=>p.favorite)
    const q=$('pl-find').value.trim().toLowerCase(), f=$('pl-filter').value
    const matching=(favoritesOnly?favorites:items).filter(p=>(!f||(tr(p.subject)||t('custom'))===f)&&
      (tr(p.title)+' '+tr(p.problem)).toLowerCase().includes(q))
    for(const b of root.querySelectorAll('[data-act=libraryFilter]'))
      b.setAttribute('aria-pressed',String((b.dataset.id==='favorites')===favoritesOnly))
    $('pl-favorite-count').textContent=favorites.length
    const results=$('pl-results')
    const index=[...results.querySelectorAll('.pl-favorite')].indexOf(document.activeElement)
    let empty=t('empty')
    if(!projects.size)empty=shared()?storageText('temporary'):t('blank')
    if(favoritesOnly&&!favorites.length)empty=t('noFavorites')
    results.innerHTML=matching.length?rows(matching):`<p class="pl-muted" role="status">${empty}</p>`
    if(index>=0){
      const stars=results.querySelectorAll('.pl-favorite')
      const next=stars[Math.min(index,stars.length-1)]||root.querySelector('[data-act=libraryFilter][aria-pressed=true]')
      next.focus()
    }
  }
  function library() {
    const query=$('pl-find')?.value||'', subject=$('pl-filter')?.value||''
    reset('library'); locationOf('library')
    const labels=[...new Set(byDate().map(p=>tr(p.subject)||t('custom')))]
    root.innerHTML=`<section class="pl-page pl-library"><div class="pl-bar">${btn('home','home','back','quiet')}${btn('import','import','import','quiet')}</div>
      <div class="pl-section"><h1>${t('library')}</h1>${btn('home','create','add','primary')}</div>
      <div class="pl-row pl-library-filters">
      <div class="pl-segment" role="group" aria-label="${t('library')}">
        <button type="button" data-act="libraryFilter" data-id="all" aria-controls="pl-results">${t('allProofs')} <span>${projects.size}</span></button>
        <button type="button" data-act="libraryFilter" data-id="favorites" aria-controls="pl-results">${star}${t('favorites')} <span id="pl-favorite-count"></span></button>
      </div>
      <input type="search" id="pl-find" value="${esc(query)}" placeholder="${t('search')}" aria-label="${t('search')}">
      <select id="pl-filter" aria-label="${t('subject')}">${options([['',t('all')],...labels.map(s=>[s,s])],subject)}</select></div>
      <div id="pl-results"></div><p class="pl-muted" data-storage-label>${storageLabel()}</p></section>`
    if(window.ProofAccount)root.querySelector('.pl-library .pl-bar').append(ProofAccount.button())
    $('pl-find').oninput=$('pl-filter').onchange=showLibrary
    showLibrary()
  }
  function settings() {
    const values=current?.prefs||prefs
    modal(t('prefs'),`<div class="pl-pair">${[['level',2],['style',0],['rigor',1],['coords',0]].map(([k,d])=>
      field(k,`<select name="${k}">${options(t(k+'s').split(',').map((label,i)=>[String(i),label]),values[k]??String(d))}</select>`)).join('')}</div>`+
      field('allow',input('allow',values.allow))+field('ban',input('ban',values.ban))+muted(t(online()?'manualInfo':'methodInfo')),'save',data=>{
        if(current){current.prefs=data; save()} else prefs=data
      })
  }
  function rename(p) {
    modal(t('rename'),field('name',input('name',tr(p.title),'autofocus required'))+field('subject',input('subject',tr(p.subject))),'save',d=>{
      if(!d.name.trim()) throw Error('invalid')
      if(tr(p.title)!==d.name.trim())p.title=editedText(p,d.name.trim())
      if(tr(p.subject)!==d.subject)p.subject=editedText(p,d.subject)
      save(p)
      if(current){update();translateProof('open')}else library()
    })
  }
  function importJSON() {
    modal(t('import'),field('choose','<input id="pl-file" type="file" accept=".json,application/json">')+
      field('paste','<textarea name="json" id="pl-json" rows="9" maxlength="2000000" required spellcheck="false"></textarea>'),'preview',d=>{
      previewImport(C.read(d.json))
      return false
    })
    $('pl-file').onchange=async e=>{
      const file=e.target.files[0]
      if(!file) return
      if(file.size>2000000) return error(Error('invalid'))
      $('pl-json').value=await file.text()
    }
  }
  function previewImport(data) {
    modal(t('preview'),`<strong>${math(data.problem)}</strong>`+outline(data.nodes),'applyNew',()=>newProject(data))
  }
  function outline(items) {
    return `<ol class="pl-list">${C.order(items).map(n=>`<li><strong>${math(n.title)}</strong><p>${math(n.text)}</p>
      ${n.latex&&!tr(n.text).includes(n.latex)?`<div class="pl-equation">${symbol(n.latex)}</div>`:''}
      ${n.detail?muted(math(n.detail)):''}</li>`).join('')}</ol>`
  }

  function readWhole() {
    if(reading()){
      const text=C.order(nodes()).map(n=>[tr(n.text),n.latex&&!tr(n.text).includes(n.latex)?'$$'+n.latex+'$$':'',
        tr(n.detail)].filter(Boolean).join('\n')).join('\n\n')
      return modal(t('readingAll'),muted(t('readingInfo'))+caution()+
        '<div class="pl-copy pl-reading-full">'+readableMath(text)+'</div>','copy',async()=>{await copy(text);return false})
    }
    if(current.repair&&current.mode==='tree'){
      const correction={...current.repair.correction,nodes:nodes()}
      return showRepair({...current.repair,correction},current.request,true)
    }
    if(current.request&&!ProofSolver.restricted(current.prefs||{})){
      const original=window.proveManifold(current.request)
      const review=original?.review||(original?.correction?original:null)
      if(review&&Array.isArray(current.problem)&&
        [original.statement,review.correction.statement].some(a=>a?.every((s,i)=>s===current.problem[i])))
        return showRepair(review,current.request,true)
    }
    const problem='<p>'+math(current.problem)+'</p>'
    const reference=current.source==='ai'&&current.request&&
      interpretedClaim(current.request,'',current.prefs)
    // Only pair exact, unchanged statements. This second derivation is
    // produced locally and is not a claim that the AI proof was verified.
    const matches=reference&&Array.isArray(current.problem)&&
      reference.statement.every((s,i)=>s===current.problem[i])
    const content=matches
      ?problem+'<h3>'+t('ruleReference')+'</h3>'+outline(reference.nodes)+
        '<h3>'+t('aiDraft')+'</h3>'+caution()+outline(nodes())
      :caution()+problem+outline(nodes())
    modal(t('whole'),content)
  }

  function workspace() {
    canvas?.destroy()
    root.innerHTML=`<section class="pl-work">
      <div id="pl-tools" class="pl-tools"></div>
      <div id="pl-translation" role="status" hidden></div>
      <div id="pl-reading" role="note" hidden></div>
      <div id="pl-desk" class="pl-desk">
        <aside id="pl-left"></aside>
        <div class="pl-handle" data-side="left"></div>
        <div id="pl-canvas"></div>
        <div class="pl-handle" data-side="right"></div>
        <aside id="pl-right"></aside>
      </div>
      <div id="pl-mobile" class="pl-mobile"></div>
    </section>`
    const v=graph()
    canvas=createProofCanvas($('pl-canvas'),{
      select:ids=>{active=ids;v.selected=ids;panels();tools();save(current,'view')},
      edit:id=>edit(node(id)),
      view:view=>{v.view=view;save(current,'view')},
      move:positions=>change(list=>list.forEach(n=>{if(positions[n.id])Object.assign(n,positions[n.id])})),
      connect:(a,b)=>link([a],b)
    })
    for(const handle of root.querySelectorAll('.pl-handle')) {
      handle.onpointerdown=e=>{
        handle.setPointerCapture(e.pointerId)
        const right=handle.dataset.side==='right'
        handle.onpointermove=ev=>{
          const w=right?innerWidth-ev.clientX:ev.clientX
          $('pl-desk').style.setProperty('--'+handle.dataset.side,Math.max(216,Math.min(innerWidth*.34,w))+'px')
        }
        handle.onlostpointercapture=()=>handle.onpointermove=null
      }
    }
    update(true)
  }
  function tools() {
    $('pl-tools').innerHTML=`<button data-act="home" class="pl-brand" aria-label="${t('home')}" title="${t('home')}">${A.mark}<span>ProofLab</span></button>
      <button data-act="rename" class="pl-name" title="${t('rename')}">${math(current.title)}</button>
      ${favoriteButton(current)}
      ${btn('switch',current.mode==='tree'?'MathGuide':'ProofTree',current.mode==='tree'?'guide':'tree','quiet pl-switch')}
      <i></i>${btn('undo','undo','undo','square quiet',historyBack.length?'':'disabled')}${btn('redo','redo','redo','square quiet',historyNext.length?'':'disabled')}
      ${btn('add','add','add','primary')}${btn('check','check','check','pl-check')}${btn('export','export','export','quiet')}
      ${btn('library','library','library','square quiet')}${btn('tips','tips','tips','square quiet pl-key')}
      `
  }
  function update(fresh=false) {
    const v=graph()
    v.selected=active
    const note=$('pl-reading')
    note.hidden=!reading()
    note.textContent=reading()?t('readingInfo'):''
    const local=nodes().map(n=>({...n,reading:reading(),title:tr(n.title),text:tr(n.text),status:n.status||(n.branch||n.pending?'pending':'')}))
    canvas.render({nodes:local,lang,selected:active,...(fresh?{view:v.view||null}:{})})
    tools(); panels()
  }
  function showSide(which) {
    const desk=$('pl-desk')
    if(matchMedia('(max-width: 900px)').matches) {
      desk.dataset.panel=which
    } else if(which!=='graph') desk.classList.toggle('hide-'+which)
  }
  function shownNote(note) {
    const q=typeof note.q==='string'?note.q.replace(/^DeepSeek · /,'AI · '):note.q
    return {...note,q}
  }
  function panels() {
    const v=graph(), n=selected()
    const guided=current.mode==='guide'
    const ex=example(current.example)
    const left=$('pl-left'), right=$('pl-right')
    const oldScroll=left.scrollTop
    const readable=!guided&&nodes().some(m=>m.type==='conclusion')
    $('pl-mobile').innerHTML=btn('left','problem','left')+btn('graph','diagram','tree')+btn('right','details','right')+
      (guided?btn('tutorial','tutorial','tips'):'')+
      (readable?btn('whole',reading()?'readingAll':'fullProof','library'):'')
    const origin=v.draft?'attemptTitle':ex?'demo':current.source==='ai'?'aiDraft':current.source==='model'?'modelProof':current.source==='rules'?'autoProof':'custom'
    left.innerHTML=`<div class="pl-bar"><span class="pl-caption">${guided?'MathGuide':'ProofTree'} · ${t(origin)}</span>${btn('left','left','left','square quiet')}</div>
      ${current.recognized?'<b>'+t('photoTitle')+'</b>':''}
      <div class="pl-copy">${current.recognized?readableMath(current.problem):math(current.problem)}</div>
      ${current.recognized?editPhotoButton():''}
      ${current.request?'<details class="pl-muted"><summary>'+t('typed')+'</summary><div class="pl-copy">'+esc(current.request)+'</div></details>':''}
      ${caution()}
      ${partsReturn?.id===current.id?btn('returnParts','returnParts','back','wide'):''}
      ${guided?btn('tutorial','tutorial','tips','wide pl-practice-help'):''}
      ${guided&&current.tree?.draft?btn('attempt','openAttempt','edit','wide'):''}
      ${readable?btn('whole',reading()?'readingAll':'whole','library','wide'):''}
      <div class="pl-bar"><strong>${t('outline')} · ${nodes().length}</strong>${btn('prefs','prefs','prefs','square quiet')}</div>
      <div class="pl-steps">${C.order(nodes()).map((item,i)=>`<button data-act="focus" data-id="${item.id}" class="${active.includes(item.id)?'on':''}">
        <small>${String(i+1).padStart(2,'0')}</small><span>${math(item.title)}</span>${item.status==='issue'||item.branch?'!':item.pending?'○':''}
        </button>`).join('')}</div>
      ${guided?'':btn('read',v.read?'read':'markRead','check',v.read?'on wide':'quiet wide')}
      ${!ex&&!guided&&!current.source?muted(t('noteTree')):''}
      <p class="pl-muted" data-storage-label>${storageLabel()}</p>`
    left.scrollTop=oldScroll
    right.innerHTML=`<div class="pl-bar"><strong>${t('details')}</strong>${btn('right','right','right','square quiet')}</div>
      ${active.length>1?`<p>${t('many')} · ${active.length}</p>`:n?nodeDetails(n,ex):muted(t('chooseNode'))}
      <div class="pl-stack">
        ${active.length?btn('forward','forward','add'):''}
        ${n&&active.length===1?btn('backward','backward','tree'):''}
        ${active.length&&nodes().some(x=>x.type==='goal'&&!active.includes(x.id))?btn('connect','connect','arrow'):''}
        ${online()&&n&&active.length===1?btn('aiNode','aiNode','manual','primary'):''}
        ${n&&active.length===1?btn('checkOne','checkOne','check'):''}
        ${n&&active.length===1?reviewButton():''}
        ${active.length&&nodes().length>active.length?btn('delete','remove','remove','quiet danger'):''}
      </div>
      ${n&&active.length===1?(n.notes||[]).map(note=>`<details><summary>${t(note.kind==='review'?'aiReview':'notes')}</summary>
        ${note.kind==='review'?muted(t('reviewScope')):''}<b>${txt(shownNote(note).q)}</b><p>${math(note.a)}</p></details>`).join(''):''}
      <details class="pl-advanced"><summary>${t('moreOptions')}</summary>${btn('manual','manual','manual','wide')}</details>`
    right.scrollTop=0
    for(const side of ['left','right']) {
      const tab='pl-tab-'+side
      $(tab)?.remove()
      $('pl-canvas').insertAdjacentHTML('beforeend',btn(side,side,side,'square pl-side-tab',`id="${tab}"`))
    }
    if($('pl-branch')) $('pl-branch').onchange=e=>change(list=>{
      list.find(m=>m.id===n.id).branch=e.target.value
      C.invalidate(list,[n.id])
    })
  }
  function nodeDetails(n,ex) {
    const demo=window.ProofSolutions?.[current.example]
    return `<div class="pl-node">
      <div class="pl-bar"><span class="pl-caption">${t(reading()?'readingStep':n.type)}</span>${btn('edit','edit','edit','quiet square')}</div>
      <h3>${math(n.title)}</h3>
      ${n.latex?`<div class="pl-equation">${symbol(n.latex)}</div>`:''}
      <p>${math(n.text)}</p>
      ${n.detail?`<div class="pl-reason"><b>${t('reason')}</b><p>${math(n.detail)}</p></div>`:''}
      ${n.status?`<p class="pl-flag">${t(n.status)} ${n.report?t(n.report):''}</p>`:''}
      ${n.pending?btn('done','done','check','wide'):''}
      ${n.from.length?`<div class="pl-reason"><b>${t(reading()?'readingPrev':'dep')}</b>${n.from.map(id=>`<button data-act="focus" data-id="${id}" class="pl-link">${math(node(id).title)} ${icons('arrow')}</button>`).join('')}
        ${btn('fold',n.collapsed?'expand':'fold','tree','quiet wide')}</div>`:''}
      ${current.mode==='guide'?`<select id="pl-branch" aria-label="${t('branch')}">${options(['','stuck','flaw','need','abandon'].map(k=>[k,t(k||'active')]),n.branch||'')}</select>`:''}
      ${current.mode==='tree'&&demo?.mistake&&n.type==='conclusion'?`<details><summary>${t('mistake')}</summary>${math(demo.mistake)}</details>`:''}
      ${current.mode==='guide'&&(n.type==='goal'||n.pending||n.hint)?hintBox(n,ex):''}
    </div>`
  }
  function hintBox(n,ex) {
    const level=n.hint||0
    const hints=Array.from({length:level},(_,i)=>n.hintHistory?.[i]||(n.id==='g'&&ex&&ex.hints[i]))
    const names=t('hintNames').split(',')
    return `<div class="pl-hints">
      <div class="pl-bar"><b>${icons('hint')} ${t('hint')}</b><span>${level} / 5</span></div>
      <div class="pl-meter">${[1,2,3,4,5].map(k=>`<i class="${k<=level?'on':''}"></i>`).join('')}</div>
      ${hints.map((hint,i)=>hint?`<details ${i===level-1?'open':''}><summary>${i+1}. ${names[i]}</summary>${math(hint)}</details>`:'').join('')}
      ${n.hintHistory?.some(Boolean)?muted(t('hintKept')):''}
      ${btn('hint',level===5?'reopenSolution':level===4?'solution':level?'nextHint':'hint','hint','wide')}
      </div>`
  }
  function rememberHint(n,level,text) {
    if(text){
      n.hintHistory||=[]
      n.hintHistory[level-1]=text
    }
    n.hint=Math.max(n.hint||0,level)
    save()
    panels()
  }
  function showHint(n,level) {
    modal(t('hintNames').split(',')[level-1],'<div class="pl-copy">'+math(n.hintHistory[level-1])+
      '</div>'+muted(t('hintKept'))+btn('close','close','','wide'))
  }
  function change(editFn,sel=active) {
    const v=graph(), revised=C.clone(v.nodes)
    try {editFn(revised); C.order(revised)} catch(err) {error(err);return false}
    const previousText=translatedProof(current)?translation.key(current):null
    historyBack.push({nodes:v.nodes,selected:active})
    if(historyBack.length>60) historyBack.shift()
    historyNext=[]
    v.nodes=revised; v.read=false
    active=sel.filter(id=>node(id))
    update();save()
    if(previousText!==null&&previousText!==translation.key(current))translateProof('open')
    return true
  }
  function undo(redo=false) {
    const from=redo?historyNext:historyBack, to=redo?historyBack:historyNext
    if(!from.length) return
    const previousText=translatedProof(current)?translation.key(current):null
    to.push({nodes:nodes(),selected:active})
    const previous=from.pop()
    graph().nodes=previous.nodes
    active=previous.selected
    update(); save()
    if(previousText!==null&&previousText!==translation.key(current))translateProof('open')
  }
  function link(ids,b) {
    if(!node(b)||ids.every(id=>node(b).from.includes(id))) return
    return change(list=>{
      const n=list.find(n=>n.id===b)
      n.from=[...new Set([...n.from,...ids])]
      C.invalidate(list,[b])
    },[b])
  }
  function edit(original,action='add') {
    const n=original||{id:C.id(),from:action==='forward'?[...active]:[],type:action==='backward'?'goal':'deduction',pending:action==='backward'}
    const targets=nodes().filter(x=>x.id!==n.id)
    modal(t(original?'edit':action),field('type',`<select name="type">${options(C.types.map(k=>[k,t(k)]),n.type)}</select>`)+
      field('title',input('title',tr(n.title),'autofocus'))+field('text',area('text',tr(n.text),'id="pl-statement"'))+
      field('latex',input('latex',n.latex,'id="pl-formula" spellcheck="false"'))+
      '<div class="pl-preview" id="pl-equation" hidden></div>'+
      field('reason',area('detail',tr(n.detail)))+
      (targets.length?`<fieldset><legend>${t('dep')}</legend>${targets.map(m=>`<label><input type="checkbox" name="from" value="${m.id}" ${n.from.includes(m.id)?'checked':''}>${math(m.title)}</label>`).join('')}</fieldset>`:'')+
      `<label><input type="checkbox" name="pending" ${n.pending?'checked':''}>${t('pending')}</label>`,
      'save',(d,f)=>{
        if(!d.text.trim()&&!d.latex.trim()) throw Error('invalid')
        const data={...n,type:d.type,from:f.getAll('from'),pending:!!d.pending,latex:d.latex.trim()}
        for(const key of ['text','title','detail']) data[key]=n[key]&&tr(n[key])===d[key]?n[key]:d[key].trim()
        data.title||=t(data.type)
        data.text||='$'+data.latex+'$'
        if(translatedProof(current))for(const k of ['title','text','detail']){
          if(data[k]!==n[k])data[k]=editedText(current,data[k])
        }
        const ok=change(list=>{
          if(!original) list.push(data)
          else Object.assign(list.find(m=>m.id===n.id),data)
          if(action==='backward') {
            const target=list.find(m=>m.id===active[0])
            target.from.push(n.id)
            target.pending=true
          }
          C.invalidate(list,[n.id])
        },[n.id])
        if(ok) {showSide('graph'); if(!original)canvas.fit()}
        return ok
      })
    const live=()=>{
      const formula=$('pl-formula'), statement=$('pl-statement')
      preview(formula.value?formula:statement,$('pl-equation'),!!formula.value)
    }
    $('pl-formula').oninput=$('pl-statement').oninput=live; live()
  }
  function removeNodes() {
    if(!active.length||active.length===nodes().length) return
    modal(t('remove'),muted(t('deleteConfirm')),'remove',()=>change(list=>{
      for(let i=list.length-1;i>=0;i--) if(active.includes(list[i].id)) list.splice(i,1)
      const affected=list.filter(n=>n.from.some(id=>active.includes(id)))
      affected.forEach(n=>{n.from=n.from.filter(id=>!active.includes(id));n.pending=true})
      C.invalidate(list,affected.map(n=>n.id))
    },[]))
  }
  function reviewButton() {
    return btn('review',online()?'aiReview':'manualReview','manual','wide')
  }
  function check(target) {
    if(reading())return modal(t(target?'checkOne':'check'),muted(t('readingInfo'))+
      (active.length===1?reviewButton():''))
    const report=C.audit(nodes(),target)
    change(list=>list.forEach(n=>{
      if(report.has(n.id)) {
        n.report=report.get(n.id)
        n.status=n.report?'issue':'linked'
      }
    }))
    // noPath also has a legacy summary key. Display each affected goal once.
    const issues=[...report].filter(([id,r])=>r&&(id||r!=='noPath'))
    const n=active.length===1&&selected()
    const summary=issues.length?issues.map(([id,r])=>id?
      `<div><button type="button" class="pl-link" data-act="inspect" data-id="${id}">
        <b>${math(node(id).title)}</b>${icons('arrow')}</button><p>${t(r)}</p></div>`:
      `<p><b>${t('problem')}</b><br>${t(r)}</p>`).join(''):`<strong>${t('ok')}</strong>`
    modal(t(target?'checkOne':'check'),summary+'<p>'+t('disclaimer')+'</p>'+
      (n?'<div class="pl-reason"><b>'+t('selectedStep')+'</b>'+math(n.title)+'</div>'+reviewButton():''))
  }

  function switchMode() {
    if(current.mode==='tree') {
      if(current.guide) {
        current.mode='guide';openProject(current);return
      }
      const optional=nodes().filter(n=>!['hypothesis','goal','conclusion'].includes(n.type))
      modal(t('practice'),muted(t('practiceInfo'))+(optional.length?`<fieldset>${optional.map(n=>
        `<label><input name="keep" value="${n.id}" type="checkbox">${math(n.title)}</label>`).join('')}</fieldset>`:''),
        'practice',(_,f)=>{
          const keep=f.getAll('keep')
          const exercise=C.clone(nodes()).filter(n=>keep.includes(n.id)||['hypothesis','goal','conclusion'].includes(n.type))
          for(const n of exercise) {
            const goal=['goal','conclusion'].includes(n.type)
            if(goal) {
              // Never reuse the text of a solved conclusion in the exercise.
              const given=n.id==='g'?example(current.example)?.nodes.find(x=>x.id==='g'):null
              n.type='goal'; n.text=given?.text||current.problem; n.title=given?.title||t('goal')
              n.latex=given?.latex||''; n.detail=''; n.from=[]
            } else n.from=n.from.filter(id=>exercise.some(x=>x.id===id))
            for(const key of ['x','y','notes','report','status','hint','hintHistory','branch','collapsed']) delete n[key]
          }
          if(!exercise.some(n=>n.type==='goal')) exercise.push({type:'goal',id:C.id(),text:current.problem,title:t('goal'),from:[]})
          current.guide={nodes:exercise};current.mode='guide';openProject(current,true)
        })
    } else {
      modal('ProofTree',muted(t('treeInfo'))+(current.tree?btn('readRef',current.tree.draft?'openAttempt':'readRef','tree'):''),'organize',()=>{
        const result=C.clone(C.order(nodes()))
        const audit=C.audit(result)
        for(const n of result) {
          delete n.x; delete n.y; n.collapsed=false
          if(n.type==='goal'&&!audit.get(n.id)) n.type='conclusion'
          if(audit.get(n.id)) {n.status='issue';n.report=audit.get(n.id)}
        }
        const fresh={...current,tree:{nodes:result},mode:'tree'}
        if(current.tree) {
          delete fresh.favorite
          fresh.id=C.id();fresh.created=Date.now()
          fresh.title=tr(current.title)+' · '+t('copySuffix')
        }
        openProject(C.clone(fresh),true)
      })
    }
  }
  async function hint() {
    if(current.mode!=='guide') return
    const n=selected()
    if(!n||active.length!==1||(n.type!=='goal'&&!n.pending&&!n.hint)) return
    const ex=n.id==='g'&&example(current.example), next=Math.min(5,(n.hint||0)+1)
    const project=current
    if(n.hintHistory?.[next-1])return showHint(n,next)
    if(next===5 && (ex||(!current.tree?.draft&&current.tree?.nodes.some(m=>m.id===n.id&&m.type==='conclusion')))) {
      const answer=ex?(await reference(ex.id)).nodes:current.tree.nodes
      if(current!==project||selected()!==n) return
      if(n.hint!==5)rememberHint(n,5)
      modal(t('reference'),outline(answer))
    } else {
      if(!ex){
        if(online())return askNode('hint',next)
        return toast('noResult')
      }
      rememberHint(n,next)
    }
  }

  function assistant(preselect) {
    const n=selected(), guided=current.mode==='guide'
    const actions=guided?['hint','ask','review','why','recall','example']:['generate','split','why','recall','example','ask','review']
    const opt=n?actions:guided?['ask','review']:['generate']
    const choose=preselect||(n&&n.type!=='goal'?guided?'ask':'why':opt[0])
    modal(t('manual'),muted(t('how'))+field('type',`<select name="task" id="pl-task">${options(opt.map(k=>[k,t(k)]),choose)}</select>`)+
      '<p id="pl-review-scope" hidden>'+t('reviewScope')+'</p>'+
      field('question',area('question','','id="pl-question"'))+
      `<details><summary>${t('preview')}</summary><textarea rows="6" id="pl-prompt" readonly></textarea></details>`+
      btn('prompt','prompt','copy','wide')+field('reply','<textarea rows="5" name="answer" id="pl-reply" required maxlength="2000000"></textarea>'),
      'next',d=>{
        if(!d.answer.trim()) throw Error('invalid')
        if(d.task==='generate') {
          const data=C.read(d.answer)
          previewImport({...data,mode:'tree',prefs:current.prefs})
          return false
        }
        if(d.task==='split') {
          previewPatch(n,d.answer);return false
        }
        if(d.answer.length>16000) throw Error('invalid')
        const dest=n||nodes()[0]
        const review=d.task==='review'
        const note={q:d.question.trim()||t(d.task),a:d.answer.trim(),...(review?{kind:'review'}:{})}
        modal(t('preview'),(review?'<b>'+t('reviewScope')+'</b>':'')+math(note.a),'save',()=>change(list=>{
          const dst=list.find(x=>x.id===dest.id)
          ;(dst.notes||=[]).push(note)
        }))
        return false
      })
    function generatePrompt() {
      const task=$('pl-task').value
      $('pl-review-scope').hidden=task!=='review'
      const pref=current.prefs
      const settings=parameters(pref)
      const context=nodes().filter(m=>m.type==='hypothesis'||n?.id===m.id||n?.from.includes(m.id)||
        (task!=='review'&&(m.type==='goal'||m.from.includes(n?.id))))
        .map(m=>({id:m.id,type:m.type,title:tr(m.title),text:tr(m.text),latex:m.latex,reason:tr(m.detail),from:m.from,pending:m.pending}))
      const payload={problem:tr(current.problem),preferences:settings,target:n?.id,context,history:n?.notes?.slice(-3).map(shownNote),question:$('pl-question').value}
      if(task==='review'){
        delete payload.history
        if(!payload.question.trim())payload.question=t('reviewQuestion')
      }
      const format='A node is {"id":"a","type":"hypothesis","title":"...","text":"...","latex":"x","detail":"...","from":[]}. Types: '+C.types.join(', ')+'. Unique ASCII ids. from = joint premises pointing towards this conclusion. No cycles. Use $...$ in prose. Escape JSON backslashes.'
      let instruction='Respond in '+tr(['Simplified Chinese','English','Japanese'])+'. '+t(task)+'. Do not invent assumptions or results. Respect excluded methods. State gaps explicitly. Never claim formal verification. '
      if(task==='generate') instruction+='Build one proof with 5-10 nodes. Return only JSON {"title":"...","problem":"...","nodes":[...]}. '+format
      else if(task==='split') instruction+='Propose only new intermediate steps deriving the target from its current premises. Return only JSON {"addedNodes":[...],"from":["newId"]}. from replaces incoming edges of the target only. '+format
      else instruction+='Reply as plain text with $...$ math. Only discuss this step.'
      if(guided) {
        const level=n?.hint||1
        instruction+=' Strict hint level '+level+'/5. '+['Only draw attention to an observation. No strategy, theorem or construction.','Recall relevant definitions only. No strategy.','Outline a strategy only.','Give one key step, leave the rest to the student.','You may give a solution for this goal.'][level-1]+' Do not exceed this level even when asked. Do not repeat completed steps.'
      }
      $('pl-prompt').value=instruction+'\n'+JSON.stringify(payload,null,2)
    }
    $('pl-task').onchange=$('pl-question').oninput=generatePrompt
    generatePrompt()
  }
  function previewPatch(target,raw) {
    const patch=C.parseJSON(raw)
    if(!Array.isArray(patch?.addedNodes)||!patch.addedNodes.length||!Array.isArray(patch.from)||!patch.from.length) throw Error('invalid')
    const added=patch.addedNodes.map(C.cleanNode)
    const ids=new Set(added.map(x=>x.id)), allowed=new Set([...ids,...target.from])
    if([...added.flatMap(n=>n.from),...patch.from].some(id=>!allowed.has(id))||
      added.some(n=>['hypothesis','goal','conclusion'].includes(n.type))||!patch.from.some(id=>ids.has(id))) throw Error('badLink')
    const modify=list=>{
      list.push(...added)
      list.find(n=>n.id===target.id).from=patch.from
      C.invalidate(list,[target.id])
    }
    const next=C.clone(nodes())
    modify(next)
    const upstream=new Set()
    for(const n of C.order(next).reverse()) if(n.id===target.id||upstream.has(n.id)) n.from.forEach(id=>upstream.add(id))
    if([...allowed].some(k=>!upstream.has(k))) throw Error('badLink')
    modal(t('preview'),`<b>${math(target.title)}</b>`+added.map(n=>`<p>${math(n.title)} · ${math(n.text)}</p>`).join(''),'apply',()=>{
      const ok=change(modify)
      if(ok)canvas.fit()
      return ok
    })
  }
  function exportVersion() {
    const expand=nodes().some(n=>n.collapsed)?
      '<label><input type="checkbox" id="pl-expand-png" checked>'+t('expandPNG')+'</label>':''
    modal(t('export'),'<div class="pl-image-export">'+btn('png','graphPNG','tree','primary wide')+
      muted(t('pngInfo'))+expand+'</div>'+muted(t('current'))+(window.ProofAccount?btn('saveCloud','cloudSave','library','wide'):'')+btn('json','backup','export','wide')+
      `<h3>LaTeX</h3><label><input type="checkbox" id="pl-explain" checked>${t('include')}</label>`+
      btn('snippet','snippet','copy','wide')+btn('full','full','export','wide')+
      '<textarea rows="6" readonly id="pl-source" hidden></textarea>')
  }
  async function graphImage() {
    const button=dialog.querySelector('[data-act=png]')
    if(!button||button.disabled)return
    const expand=$('pl-expand-png')?.checked
    const snapshot=nodes().map(n=>({...n,reading:reading(),title:tr(n.title),text:tr(n.text),collapsed:expand?false:n.collapsed}))
    button.disabled=true
    button.querySelector('span').textContent=t('pngBusy')
    $('pl-error').textContent=''
    try{
      const blob=await ProofGraphImage(snapshot,lang,$('pl-canvas').clientWidth)
      if(button.isConnected&&dialog.open)download(blob,'.png','image/png')
    }catch{
      if(button.isConnected&&dialog.open)error(Error('pngFail'))
    }finally{
      button.disabled=false
      button.querySelector('span').textContent=t('graphPNG')
    }
  }
  function exporting(type) {
    const {title,problem,mode,subject,example,prefs}=current
    const data={title,problem,mode,subject,example,prefs,source:current.source,proofLanguage:current.proofLanguage,reading:reading()||undefined,nodes:nodes()}
    if(type==='json'){
      data.nodes=data.nodes.map(n=>n.notes?{...n,notes:n.notes.map(shownNote)}:n)
      return download(JSON.stringify(data,null,2),'.json','application/json')
    }
    const tex=C.tex(data,lang,type==='full',$('pl-explain').checked)
    $('pl-source').hidden=false; $('pl-source').value=tex
    if(type==='full') download(tex,'.tex','text/plain')
    else return copy(tex)
  }
  function shortcutHelp() {
    modal(t('tips'),[['N','add'],['F','fit'],['H','hint'],['Delete','remove'],['Ctrl + Z','undo'],['Ctrl + Shift + Z','redo'],['Ctrl + S','save'],['Ctrl + Enter','apply']].map(([k,v])=>`<div class="pl-bar"><span>${t(v)}</span><kbd>${k}</kbd></div>`).join('')+muted(t('chooseNode')))
  }
  async function act(key,id) {
    const p=id?projects.get(id):current
    switch(key) {
      case 'translate':return translateProof('confirm')
      case 'stopTranslation':return translateProof('open')
      case 'home': return home()
      case 'library': return library()
      case 'libraryFilter':favoritesOnly=id==='favorites';return showLibrary()
      case 'favorite':return toggleFavorite(p)
      case 'mode': {
        mode=id; const focus=document.activeElement
        for(const b of root.querySelectorAll('[data-act=mode]')) b.setAttribute('aria-pressed',String(b.dataset.id===mode))
        root.querySelector('.pl-section span').innerHTML=t(mode)+' '+icons(mode)
        updateEntry()
        preview($('pl-input'),$('pl-live'))
        focus.focus()
        if(mode==='guide')offerTutorial()
        return
      }
      case 'start': return start()
      case 'photoEdit': return editPhoto()
      case 'aiNode': return askNode()
      case 'formats': return formats()
      case 'revise': dialog.close(); $('pl-input').focus();return
      case 'quickSample':case 'sample': {
        // Open the demonstration on its own. Keep any unsolved draft intact.
        const value=key==='quickSample'?t('quickExample'):tr(ProofSolver.samples[Number(id)][1])
        const result=ProofSolver.local(value)
        if(!result?.nodes)throw Error('unavailable')
        dialog.close()
        return newProject({...result,problem:result.statement||value,mode:'tree',prefs:{}})
      }
      case 'whole':return readWhole()
      case 'returnParts':if(partsReturn?.id===current.id)return partsReturn.reopen();return
      case 'example': return startExample(example(id))
      case 'prefs': return settings()
      case 'close': return dialog.close()
      case 'import': return importJSON()
      case 'open': return openProject(p)
      case 'rename': return rename(p)
      case 'duplicateProject': {
        const x=C.clone(p)
        delete x.favorite
        favoritesOnly=false
        x.id=C.id(); x.created=Date.now(); x.title=tr(x.title)+' · '+t('copySuffix')
        save(x);library();return
      }
      case 'removeProject': return modal(t('remove'),muted(shared()?storageText('erase'):t('erase'))+
        `<b>${math(p.title)}</b>`,'remove',()=>removeProject(p))
      case 'tips': return shortcutHelp()
      case 'tutorial':return tutorial()
      case 'left':case 'right':case 'graph':return showSide(key)
      case 'undo':case 'redo': return undo(key==='redo')
      case 'add':case 'forward':case 'backward': return edit(null,key)
      case 'connect': {
        const goals=nodes().filter(n=>n.type==='goal'&&!active.includes(n.id))
        if(goals.length===1) return link(active,goals[0].id)
        return modal(t('connect'),field('goal',`<select name="goal">${options(goals.map(n=>[n.id,tr(n.title)]))}</select>`),'apply',d=>link(active,d.goal))
      }
      case 'edit': return edit(selected())
      case 'delete': return removeNodes()
      case 'done': return change(list=>{
        list.find(n=>n.id===active[0]).pending=false
        C.invalidate(list,active)
      })
      case 'fold':return change(list=>{
        const n=list.find(n=>n.id===active[0])
        n.collapsed=!n.collapsed
      })
      case 'read':graph().read=!graph().read;save();panels();return
      case 'focus':active=[id];update();canvas.focus(id);showSide('graph');save(current,'view');return
      case 'check':return check()
      case 'checkOne':return check(active[0])
      case 'review':return online()?askNode('review'):assistant('review')
      case 'inspect':dialog.close();return act('focus',id)
      case 'hint':return hint()
      case 'switch':return switchMode()
      case 'attempt':case 'readRef':dialog.close();current.mode='tree';return openProject(current)
      case 'manual':return assistant()
      case 'prompt':return copy($('pl-prompt').value)
      case 'export':return exportVersion()
      case 'saveCloud': {
        const snapshot=cloudCopy(current)
        dialog.close()
        return ProofAccount.save(snapshot.data,snapshot.title)
      }
      case 'png':return graphImage()
      case 'snippet':case 'full':case 'json':return exporting(key)
    }
  }
  function run(key,id) {act(key,id).catch(error)}
  for(const el of [root,dialog]) el.addEventListener('click',event=>{
    const b=event.target.closest('button[data-act]')
    if(b) run(b.dataset.act,b.dataset.id)
  })
  document.addEventListener('keydown',event=>{
    if(event.isComposing||$('pl-account')?.open) return
    const ctrl=event.ctrlKey||event.metaKey, k=event.key.toLowerCase()
    if(ctrl&&k==='enter') {
      if(dialog.open&&modalSubmit){event.preventDefault();$('pl-form').requestSubmit()}
      else if(!dialog.open&&pane==='home'){event.preventDefault();run('start')}
      return
    }
    if(dialog.open||pane!=='work'||event.target.closest('input,textarea,select,[contenteditable],math-field'))return
    if(ctrl&&k==='z'){event.preventDefault();undo(event.shiftKey)}
    else if(ctrl&&k==='s'){event.preventDefault();save(current,'manual')}
    else if(!ctrl&&!event.altKey) {
      if(k==='n')run('add')
      if(k==='f')canvas.fit()
      if(k==='h'&&!event.repeat) {
        if(selected()?.hint===4) {
          if(matchMedia('(max-width: 900px)').matches) showSide('right')
          root.querySelector('[data-act=hint]')?.focus()
        } else run('hint')
      }
      if(k==='delete')run('delete')
      if(k==='escape'){active=[];update()}
    }
  })
  const translation=window.ProofTranslation
  let autoTranslate=new WeakMap()
  let translating=null
  function stopTranslation(){
    translating?.abort()
    translating=null
    const bar=$('pl-translation')
    if(bar)bar.hidden=true
  }
  window.addEventListener('pagehide',stopTranslation)
  function translatedProof(p){
    return translation&&p?.mode==='tree'&&!p.tree.draft&&['ai','model'].includes(p.source)
  }
  function showTranslation(text,action,label){
    const bar=$('pl-translation')
    if(!bar)return
    bar.hidden=false
    bar.innerHTML='<span>'+esc(text)+'</span>'+(action?
      '<button class="pl-btn quiet" data-act="'+action+'">'+esc(label)+'</button>':'')
  }
  function offerTranslation(plan,message=''){
    const hint=tr(['可将这份证明的文字发给模型翻译。','Send the text of this proof for translation.','この証明の文章をモデルに送信して翻訳できます。'])
    const count=plan.batches.length
    showTranslation(message||hint,'translate',tr(['翻译 · '+count+' 次','Translate · '+count+(count===1?' call':' calls'),'翻訳 · '+count+'回']))
  }
  async function translateProof(trigger){
    stopTranslation()
    const p=current,target=lang
    if(!translatedProof(p))return
    let plan
    try{plan=translation.plan(p,target)}
    catch{return showTranslation(tr(['无法翻译这份证明。已保留原文。','Could not translate this proof. The original is intact.','翻訳できませんでした。原文を保持しています。']))}
    const count=plan.batches.length
    if(!count)return
    const automatic=autoTranslate.get(p)===plan.before
    // A page load, imported document or an edit must never silently send
    // stored proof text to a model. Only the current, unedited answer can
    // translate immediately on an explicit change of language.
    if(trigger==='open'||trigger!=='confirm'&&(!automatic||count>1))return offerTranslation(plan)
    const job=translating=new AbortController()
    const active=()=>translating===job&&!job.signal.aborted&&p===current&&lang===target&&p.mode==='tree'
    const results=[]
    try{
      if(!online())await checkService()
      if(!active())return
      if(!online())throw Error('aiNetwork')
      for(const [i,lines] of plan.batches.entries()){
        if(!active())return
        showTranslation(tr(['正在翻译证明，保留公式和推导顺序','Translating the proof with formulas and steps intact','数式と手順を保ったまま証明を翻訳中'])+
          ' · '+(i+1)+' / '+count,'stopTranslation',t('cancel'))
        const reply=await ProofAI.submit('assist',{task:'translate',language:target,lines},job.signal)
        if(!active())return
        results.push(...reply.translations)
      }
      plan.apply(results)
      if(automatic)autoTranslate.set(p,translation.key(p))
      stopTranslation()
      update()
      if(dialog.open&&dialog.querySelector('.pl-list,.pl-repair,.pl-reading-full'))readWhole()
      save()
    }catch(err){
      if(!active())return
      const cause=err.message==='aiNetwork'?tr(['翻译需要联网，已保留原文。','Connect to translate. The original is intact.','翻訳には接続が必要です。原文を保持しています。']):
        ['aiDaily','aiQuota','aiBusy','aiDeclined','aiNotice','aiTimeout'].includes(err.message)?t(err.message):''
      offerTranslation(plan,cause||tr(['译文未通过检查，已保留原文。','Could not verify the translation. The original is intact.','翻訳を確認できなかったため、原文を保持しています。']))
    }finally{
      if(translating===job)translating=null
    }
  }
  function editedText(p,text){
    return text&&translatedProof(p)?translation.tuple(text,lang):text
  }
  document.addEventListener('site:language',e=>{
    if(lang===e.detail)return
    lang=e.detail
    if(pane==='work'){
      update()
      translateProof('switch')
    }
    else if(pane==='library')library()
    else home()
  })
  // A cloud copy is an explicit snapshot of the visible version. Never send
  // a browser DB record, photos, private Q&A, hidden solutions or another draft.
  function cloudCopy(p){
    const {title,problem,subject,example,source,mode}=p
    const data=C.read(JSON.stringify({title,problem,mode,subject,example,source,proofLanguage:p.proofLanguage,reading:p.reading,
      nodes:p[mode].nodes.map(({notes,hintHistory,...n})=>n)}))
    return {id:p.id,title:tr(p.title).slice(0,240),updated:p.updated,data}
  }
  window.ProofAccount?.init({lang,math,api:ProofAI.accountApi,shared,setShared,clearPrivate,
    projects:()=>byDate().map(cloudCopy),
    open:data=>newProject(C.read(JSON.stringify(data)))})
  document.addEventListener('prooflab:account',()=>{
    autoTranslate=new WeakMap()
    if(translating)translateProof('open')
    checkService()
  })
  try {
    if(!shared()){
      const stored=await store('getAll')
      stored.forEach(p=>rememberVersion(p))
    }
  } catch {storageFailed=true;toast('storage')}
  const match=location.hash.match(/^#project\/([\w-]+)$/)
  if(match&&projects.has(match[1])) openProject(projects.get(match[1]))
  else if(location.hash==='#library') library()
  else if(location.hash==='#sphere-degree'&&window.proveSphereDegree?.example){
    const proof=window.proveSphereDegree.example()
    adopt({...proof,nodes:ProofSolver.checked(proof.nodes),source:'rules'},'','')
  }
  else home()
  checkService()
  window.addEventListener('online',checkService)
})()

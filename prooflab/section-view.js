// Keep the most recent multipart answer in this tab. Selecting another
// part only changes visibility; the queue owns all requests.
(function(){
  'use strict'
  let last
  function history(parts,index){
    const earlier=[]
    let remaining=12000
    for(const item of parts.slice(0,index).reverse()){
      if(!item.done||item.answer.length>remaining)continue
      earlier.unshift({id:item.id,answer:item.answer})
      remaining-=item.answer.length
    }
    return earlier
  }
  function open(data,sections,signal,ui){
    const {dialog,modal,t,esc,math,copy,outline,muted,error}=ui
    const key=JSON.stringify(data)
    if(last?.key!==key)last={key,parts:sections.map(s=>({...s})),selection:-1}
    const parts=last.parts
    if(!ui.returning)parts.forEach(p=>{p.failure=''})
    const source=[data.given,data.problem].filter(Boolean).join('\n')
    // A damaged eccentricity is impossible literally. Make the conditional
    // calculation visible even when the reader opens just one part.
    const raw=data.problem.replace(/[\s\x60$]/g,'')
    const ambiguous=!data.given&&/椭圆/.test(raw)&&/离心率(?:为|是|=|e=)223(?![\d./])/.test(raw)
    const note=ambiguous?t('eccentricityNote'):''
    if(note)data.interpretation=note
    const original='<details><summary>'+t('partsOriginal')+'</summary><p>'+esc(source)+'</p></details>'
    const button=(id,label)=>'<button type="button" data-part="'+id+'" aria-pressed="'+(id===-1)+'">'+
      '<span>'+esc(label)+'</span>'+(id===-1?'':'<i aria-hidden="true"></i>')+'</button>'
    modal(t('partsTitle'),
      '<div class="pl-part-view"><div class="pl-part-meta"><span role="status"></span>'+
      '<button class="pl-btn quiet" type="button" data-pause></button></div>'+
      '<div class="pl-part-grid"><nav aria-label="'+t('partsMenu')+'">'+button(-1,t('partsAll'))+
      parts.map((p,i)=>button(i,p.id)).join('')+'</nav>'+
      '<div class="pl-part-reader" tabindex="0">'+original+(note?'<p class="pl-part-note">'+math(note)+'</p>':'')+
      parts.map((p,i)=>'<section><h3>'+esc(p.id)+'</h3><p class="pl-part-prompt">'+
        math(p.question.replace(/\x60([^\x60\n]+)\x60/g,'$1'))+'</p><div class="pl-part-answer"></div></section>').join('')+
      muted(t('aiCaution'))+'</div></div><div class="pl-part-foot">'+muted(t('partsUsage'))+
      '<button class="pl-btn" type="button" data-copy>'+t('partsCopy')+'</button></div></div>')
    const view=dialog.querySelector('.pl-part-view')
    const reader=view.querySelector('.pl-part-reader')
    const blocks=[...reader.querySelectorAll('section')]
    const buttons=[...view.querySelectorAll('[data-part]')]
    const pause=view.querySelector('[data-pause]')
    const progress=view.querySelector('[role=status]')
    const copyButton=view.querySelector('[data-copy]')
    let selected=-1,working=false,paused=ui.returning,request=null,active=-1,phase='aiWait'
    const alive=()=>!signal.aborted&&dialog.open&&view.isConnected
    const visible=i=>selected===-1||selected===i
    const answered=p=>p.done||p.clarify
    function update(){
      const count=parts.filter(p=>p.done).length
      const status=active>=0?' · '+parts[active].id+' '+t(phase):''
      progress.textContent=t('partsDone')+' '+count+' / '+parts.length+status
      pause.hidden=!working&&!parts.some(p=>!answered(p)&&!p.failure)
      pause.disabled=paused&&working
      pause.textContent=t(paused?'partResume':'partStop')
      copyButton.disabled=!parts.some((p,i)=>visible(i)&&p.answer)
      parts.forEach((p,i)=>{
        const running=active===i
        const label=p.done?'partsDone':p.clarify?'partCheck':p.failure?'partFailed':
          running?phase:'partWait'
        const btn=buttons[i+1]
        btn.dataset.state=p.done?'done':p.failure||p.clarify?'failed':running?'active':'waiting'
        btn.setAttribute('aria-label',p.id+' '+t(label))
        btn.title=t(label)
        const box=blocks[i].lastElementChild
        if(p.graph){
          if(!box.querySelector('[data-act=viewAnswer]')){
            box.innerHTML=p.html+ui.answerLink(p.graph)
            box.querySelector('[data-act=viewAnswer]').onclick=e=>{
              e.stopPropagation()
              if(working)return
              last.selection=selected
              try{ui.viewAnswer(p.graph,p)}catch(err){error(err)}
            }
          }
          // Opening a project closes the dialog and aborts its request.
          // Wait for the queue or a deliberate pause before leaving it.
          const link=box.querySelector('[data-act=viewAnswer]')
          link.disabled=working
          link.title=working?t('graphWait'):''
          return
        }
        if(p.answer&&box.dataset.complete==='yes')return
        if(p.answer){
          box.innerHTML=p.html
          if(p.review){
            box.insertAdjacentHTML('beforeend',ui.repairLink(p.review))
            box.querySelector('[data-act=viewRepair]').onclick=e=>{
              e.stopPropagation()
              last.selection=selected
              try{ui.viewRepair(p.review,p)}catch(err){error(err)}
            }
          }
          box.dataset.complete='yes'
        }else if(p.failure){
          const code=p.failure==='aiLength'?'partsLength':['aiQuota','aiDaily','aiPhotoDaily','aiNotice','aiDeclined','aiTimeout','aiBusy','aiInput'].includes(p.failure)?
            p.failure:['aiFormat','aiEmpty','aiGraph'].includes(p.failure)?'aiIncomplete':'aiUpstream'
          const message=p.failure==='aiConflict'?t('aiConflict'):(p.reviewFailed?t('reviewFailed')+' ':'')+t(code)
          box.innerHTML=(p.reviewFailed?'<h4>'+t('undecided')+'</h4>':'')+'<p class="pl-part-error">'+message+'</p>'+
            (['aiInput','aiQuota','aiDaily','aiPhotoDaily','aiNotice','aiDeclined','aiDenied','aiMissing'].includes(p.failure)?'':
              '<button type="button" class="pl-btn" data-retry="'+i+'" '+(working?'disabled':'')+'>'+t('partRetryBtn')+'</button>')
        }else box.innerHTML='<p class="pl-part-state">'+(running?'<progress></progress>':'')+t(label)+'</p>'
      })
    }
    function record(p,reply){
      const render=val=>reply.plain?ui.readableMath(val):math(val)
      const segments=[]
      function add(title,value){
        if(title)segments.push({title:t(title)})
        segments.push({value})
      }
      if(reply.nodes){
        p.html=outline(reply.nodes)
        p.answer=ProofCore.order(reply.nodes).map(n=>[n.title,n.text,n.latex,n.detail].filter(Boolean).join('\n')).join('\n\n')
      }else{
        if(reply.verdict==='counterexample'){
          p.review=reply
          add('refuteOriginal',reply.message)
          const c=reply.correction
          if(c){
            add('howToFix',c.change)
            add('fixedClaim',c.statement)
            add('fixedProof',c.proof)
          }else add('',t('aiCounterOnly'))
        }else{
          p.clarify=reply.verdict==='unresolved'
          add(p.clarify?'partCheck':'',reply.message)
        }
        p.answer=segments.map(s=>s.title||s.value).join('\n\n')
        p.html=segments.map(s=>s.title?'<h4>'+esc(s.title)+'</h4>':'<p>'+render(s.value)+'</p>').join('')
      }
      p.done=!p.clarify
      if(p.done&&!p.review)p.graph=ui.partGraph(reply,p)
    }
    async function run(single){
      if(working||!alive())return
      working=true
      try{
        for(let i=0;i<parts.length;i++){
          const p=parts[i]
          if(!alive()||paused)break
          if((single!==undefined&&single!==i)||answered(p)||(single===undefined&&p.failure))continue
          active=i;phase='aiWait'
          const brief=p.failure==='aiLength'
          p.failure='';p.reviewFailed=false
          request=new AbortController()
          update()
          try{
            const section={id:p.id,question:p.question,previous:history(parts,i)}
            const reply=await ProofAI.prove({...data,section,brief},request.signal,status=>{
              if(alive()){phase=status;update()}
            })
            if(!alive()||request.signal.aborted)break
            record(p,reply)
          }catch(e){
            if(!alive()||request.signal.aborted)break
            p.failure=e.message||'aiUpstream'
            p.reviewFailed=!!e.reviewFailed
            if(!['aiConflict','aiFormat','aiGraph','aiLength','aiEmpty'].includes(p.failure)){
              paused=true
              if(['aiQuota','aiDaily','aiPhotoDaily','aiNotice','aiDeclined','aiDenied','aiMissing','aiInput'].includes(p.failure))
                for(const rest of parts.slice(i+1))if(!answered(rest)&&!rest.failure)rest.failure=p.failure
              break
            }
          }
        }
      }finally{
        active=-1;working=false;request=null
        if(alive())update()
      }
    }
    signal.addEventListener('abort',()=>request?.abort(),{once:true})
    buttons.forEach((button,i)=>button.onclick=()=>{
      selected=i-1
      buttons.forEach(b=>b.setAttribute('aria-pressed',String(button===b)))
      blocks.forEach((block,j)=>block.hidden=!visible(j))
      reader.scrollTop=0
      update()
    })
    pause.onclick=()=>{
      paused=!paused
      if(paused)request?.abort()
      else run().catch(error)
      update()
    }
    view.addEventListener('click',e=>{
      const btn=e.target.closest('[data-retry]')
      if(!btn||working)return
      paused=false
      run(Number(btn.dataset.retry)).then(()=>{
        if(parts.some(p=>!answered(p)&&!p.failure)){paused=true;update()}
      }).catch(error)
    })
    copyButton.onclick=()=>{
      const visibleAnswers=parts.filter((p,i)=>visible(i)&&p.answer)
      copy([source,note,...visibleAnswers.map(p=>p.id+'\n'+p.answer)].filter(Boolean).join('\n\n')).catch(error)
    }
    if(ui.returning)buttons[last.selection+1].click()
    else{update();run().catch(error)}
  }
  window.ProofPartView={open}
})()

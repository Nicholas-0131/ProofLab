// Browsers never receive a provider credential. Only the published ProofLab
// service and the optional same-origin desktop server accept proof requests.
(function(){
  'use strict'
  const hosted='https://prooflab.nicholasshu.com'
  // The Worker and standalone bundles serve their own API. GitHub Pages
  // serves only static files, so its API lives on a separate origin.
  const bundled=/*BUNDLED_BACKEND*/false
  const service=bundled?hosted:'https://api.prooflab.nicholasshu.com'
  const local=location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname)
  const homepage=['https://nicholasshu.com','https://www.nicholasshu.com','https://nicholas-0131.github.io'].includes(location.origin)
  const file=location.protocol==='file:'
  const api=(local||location.origin===service?'':service)+'/api/prooflab/'
  const statusTimeout=local||bundled?5000:12000
  const trusted=local||homepage||location.origin===hosted
  let vision=false,accounts=false,classroom=false
  const accountApi=local||location.origin===hosted?api:''
  async function status(){
    vision=false
    if(!trusted&&!file)return 'static'
    try{
      const response=await fetch(api+'status',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(statusTimeout)})
      if(!response.ok)return 'static'
      const data=await response.json()
      if(file){
        // Never send the opaque file origin or a typed claim to the paid API.
        // With a network connection open the published page in this same tab.
        if(data.enabled===true&&data.model==='deepseek-flash'&&
            document.getElementById('pl-input')?.value===''&&!document.getElementById('pl-given')?.value&&!document.getElementById('pl-attempt')?.value&&
            !document.querySelector('dialog[open], .pl-given[open]')){
          location.replace(hosted+'/?lang='+document.documentElement.lang)
        }
        return 'static'
      }
      accounts=data.accounts===true
      classroom=accounts&&data.classroom===true
      vision=data.enabled===true&&data.vision===true
      return data.enabled===true?'online':'missing'
    }catch{return 'static'}
  }
  async function submit(action,data,signal){
    if(!trusted||!['prove','assist'].includes(action))throw Error('aiDenied')
    if(data.image&&(!vision||action!=='prove'||data.section))throw Error('aiInput')
    if(classroom){
      if(!window.ProofAccount?.permission)throw Error('aiNotice')
      const notice=await window.ProofAccount.permission(signal)
      if(!notice||signal.aborted)throw Error('aiDeclined')
      data={...data,...notice}
    }
    let response,body
    try {
      response=await fetch(api+action,{method:'POST',credentials:accounts&&accountApi?'include':'omit',redirect:'error',cache:'no-store',
        headers:{'Content-Type':'application/json','X-ProofLab-Client':'1'},body:JSON.stringify(data),signal})
      body=await response.json()
    }catch(err){throw Error(signal.aborted?'cancel':'aiNetwork')}
    if(!response.ok)throw Error(/^ai[A-Z]\w+$/.test(body?.error)?body.error:'aiUpstream')
    try {
      if(data.image&&data.readOnly===true){
        const text=body.transcription?.trim()
        if(!text||text.length>16000||/data:\s*image/i.test(text))throw Error('invalid')
        return {transcription:text}
      }
      if(action==='assist'&&data.task==='translate'){
        const lines=body.translations
        if(!Array.isArray(lines)||lines.length!==data.lines.length||
          lines.some(s=>typeof s!=='string'||!s.trim()||s.length>16000))throw Error('invalid')
        return {translations:lines}
      }
      if(action==='assist'){
        if(!body.message?.trim()||body.message.length>16000)throw Error('invalid')
        return {message:body.message}
      }
      let reply
      try {reply=window.ProofAIResult.parse(body)}
      catch {reply=window.ProofAIResult.forReading(body)}
      if(data.image){
        const text=body.transcription?.trim()||''
        if((!text&&reply.verdict!=='unresolved')||text.length>16000||/data:\s*image/i.test(text))throw Error('invalid')
        reply.transcription=text
      }
      return reply
    }catch{throw Error('aiGraph')}
  }
  // The deployed service forwards the rigor preference to the tutor. Preserve
  // the exact claim, user restrictions and subquestion in both passes.
  function proofRequest(data,review=false){
    const preferences={...data.preferences}
    const check=review?
      'Independently solve the original question again. Check the precise domain, quantifiers and hypotheses first. Verify a proposed counterexample satisfies every hypothesis and contradicts the conclusion. If it fails, discard it. Give the original proof if valid. Separate different conventions. If unsure, state the exact obstacle as unresolved. Report only the final consistent result.':
      'Settle the original claim before choosing one verdict. Discard failed counterexamples. Only correct a claim if a valid counterexample refutes it under its stated hypotheses. Keep a proof of the original claim separate from other conventions.'
    const rigor=[preferences.rigor,check].filter(Boolean).join('\n')
    if(rigor.length<=1000)preferences.rigor=rigor
    return {...data,preferences,...(review?{brief:false}:{})}
  }
  async function prove(data,signal,onRetry){
    const request=proofRequest(data)
    let reply
    try {reply=await submit('prove',request,signal)}
    catch(err){
      if(signal.aborted||!['aiNetwork','aiTimeout','aiFormat','aiGraph','aiLength','aiEmpty'].includes(err.message))throw err
      onRetry?.('partRetry')
      await new Promise(resolve=>setTimeout(resolve,850))
      if(signal.aborted)throw Error('cancel')
      reply=await submit('prove',{...request,brief:true},signal)
    }
    if(signal.aborted)throw Error('cancel')
    const conflict=answer=>window.ProofVerdict.conflicts(answer,answer.transcription?
      {...data,problem:answer.transcription}:data)
    if(!conflict(reply))return reply
    // Never treat a retraction as proof. Start fresh, without the suspect
    // answer. Use submit directly so this review cannot retry or recurse.
    onRetry?.('reviewing')
    if(signal.aborted)throw Error('cancel')
    try{
      const checked=await submit('prove',proofRequest(data,true),signal)
      if(signal.aborted)throw Error('cancel')
      if(conflict(checked))throw Error('aiConflict')
      return checked
    }catch(err){
      if(signal.aborted)throw Error('cancel')
      err.reviewFailed=true
      throw err
    }
  }
  window.ProofAI={accountApi,status,submit,prove,get vision(){return vision},get classroom(){return classroom}}
})()

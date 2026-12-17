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
  async function status(){
    if(!trusted&&!file)return 'static'
    try{
      const response=await fetch(api+'status',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(statusTimeout)})
      if(!response.ok)return 'static'
      const data=await response.json()
      if(file){
        // Never send the opaque file origin or a typed claim to the paid API.
        // With a network connection open the published page in this same tab.
        if(data.enabled===true&&data.model==='deepseek-flash'&&
            document.getElementById('pl-input')?.value===''&&!document.getElementById('pl-given')?.value&&
            !document.querySelector('dialog[open], .pl-given[open]')){
          location.replace(hosted+'/?lang='+document.documentElement.lang)
        }
        return 'static'
      }
      return data.enabled===true?'online':'missing'
    }catch{return 'static'}
  }
  async function submit(action,data,signal){
    if(!trusted||!['prove','assist'].includes(action))throw Error('aiDenied')
    let response,body
    try {
      response=await fetch(api+action,{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',
        headers:{'Content-Type':'application/json','X-ProofLab-Client':'1'},body:JSON.stringify(data),signal})
      body=await response.json()
    }catch(err){throw Error(signal.aborted?'cancel':'aiNetwork')}
    if(!response.ok)throw Error(/^ai[A-Z]\w+$/.test(body?.error)?body.error:'aiUpstream')
    try {
      if(action==='assist'){
        if(!body.message?.trim()||body.message.length>16000)throw Error('invalid')
        return {message:body.message}
      }
      try {return window.ProofAIResult.parse(body)}
      catch {return window.ProofAIResult.forReading(body)}
    }catch{throw Error('aiGraph')}
  }
  // A second, shorter attempt is reserved for transient or incomplete replies.
  // Never repeat a mathematical verdict, a quota denial or a cancelled request.
  async function prove(data,signal,onRetry){
    try {return await submit('prove',data,signal)}
    catch(err){
      if(signal.aborted||!['aiNetwork','aiTimeout','aiFormat','aiGraph','aiLength','aiEmpty'].includes(err.message))throw err
      onRetry?.()
      await new Promise(resolve=>setTimeout(resolve,850))
      if(signal.aborted)throw Error('cancel')
      return submit('prove',{...data,brief:true},signal)
    }
  }
  window.ProofAI={status,submit,prove}
})()

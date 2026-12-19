'use strict'

// Aliyun FC 3.0 built-in Node.js HTTP event, handler index.handler.
const {isIP}=require('node:net')
const {existsSync}=require('node:fs')
const frontend='https://prooflab.nicholasshu.com'
const allowedOrigins=new Set([
  frontend,'https://nicholasshu.com','https://www.nicholasshu.com','https://nicholas-0131.github.io'
])
const prefix='/api/prooflab/'
const challengePrefix='/.well-known/acme-challenge/'
// FC can wrap an already inline JPEG in a second base64 encoding, plus
// the HTTP event's headers. The decoded request is limited separately.
const maxEvent=2304*1024

function parseEvent(event){
  if(Buffer.isBuffer(event)||typeof event==='string'){
    if(Buffer.byteLength(event)>maxEvent)throw Error('size')
    event=JSON.parse(event.toString())
  }
  const http=event?.requestContext?.http
  const path=event?.rawPath??http?.path
  if(!http||typeof path!=='string'||typeof http.method!=='string')throw Error('event')
  // FC may preserve the original HTTP header case. Do not trust caller IP headers.
  const headers=new Headers(event.headers||{})
  return {event,path,headers,method:http.method,ip:http.sourceIp}
}

function readBody(event,maxBody){
  const {body,isBase64Encoded}=event
  if(typeof body!=='string')throw Error('body')
  if(isBase64Encoded===true){
    if(body.length>4*Math.ceil(maxBody/3))throw Error('size')
    const bytes=Buffer.from(body,'base64')
    if(bytes.length>maxBody)throw Error('size')
    if(bytes.toString('base64')!==body)throw Error('base64')
    return new TextDecoder('utf-8',{fatal:true}).decode(bytes)
  }
  if(Buffer.byteLength(body)>maxBody)throw Error('size')
  return body
}

// Each invocation receives short-lived role credentials. Do not cache them
// across warm invocations or copy them from user-controlled event headers.
function quotaDB(bucket,credentials){
  const {accessKeyId,accessKeySecret,securityToken}=credentials||{}
  if(![bucket,accessKeyId,accessKeySecret,securityToken].every(v=>typeof v==='string'&&v.trim()))return
  if(!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket))return
  return {bucket,accessKeyId,accessKeySecret,securityToken}
}

// The optional HTTP-01 file contains only a public token and key authorization.
// A visitor-supplied path must never select a file to read.
function readChallenge(){
  if(existsSync(__dirname+'/acme.json'))return require('./acme.json')
}

function privateConfig(){
  // Only present in a private FC release. Never serve this from a static site.
  if(existsSync(__dirname+'/private.json'))return require('./private.json')
}
function createHandler({env=process.env,reserve,fetchImpl,loadChallenge=readChallenge,config=privateConfig(),accountOptions={}}={}){
  return async function handler(rawEvent,context){
    const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff','Vary':'Origin',
      // Explicitly override the FC default that echoes an arbitrary origin.
      'Access-Control-Allow-Origin':frontend}
    const reply=(statusCode,data)=>({statusCode,headers,isBase64Encoded:false,
      body:data===undefined?'':JSON.stringify(data)})
    const fail=(status,error)=>reply(status,{error})
    let input
    try{input=parseEvent(rawEvent)}catch{return fail(400,'aiInput')}
    const {path,method,ip,event,headers:request}=input
    if(path.startsWith(challengePrefix)){
      const token=path.slice(challengePrefix.length)
      if(method!=='GET'||!/^[A-Za-z0-9_-]{22,128}$/.test(token))return fail(404,'aiDenied')
      let proof
      try{proof=loadChallenge()}catch{return fail(404,'aiDenied')}
      const body=proof?.keyAuthorization
      if(proof?.token!==token||typeof body!=='string'||!body.startsWith(token+'.')||
          !/^[A-Za-z0-9_-]{43}$/.test(body.slice(token.length+1)))return fail(404,'aiDenied')
      return {statusCode:200,isBase64Encoded:false,body,headers:{
        'Content-Type':'text/plain','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}}
    }
    const origin=request.get('origin')
    const allowed=allowedOrigins.has(origin)
    if(allowed)headers['Access-Control-Allow-Origin']=origin
    const status=path===prefix+'status'
    const assist=path===prefix+'assist'
    const account=path.startsWith(prefix+'account/')
    if(account&&origin!==frontend)return fail(403,'denied')
    if(origin===frontend)headers['Access-Control-Allow-Credentials']='true'
    if(!account&&!status&&!assist&&path!==prefix+'prove')return fail(404,'aiDenied')
    if(!status&&!allowed)return fail(403,'aiDenied')
    if(method==='OPTIONS'){
      if(!allowed)return fail(403,'aiDenied')
      headers['Access-Control-Allow-Methods']=status?'GET':'POST'
      headers['Access-Control-Allow-Headers']='Content-Type, X-ProofLab-Client'
      headers['Access-Control-Max-Age']='3600'
      return reply(204)
    }
    if(method!==(status?'GET':'POST'))return fail(405,'aiDenied')
    try{
      const key=env.DEEPSEEK_API_KEY?.trim()
      const db=quotaDB(env.PROOFLAB_QUOTA_BUCKET,context?.credentials)
      const cookies=request.get('cookie')||(Array.isArray(event.cookies)?event.cookies.join('; '):'')
      const accounts=config&&db?(await import('./accounts.mjs')).createAccounts({db,config,...accountOptions}):null
      if(account){
        if(request.get('x-prooflab-client')!=='1'||!/^application\/json(?:\s*;|$)/i.test(request.get('content-type')||'')||
           !ip||!isIP(ip))return fail(403,'denied')
        const action=path.slice((prefix+'account/').length)
        if(!accounts)return action==='me'?reply(200,{enabled:false,user:null}):fail(503,'unavailable')
        let body
        try{body=JSON.parse(readBody(event,action==='put'?550*1024:action==='annotate'?16*1024:4096))}
        catch(err){return fail(400,err.message==='size'?'tooLarge':'invalid')}
        try{
          const data=await accounts.route(action,body,cookies,ip,value=>{headers['Set-Cookie']=value})
          return reply(200,data)
        }catch(e){
          const errors={login:401,denied:403,mail:503,unavailable:503,invalid:400,conflict:409,expired:400,
            quota:429,limited:429,tooLarge:413}
          return Object.hasOwn(errors,e.message)?fail(errors[e.message],e.message):fail(503,'unavailable')
        }
      }
      const access=accounts?await accounts.access(origin===frontend?cookies:''):{}
      const enabled=Boolean(key&&db&&!access.paused)
      const {model,bodyLimit,decodePayload,requestProof}=await import('../provider.mjs')
      const reserveSlot=reserve||(await import('./oss-quota.mjs')).reserve
      if(typeof reserveSlot!=='function')return fail(503,'aiUpstream')
      if(status){
        // Offline copies may check public availability but cannot submit.
        headers['Access-Control-Allow-Origin']='*'
        delete headers['Access-Control-Allow-Credentials']
        return reply(200,{enabled,model,vision:enabled,...(accounts?{accounts:true,classroom:true}:{})})
      }
      if(request.get('x-prooflab-client')!=='1')return fail(403,'aiDenied')
      if(!/^application\/json(?:\s*;|$)/i.test(request.get('content-type')||''))return fail(415,'aiInput')
      const maxBody=bodyLimit(assist),declared=request.get('content-length')
      if(Number(declared)>maxBody)return fail(413,'aiInput')
      if(!enabled)return fail(503,'aiMissing')
      if(typeof ip!=='string'||!isIP(ip))return fail(503,'aiUpstream')
      let options,metadata
      try{
        const body=readBody(event,maxBody)
        options=decodePayload(body,Buffer.byteLength(body),assist,declared)
        if(accounts){
          // No retrospective collection from browser tabs without disclosure.
          const {reviewNotice,temporary,task}=JSON.parse(body)
          if(reviewNotice!=='classroom-1')return fail(400,'aiNotice')
          if(temporary!==undefined&&(typeof temporary!=='string'||!/^[0-9a-f]{64}$/.test(temporary)))return fail(400,'aiInput')
          // A previously saved proof may include private edits. Translation
          // still consumes a normal slot but creates no classroom entry.
          metadata={temporary,archive:!(assist&&task==='translate')}
        }
      }
      catch(err){return fail(err.message==='size'?413:400,'aiInput')}
      // Any ambiguous reservation result must fail closed before a paid call.
      const photo=Array.isArray(options.messages[1].content)
      const denied=await reserveSlot(db,access.identity?'member-'+access.identity:ip,Date.now(),photo)
      if(['aiQuota','aiBusy','aiDaily','aiPhotoDaily'].includes(denied))return fail(429,denied)
      if(denied!==null)return fail(503,'aiUpstream')
      const who=metadata?.archive&&accounts.subject(access.identity,origin===frontend?cookies:'',metadata.temporary,
        value=>{if(origin===frontend)headers['Set-Cookie']=value})
      let result
      try{result=await requestProof(options,assist,key,AbortSignal.timeout(120000),fetchImpl)}catch{}
      if(!result||result.status===401||result.status===402)result={status:503,body:{error:'aiUpstream'}}
      if(metadata?.archive){
        // A temporary review-store failure must never cause another paid call.
        try{await accounts.reviews.record(who,options,result)}
        catch{console.error('Classroom archive unavailable')}
      }
      return reply(result.status,result.body)
    }catch{
      return fail(503,'aiUpstream')
    }
  }
}

exports.createHandler=createHandler
// The custom domain gateway writes CORS headers even when the function
// supplies its own. Two Origin headers make a browser reject the response.
// Check the origin and validate the request here, leave response CORS to FC.
const handle=createHandler()
exports.handler=async function handler(event,context){
  const response=await handle(event,context)
  if(process.env.PROOFLAB_FUNCTION_CORS==='1')return response
  for(const name of Object.keys(response.headers)){
    if(/^access-control-/i.test(name))delete response.headers[name]
  }
  return response
}

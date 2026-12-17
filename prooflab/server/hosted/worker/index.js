import {model,bodyLimit,decodePayload,requestProof} from '../../provider.mjs'
import {reserve} from './quota.js'
import {servePage} from './assets.js'

const homepageOrigins=new Set(['https://nicholasshu.com','https://www.nicholasshu.com','https://nicholas-0131.github.io'])
async function readBody(req,assist) {
  const stream=req.body.getReader(), decoder=new TextDecoder()
  let total=0, data=''
  while(true) {
    const {value,done}=await stream.read()
    if(done)break
    total+=value.length
    if(total>bodyLimit(assist)){await stream.cancel();throw Error('size')}
    data+=decoder.decode(value,{stream:true})
  }
  return decodePayload(data+decoder.decode(),total,assist,req.headers.get('content-length'))
}

async function api(request,url,env){
  const path=url.pathname.slice('/api/prooflab/'.length)
  const origin=request.headers.get('origin')
  const allowed=origin&&(origin===url.origin||homepageOrigins.has(origin))
  const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff','Vary':'Origin'}
  if(allowed)headers['Access-Control-Allow-Origin']=origin
  const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers})
  const fail=(status,error)=>reply(status,{error})
  const key=env.DEEPSEEK_API_KEY
  const enabled=Boolean(key&&env.DB)
  if(request.method==='GET'&&path==='status'){
    // Status is public, including to offline copies checking for the hosted page.
    headers['Access-Control-Allow-Origin']='*'
    return reply(200,{enabled,model,vision:enabled})
  }
  if(!allowed||!['assist','prove'].includes(path))return fail(403,'aiDenied')
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{
    ...headers,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Content-Type, X-ProofLab-Client',
    'Access-Control-Max-Age':'3600'
  }})
  if(request.method!=='POST')return fail(405,'aiDenied')
  if(request.headers.get('x-prooflab-client')!=='1')return fail(403,'aiDenied')
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))return fail(415,'aiInput')
  const assist=path==='assist'
  if(Number(request.headers.get('content-length'))>bodyLimit(assist))return fail(413,'aiInput')
  if(!enabled)return fail(503,'aiMissing')
  let options
  try{options=await readBody(request,assist)}
  catch(err){return fail(err.message==='size'&&request.headers.has('content-length')?413:400,'aiInput')}
  try{
    const error=await reserve(env.DB,request.headers.get('CF-Connecting-IP')||'unknown')
    if(error)return fail(429,error)
  }catch{return fail(503,'aiUpstream')}
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),120000)
  const cancel=()=>controller.abort()
  request.signal?.addEventListener('abort',cancel,{once:true})
  try {
    const {status,body}=await requestProof(options,assist,key,controller.signal)
    if(status===401||status===402)return fail(503,'aiUpstream')
    return reply(status,body)
  }finally{
    clearTimeout(timer)
    request.signal?.removeEventListener('abort',cancel)
  }
}
export default {
  async fetch(request,env){
    const url=new URL(request.url)
    if(url.pathname.startsWith('/api/prooflab/'))return api(request,url,env)
    return servePage(request,url)
  }
}

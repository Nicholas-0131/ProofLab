// Local only. Never forward arbitrary client prompts, headers, models or URLs.
import {loadKey} from './key.mjs'

import {model,payload,requestProof} from './provider.mjs'

const invalid=()=>{throw Error('invalid')}
function send(res,status,value) {
  if(res.destroyed||res.writableEnded)return
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'})
  res.end(JSON.stringify(value))
}
async function read(req) {
  let total=0
  const chunks=[]
  for await(const chunk of req) {
    total+=chunk.length
    if(total>128*1024)invalid()
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}
export function createProofHandler({apiKey=loadKey(),fetchImpl=globalThis.fetch}={}){
  let busy=false
  const calls=[]
  return async function handle(req,res) {
    const host=req.headers.host,port=req.socket.localPort
    const fail=(status,error)=>send(res,status,{error})
    if(!['127.0.0.1:'+port,'localhost:'+port].includes(host)||
       req.headers.origin&&req.headers.origin!=='http://'+host||
       req.headers['sec-fetch-site']&& !['same-origin','none'].includes(req.headers['sec-fetch-site']))return fail(403,'aiDenied')
    if(req.url==='/api/prooflab/status'&&req.method==='GET')return send(res,200,{enabled:Boolean(apiKey),model})
    const assist=req.url==='/api/prooflab/assist'
    if(!assist&&req.url!=='/api/prooflab/prove')return fail(404,'aiDenied')
    if(req.method!=='POST')return fail(405,'aiDenied')
    if(req.headers.origin!=='http://'+host||req.headers['x-prooflab-client']!=='1')return fail(403,'aiDenied')
    if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return fail(415,'aiInput')
    if(Number(req.headers['content-length'])>131072)return fail(413,'aiInput')
    if(!apiKey)return fail(503,'aiMissing')
    let options
    try {options=payload(await read(req),assist)}catch{return fail(400,'aiInput')}
    const now=Date.now()
    while(calls.length&&calls[0]<now-60000)calls.shift()
    if(busy||calls.length>=10)return fail(429,'aiBusy')
    busy=true
    calls.push(now)
    const controller=new AbortController()
    const timer=setTimeout(()=>controller.abort(),150000)
    const cancel=()=>controller.abort()
    res.once('close',cancel)
    try{
      const {status,body}=await requestProof(options,assist,apiKey,controller.signal,fetchImpl)
      return send(res,status,body)
    }
    finally{busy=false;clearTimeout(timer);res.removeListener('close',cancel)}
  }
}

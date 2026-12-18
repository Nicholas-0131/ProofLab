// Small invitation-only deployment. Each commit writes an immutable encrypted
// snapshot, then publishes its random ID with one atomic OSS AppendObject.
// A lost acknowledgement is never retried blindly. Superseded snapshots
// contain no proof content and are removed only after commit is confirmed.
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto'
import {setTimeout as sleep} from 'node:timers/promises'
import {ossRequest} from './oss-quota.mjs'

const root='/prooflab-accounts/'
const failed=()=>{throw Error('unavailable')}
const missing=async response=>{
  if(response.status!==404)return false
  if(!/<Code>NoSuchKey<\/Code>/.test(await response.text()))failed()
  return true
}
export function accountStore(db,master,send=ossRequest){
  const key=Buffer.from(master,'hex')
  if(key.length!==32)failed()
  const ask=(path,method='GET',body,query='')=>{
    if(!/^(?:head|(?:state|project)-[a-f0-9]{32})$/.test(path))failed()
    return send(db,root+path,method,query,body,AbortSignal.timeout(8500))
  }
  async function put(path,obj){
    const iv=randomBytes(12),enc=createCipheriv('aes-256-gcm',key,iv)
    enc.setAAD(Buffer.from(path))
    const b=Buffer.concat([iv,enc.update(JSON.stringify(obj),'utf8'),enc.final(),enc.getAuthTag()])
    if(b.length>3*1024*1024)failed()
    const r=await ask(path,'PUT',b)
    await r.body?.cancel()
    if(r.status!==200)failed()
  }
  async function get(path){
    const r=await ask(path)
    if(await missing(r))return null
    if(r.status!==200||Number(r.headers.get('content-length'))>3*1024*1024)failed()
    const b=Buffer.from(await r.arrayBuffer())
    const dec=createDecipheriv('aes-256-gcm',key,b.subarray(0,12))
    dec.setAAD(Buffer.from(path))
    dec.setAuthTag(b.subarray(-16))
    return JSON.parse(Buffer.concat([dec.update(b.subarray(12,-16)),dec.final()]).toString('utf8'))
  }
  async function discard(path){
    const r=await ask(path,'DELETE')
    await r.body?.cancel()
    if(![204,200,404].includes(r.status))failed()
  }
  async function load(){
    for(let attempt=0;attempt<4;attempt++){
      const response=await ask('head')
      if(await missing(response))return {position:0,old:'',data:{}}
      if(response.status!==200||Number(response.headers.get('content-length'))>16*1024*1024)failed()
      const b=Buffer.from(await response.arrayBuffer()),id=b.subarray(-33).toString()
      if(!b.length||b.length%33||!/^[a-f0-9]{32}\n$/.test(id))failed()
      const old='state-'+id.trim(),data=await get(old)
      if(data&&data.version===1)return {position:b.length,old,data}
      // A competing writer can replace and delete this snapshot during GET.
    }
    failed()
  }
  // The transaction callback must be synchronous and side-effect free.
  async function write(update){
    for(let retry=0;retry<8;retry++){
      const {position,old,data}=await load()
      const result=update(data)
      if(result?.unchanged)return result
      const token=randomBytes(16).toString('hex')
      data.version=1
      await put('state-'+token,data)
      const r=await ask('head','POST',Buffer.from(token+'\n'),'append&position='+position)
      if(r.status===409&&/PositionNotEqualToLength|FileAlreadyExists/.test(await r.text())){
        await discard('state-'+token).catch(()=>{})
        await sleep(15+Math.random()*80)
        continue
      }
      if(r.status!==200||r.headers.get('x-oss-next-append-position')!==String(position+33))failed()
      await r.body?.cancel()
      if(old)await discard(old).catch(()=>{})
      return result
    }
    throw Error('conflict')
  }
  return {read:async()=> (await load()).data,write,
    put:(id,obj)=>put('project-'+id,obj),get:id=>get('project-'+id),remove:id=>discard('project-'+id)}
}

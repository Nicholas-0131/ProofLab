import {mkdirSync,readFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {isIP} from 'node:net'
import {dirname} from 'node:path'
import {DatabaseSync} from 'node:sqlite'

const publicOrigin='https://prooflab.nicholasshu.com'

// The worker owns the reservation rules. Implement just the D1 operations
// used by worker/quota.js, with one transaction for the whole batch.
function quotaStore(path){
  const db=new DatabaseSync(path,{timeout:5000})
  // Keep the schema in sync with hosted/drizzle/0000_quota.sql.
  db.exec('CREATE TABLE IF NOT EXISTS proof_requests (id INTEGER PRIMARY KEY, day INTEGER NOT NULL, requested INTEGER NOT NULL, visitor TEXT NOT NULL)')
  return {
    prepare(sql){
      const statement=db.prepare(sql)
      return {bind:(...args)=>()=>statement.columns().length
        ? {results:statement.all(...args)}
        : {meta:statement.run(...args)}}
    },
    batch(queries){
      db.exec('BEGIN IMMEDIATE')
      try{
        const results=queries.map(query=>query())
        db.exec('COMMIT')
        return results
      }catch(error){
        db.exec('ROLLBACK')
        throw error
      }
    },
    close(){db.close()}
  }
}

// Let the worker enforce its streaming body limit. Cancelling an oversized
// upload must leave the HTTP socket available for the error response.
function incomingBody(req){
  const chunks=req.iterator({destroyOnReturn:false})
  return new ReadableStream({
    async pull(controller){
      const {done,value}=await chunks.next()
      if(done)controller.close()
      else controller.enqueue(value)
    },
    cancel(){return chunks.return()}
  },{highWaterMark:0})
}

export function createProofServer(worker,{dbPath=':memory:',apiKey='',origin=publicOrigin,trustProxy=false}={}){
  const base=new URL(origin).origin
  const env={DEEPSEEK_API_KEY:apiKey,DB:quotaStore(dbPath)}
  const server=createServer(async(req,res)=>{
    const controller=new AbortController()
    res.once('close',()=>{if(!res.writableEnded)controller.abort()})
    try{
      if(!req.url.startsWith('/')){
        res.writeHead(400).end()
        return
      }
      // Reconstruct a request at the configured origin. Only Caddy's
      // overwritten X-Real-IP may replace the socket peer in proxy mode.
      const headers=new Headers()
      for(const name of ['origin','content-type','content-length','x-prooflab-client']){
        if(req.headers[name]!==undefined)headers.set(name,req.headers[name])
      }
      const realIP=req.headers['x-real-ip']
      const ip=trustProxy&&isIP(realIP)?realIP:req.socket.remoteAddress
      headers.set('CF-Connecting-IP',ip||'unknown')
      const init={method:req.method,headers,signal:controller.signal}
      if(req.method==='POST'){
        init.body=incomingBody(req)
        init.duplex='half'
      }
      const response=await worker.fetch(new Request(base+req.url,init),env)
      const body=new Uint8Array(await response.arrayBuffer())
      if(!res.destroyed)res.writeHead(response.status,Object.fromEntries(response.headers)).end(body)
    }catch{
      if(!res.destroyed&&!res.headersSent){
        res.writeHead(500,{'Content-Type':'application/json','Cache-Control':'no-store'}).end('{"error":"aiUpstream"}')
      }
    }finally{
      req.resume()
    }
  })
  server.once('close',()=>env.DB.close())
  return server
}

if(import.meta.main){
  const {default:worker}=await import('./bundle.mjs')
  const {DEEPSEEK_KEY_FILE,DEEPSEEK_API_KEY,PROOFLAB_DB,HOST,PORT,TRUST_PROXY}=process.env
  const apiKey=(DEEPSEEK_KEY_FILE?readFileSync(DEEPSEEK_KEY_FILE,'utf8'):DEEPSEEK_API_KEY||'').trim()
  const dbPath=PROOFLAB_DB||'/data/prooflab.sqlite'
  mkdirSync(dirname(dbPath),{recursive:true})
  const server=createProofServer(worker,{dbPath,apiKey,trustProxy:TRUST_PROXY==='1'})
  server.listen(Number(PORT||8787),HOST||'127.0.0.1')
}

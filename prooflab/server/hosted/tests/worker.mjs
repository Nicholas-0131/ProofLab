import test from 'node:test'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {reserve} from '../worker/quota.js'
import worker from '../dist/server/index.js'

function database(){
  const db=new DatabaseSync(':memory:')
  db.exec(readFileSync('drizzle/0000_quota.sql','utf8'))
  return {
    prepare:sql=>({bind:(...args)=>()=>sql.startsWith('SELECT')?{results:db.prepare(sql).all(...args)}:{meta:db.prepare(sql).run(...args)}}),
    batch:async calls=>calls.map(f=>f()),
    count:()=>db.prepare('SELECT count(*) n FROM proof_requests').get().n
  }
}
test('100 shared reservations across all clients, reset at midnight in Shanghai',async()=>{
  const db=database()
  const now=Date.parse('2026-12-16T15:59:59.999Z')
  const results=await Promise.all(Array.from({length:125},(_,i)=>reserve(db,'client-'+i,now)))
  assert.equal(results.filter(x=>x===null).length,100)
  assert.equal(results.filter(x=>x==='aiQuota').length,25)
  assert.equal(db.count(),100)
  assert.equal(await reserve(db,'client-1',now+1),null)
  assert.equal(db.count(),1)
  for(let i=0;i<5;i++)assert.equal(await reserve(db,'client-1',now+1),null)
  assert.equal(await reserve(db,'client-1',now+1),'aiBusy')
  assert.equal(await reserve(db,'client-1',now+60001),null)
})
test('public page serves only approved assets and accepts validated proofs from the homepage',async t=>{
  const env={DB:database(),DEEPSEEK_API_KEY:'synthetic-only'}
  const run=(path,init)=>worker.fetch(new Request('https://proof.example'+path,init),env)
  const origin='https://nicholasshu.com'
  const method='POST'
  const headers={'content-type':'application/json','x-prooflab-client':'1',origin}
  const body=JSON.stringify({problem:'x=x',language:'zh'})
  let calls=0
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    calls++
    assert.equal(url,'https://api.deepseek.com/chat/completions')
    assert.equal(JSON.parse(options.body).model,'deepseek-flash')
    return Response.json({choices:[{message:{content:JSON.stringify({verdict:'unresolved',message:'example'})}}]})
  })
  const api='/api/prooflab/prove'
  assert.match(await (await run('/')).text(),/prooflab\/app.js/)
  assert.equal((await run('/prooflab/server/key.mjs')).status,404)
  assert.equal((await run('/.openai/hosting.json')).status,404)
  assert.equal((await run(api,{headers,method:'OPTIONS'})).headers.get('access-control-allow-origin'),origin)
  for(const bad of ['https://unsafe.example','null',''])assert.equal((await run(api,{method,body,headers:{...headers,origin:bad}})).status,403)
  assert.equal((await run(api,{method,headers,body:'{}'})).status,400)
  assert.equal(env.DB.count(),0)
  assert.equal(calls,0)
  const first=await run(api,{method,headers,body})
  assert.equal(first.headers.get('access-control-allow-origin'),origin)
  assert.equal((await first.json()).message,'example')
  assert.equal(env.DB.count(),1)
  assert.equal(calls,1)
  env.DB.batch=()=>{throw Error('no storage')}
  assert.equal((await run(api,{method,headers,body})).status,503)
  assert.equal(calls,1)
})

test('custom domain uses its own AI endpoint and only the server calls the provider',async t=>{
  const origin='https://prooflab.nicholasshu.com'
  const env={DB:database(),DEEPSEEK_API_KEY:'synthetic-only'}
  const serve=(path,init)=>worker.fetch(new Request(new URL(path,origin),init),env)
  const home=await (await serve('/')).text()
  const script=home.match(/<script src="(prooflab\/ai-client\.js[^"]*)"/)[1]
  const client=await (await serve(script)).text()
  const window={ProofAIResult:{parse:data=>data}}
  const calls=[]
  const browserFetch=(path,options)=>{
    assert.equal(new URL(path,origin).origin,origin)
    assert.equal(options.credentials,'omit')
    assert.equal(new Headers(options.headers).has('authorization'),false)
    calls.push(path)
    return serve(path,{...options,headers:{...options.headers,origin}})
  }
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.equal(url,'https://api.deepseek.com/chat/completions')
    assert.equal(options.headers.Authorization,'Bearer synthetic-only')
    return Response.json({choices:[{message:{content:JSON.stringify({verdict:'unresolved',message:'fixture'})}}]})
  })
  runInNewContext(client,{window,location:new URL(origin),fetch:browserFetch,AbortSignal})
  assert.equal(await window.ProofAI.status(),'online')
  const result=await window.ProofAI.submit('prove',{problem:'x=x',language:'zh'},new AbortController().signal)
  assert.equal(result.message,'fixture')
  assert.deepEqual(calls,['/api/prooflab/status','/api/prooflab/prove'])
  assert.equal(env.DB.count(),1)
})

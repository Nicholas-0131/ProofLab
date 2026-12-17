// Build hosted/dist first, then run node --test prooflab/server/standalone/test.mjs.
// Only the loopback server and a temporary SQLite database are real.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtempDisposableSync,readFileSync} from 'node:fs'
import {request} from 'node:http'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import test from 'node:test'
import worker from '../hosted/dist/server/index.js'
import {createProofServer} from './server.mjs'

const origin='https://proof.example'
const key='synthetic-test-credential'
const api='/api/prooflab/prove'
const input=JSON.stringify({problem:'Prove x=x.',language:'en'})
const answer={verdict:'explanation',message:'Equality is reflexive.'}

async function fixture(t,options={},firstCall){
  const temp=mkdtempDisposableSync(join(tmpdir(),'prooflab-server-'))
  const dbPath=join(temp.path,'quota.sqlite')
  const calls=[]
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    calls.push({url,init})
    if(firstCall&&calls.length===1)return firstCall(init)
    return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(answer)}}]})
  })
  let server
  async function close(){
    if(server?.listening)await new Promise(resolve=>server.close(resolve))
  }
  t.after(async()=>{await close();temp.remove()})
  async function restart(){
    await close()
    server=createProofServer(worker,{origin,apiKey:key,dbPath,...options})
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
  }
  await restart()
  function send({method='POST',path=api,headers={},body=input,chunked=false,signal}={}){
    const data=method==='POST'?body:''
    const fields={origin,'x-prooflab-client':'1','content-type':'application/json',...headers}
    if(data&&!chunked)fields['content-length']=Buffer.byteLength(data)
    return new Promise((resolve,reject)=>{
      const req=request({hostname:'127.0.0.1',port:server.address().port,path,method,headers:fields,agent:false,signal},async res=>{
        try{
          let raw=''
          for await(const chunk of res.setEncoding('utf8'))raw+=chunk
          assert.ok(!(raw+JSON.stringify(res.headers)).includes(key))
          resolve({status:res.statusCode,headers:res.headers,raw,
            body:raw&&res.headers['content-type']?.startsWith('application/json')?JSON.parse(raw):raw})
        }catch(error){reject(error)}
      })
      req.on('error',reject)
      if(chunked)req.write(data)
      req.end(chunked?'':data)
    })
  }
  return {send,calls,restart}
}

test('a chunked photo reaches the bundled worker as one proof request',async t=>{
  const image='data:image/jpeg;base64,'+readFileSync(new URL('../../../favicon.jpg',import.meta.url)).toString('base64')
  const expected={...answer,transcription:'Prove $x=x$.'}
  const {send,calls}=await fixture(t,{},()=>Response.json({choices:[{message:{content:JSON.stringify(expected)}}]}))
  const result=await send({body:JSON.stringify({image,language:'en'}),chunked:true})
  assert.equal(result.status,200)
  assert.deepEqual(result.body,expected)
  assert.equal(calls.length,1)
  assert.equal(JSON.parse(calls[0].init.body).messages[1].content[1].image_url.url,image)
})

test('public assets and fixed origins survive the Node adapter without exposing credentials',async t=>{
  const {send,calls}=await fixture(t)
  const page=await send({method:'GET',path:'/?lang=en'})
  assert.match(page.raw,/prooflab\/app.js/)
  assert.match(page.headers['content-type'],/^text\/html/)
  assert.equal((await send({method:'HEAD',path:'/'})).raw,'')
  for(const path of ['/server.mjs','/bundle.mjs','/prooflab/server/key.mjs','/data/prooflab.sqlite']){
    assert.equal((await send({method:'GET',path})).status,404)
  }
  const status=await send({method:'GET',path:'/api/prooflab/status'})
  assert.equal(status.body.enabled,true)
  assert.equal(status.body.vision,true)
  assert.equal(status.headers['cache-control'],'no-store')
  const bad={origin:'https://other.example',host:'other.example','x-forwarded-host':'other.example'}
  for(const path of [api,'//other.example'+api]){
    const denied=await send({path,headers:bad})
    assert.ok([403,404].includes(denied.status))
    assert.equal(denied.headers['access-control-allow-origin'],undefined)
  }
  const homepage='https://nicholasshu.com'
  const preflight=await send({method:'OPTIONS',headers:{origin:homepage}})
  assert.equal(preflight.status,204)
  assert.equal(preflight.headers['access-control-allow-origin'],homepage)
  assert.equal((await send({headers:{'x-prooflab-client':'0'}})).status,403)
  assert.equal((await send({body:'{}'})).status,400)
  assert.equal((await send({body:'x'.repeat(131073)})).status,413)
  assert.equal((await send({body:'x'.repeat(131073),chunked:true})).status,400)
  assert.equal(calls.length,0)
  for(const source of [origin,homepage]){
    const result=await send({headers:{origin:source,authorization:'untrusted',cookie:'untrusted'}})
    assert.equal(result.status,200)
    assert.deepEqual(result.body,answer)
    assert.equal(result.headers['access-control-allow-origin'],source)
  }
  assert.equal(calls.length,2)
  assert.equal(calls[0].url,'https://api.deepseek.com/chat/completions')
  assert.deepEqual(calls[0].init.headers,{Authorization:'Bearer '+key,'Content-Type':'application/json'})
})

test('the production origin is fixed by default and a missing key disables paid requests',async t=>{
  const {send,calls}=await fixture(t,{origin:undefined,apiKey:''})
  const status=await send({method:'GET',path:'/api/prooflab/status'})
  assert.equal(status.body.enabled,false)
  assert.equal((await send()).status,403)
  const result=await send({headers:{origin:'https://prooflab.nicholasshu.com'}})
  assert.equal(result.status,503)
  assert.deepEqual(result.body,{error:'aiMissing'})
  assert.equal(calls.length,0)
})

function forwarded(n,realIP='192.0.2.'+n){
  return {headers:{'x-real-ip':realIP,'cf-connecting-ip':'203.0.113.'+n,'x-forwarded-for':'198.51.100.'+n}}
}

test('socket identity ignores forwarded addresses and retains the minute limit across restarts',async t=>{
  const {send,calls,restart}=await fixture(t)
  for(let i=1;i<=6;i++)assert.equal((await send(forwarded(i))).status,200)
  await restart()
  const result=await send(forwarded(7))
  assert.equal(result.status,429)
  assert.deepEqual(result.body,{error:'aiBusy'})
  assert.equal(calls.length,6)
})

test('proxy mode uses only a valid X-Real-IP and ignores a client CF-Connecting-IP',async t=>{
  const {send,calls}=await fixture(t,{trustProxy:true})
  for(let i=1;i<=6;i++)assert.equal((await send(forwarded(i,'2001:db8::1'))).status,200)
  assert.deepEqual((await send(forwarded(7,'2001:db8::1'))).body,{error:'aiBusy'})
  assert.equal((await send(forwarded(8,'2001:db8::2'))).status,200)
  for(let i=1;i<=6;i++)assert.equal((await send(forwarded(i,'invalid-'+i))).status,200)
  assert.deepEqual((await send()).body,{error:'aiBusy'})
  assert.equal(calls.length,13)
})

test('disconnecting aborts the provider request while retaining its reservation',{timeout:5000},async t=>{
  const started=Promise.withResolvers(),aborted=Promise.withResolvers()
  const {send,calls}=await fixture(t,{},async({signal})=>{
    started.resolve()
    await once(signal,'abort')
    aborted.resolve()
    throw signal.reason
  })
  const controller=new AbortController()
  const pending=assert.rejects(send({signal:controller.signal}),{name:'AbortError'})
  await started.promise
  controller.abort()
  await Promise.all([pending,aborted.promise])
  for(let i=0;i<5;i++)assert.equal((await send()).status,200)
  assert.deepEqual((await send()).body,{error:'aiBusy'})
  assert.equal(calls.length,6)
})

test('concurrent requests never exceed the daily cap, which survives restart until Shanghai midnight',async t=>{
  let now=Date.parse('2026-12-16T15:59:59.999Z')
  t.mock.method(Date,'now',()=>now)
  const {send,calls,restart}=await fixture(t,{trustProxy:true})
  const results=await Promise.all(Array.from({length:105},(_,i)=>send(forwarded(i+1))))
  assert.equal(results.filter(r=>r.status===200).length,100)
  assert.equal(results.filter(r=>r.status===429&&r.body.error==='aiQuota').length,5)
  await restart()
  assert.deepEqual((await send(forwarded(106))).body,{error:'aiQuota'})
  assert.equal(calls.length,100)
  now++
  assert.equal((await send(forwarded(106))).status,200)
  assert.equal(calls.length,101)
})

'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {handler,createHandler}=require('./index.js')
test('the FC gateway alone sets CORS headers in production',async()=>{
  for(const [method,action,code] of [['GET','status',200],['OPTIONS','prove',204],['POST','prove',403]]){
    const reply=await handler({rawPath:'/api/prooflab/'+action,headers:{origin:method==='POST'?'https://invalid.example':'https://prooflab.nicholasshu.com'},requestContext:{http:{method,sourceIp:'192.0.2.51'}}},{})
    assert.equal(reply.statusCode,code)
    assert.ok(Object.keys(reply.headers).every(k=>!k.toLowerCase().startsWith('access-control-')))
  }
})

const origin='https://prooflab.nicholasshu.com'
const credentials={accessKeyId:'temporary-id',accessKeySecret:'temporary-secret',securityToken:'sts-for-test'}
const context={credentials}
const config={DEEPSEEK_API_KEY:'test-key-for-openai-compatible-provider',PROOFLAB_QUOTA_BUCKET:'prooflab-test-only'}
const question={problem:'证明 1+1=2。',language:'zh'}
const answer={verdict:'explanation',message:'由加法的定义成立。'}

function event(action='prove',data=question){
  const rawPath='/api/prooflab/'+action
  return {version:'v1',rawPath,isBase64Encoded:false,
    requestContext:{http:{method:action==='status'?'GET':'POST',path:rawPath,sourceIp:'192.0.2.51'}},
    headers:{ORIGIN:origin,'Content-Type':'application/json; charset=utf-8','X-ProofLab-Client':'1'},
    body:JSON.stringify(data)}
}
function mock({env=config,reservation=null,response=answer,providerStatus=200}={}){
  const calls=[]
  const run=createHandler({
    env,
    reserve:async(db,ip)=>{
      calls.push({kind:'reserve',db,ip})
      if(reservation instanceof Error)throw reservation
      return reservation
    },
    fetchImpl:async(url,init)=>{
      calls.push({kind:'model',url,init})
      if(providerStatus!==200)return new Response('upstream detail',{status:providerStatus})
      return Response.json({choices:[{message:{content:JSON.stringify(response)},finish_reason:'stop'}]})
    }
  })
  return {calls,run:(ev,ctx=context)=>run(Buffer.from(JSON.stringify(ev)),ctx)}
}
function expect(result,status,body){
  assert.equal(result.statusCode,status)
  assert.equal(result.isBase64Encoded,false)
  assert.equal(result.headers['Cache-Control'],'no-store')
  assert.equal(result.headers['X-Content-Type-Options'],'nosniff')
  assert.equal(result.headers.Vary,'Origin')
  if(status===204)assert.equal(result.body,'')
  else assert.deepEqual(JSON.parse(result.body),body)
  for(const secret of [config.DEEPSEEK_API_KEY,...Object.values(credentials),'upstream detail']){
    assert.equal(JSON.stringify(result).includes(secret),false)
  }
}
test('entry point handles malformed events without credentials, logging, or network',async()=>{
  for(const raw of [Buffer.from('!'),null,'{}',Buffer.alloc(1024*1024+1)]){
    expect(await handler(raw,{}),400,{error:'aiInput'})
  }
})
test('HTTP-01 only serves the exact public challenge on GET, independent of model configuration',async()=>{
  const token='example_-'.repeat(4)+'example'
  const keyAuthorization=token+'.'+'a'.repeat(43)
  const fixture={token,keyAuthorization}
  const challenge=(value,method='GET')=>Buffer.from(JSON.stringify({
    rawPath:'/.well-known/acme-challenge/'+value,requestContext:{http:{method}}
  }))
  const run=createHandler({env:{},loadChallenge:()=>fixture})
  const result=await run(challenge(token))
  assert.equal(result.statusCode,200)
  assert.equal(result.headers['Content-Type'],'text/plain')
  assert.equal(result.headers['Cache-Control'],'no-store')
  assert.equal(result.isBase64Encoded,false)
  assert.equal(result.body,keyAuthorization)
  for(const value of ['','../index.js',token+'x',token+'/',token+'%2F',token.toUpperCase()]){
    expect(await run(challenge(value)),404,{error:'aiDenied'})
  }
  for(const method of ['HEAD','POST','OPTIONS']){
    expect(await run(challenge(token,method)),404,{error:'aiDenied'})
  }
  for(const loadChallenge of [
    ()=>{throw Error('missing')},()=>null,()=>({token}),
    ()=>({token,keyAuthorization:'bad.'+'x'.repeat(43)}),
    ()=>({token,keyAuthorization:keyAuthorization+'\n'}),
    ()=>({token,keyAuthorization:token+'.invalid'}),
    ()=>({token,keyAuthorization:token+'.'+'!'.repeat(43)})
  ]){
    expect(await createHandler({loadChallenge})(challenge(token)),404,{error:'aiDenied'})
  }
})
test('status reports missing configuration, with no provider or quota calls',async()=>{
  const ev=event('status')
  ev.headers.ORIGIN='null'
  for(const [env,ctx,enabled] of [
    [config,context,true],[{},context,false],[config,{},false],
    [config,{credentials:{...credentials,securityToken:''}},false],
    [{...config,PROOFLAB_QUOTA_BUCKET:'bad/bucket'},context,false],
    [{...config,DEEPSEEK_API_KEY:'   '},context,false]
  ]){
    const {run,calls}=mock({env})
    const r=await run(ev,ctx)
    expect(r,200,{enabled,model:'deepseek-flash'})
    assert.equal(r.headers['Access-Control-Allow-Origin'],'*')
    if(!enabled)expect(await run(event(),ctx),503,{error:'aiMissing'})
    assert.deepEqual(calls,[])
  }
})
test('CORS preflight accepts exactly the project and existing main site origins',async()=>{
  const {run,calls}=mock()
  for(const source of [origin,'https://nicholasshu.com','https://www.nicholasshu.com','https://nicholas-0131.github.io']){
    for(const action of ['assist','prove','status']){
      const ev=event(action)
      ev.requestContext.http.method='OPTIONS'
      ev.headers={origin:source}
      const r=await run(ev,{})
      expect(r,204)
      assert.equal(r.headers['Access-Control-Allow-Origin'],source)
      assert.equal(r.headers['Access-Control-Allow-Methods'],action==='status'?'GET':'POST')
      assert.match(r.headers['Access-Control-Allow-Headers'],/X-ProofLab-Client/)
    }
  }
  for(const source of ['null','https://prooflab.nicholasshu.com.example.org','https://evil.example.org','']){
    for(const method of ['POST','OPTIONS']){
      const ev=event()
      if(source)ev.headers.ORIGIN=source
      else delete ev.headers.ORIGIN
      ev.requestContext.http.method=method
      const r=await run(ev)
      expect(r,403,{error:'aiDenied'})
      assert.notEqual(r.headers['Access-Control-Allow-Origin'],source)
    }
  }
  assert.deepEqual(calls,[])
})
test('validation rejects malformed, oversized, untrusted and unsupported requests before quota',async()=>{
  const {run,calls}=mock()
  const invalid=[
    [ev=>ev.rawPath='/api/prooflab/unknown',404,'aiDenied'],
    [ev=>ev.requestContext.http.method='PUT',405,'aiDenied'],
    [ev=>delete ev.headers['X-ProofLab-Client'],403,'aiDenied'],
    [ev=>ev.headers['Content-Type']='text/plain',415,'aiInput'],
    [ev=>delete ev.requestContext.http.sourceIp,503,'aiUpstream'],
    [ev=>ev.requestContext.http.sourceIp='localhost',503,'aiUpstream'],
    [ev=>ev.headers['Content-Length']='131073',413,'aiInput'],
    [ev=>ev.body='甲'.repeat(44000),413,'aiInput'],
    [ev=>{ev.isBase64Encoded=true;ev.body=Buffer.alloc(131073).toString('base64')},413,'aiInput'],
    [ev=>{ev.isBase64Encoded=true;ev.body='!'+Buffer.from(ev.body).toString('base64')},400,'aiInput'],
    [ev=>ev.body='{bad',400,'aiInput'],
    [ev=>ev.body='{}',400,'aiInput'],
    [ev=>ev.body=JSON.stringify({...question,language:'x'}),400,'aiInput']
  ]
  for(const [change,status,error] of invalid){
    const ev=event()
    ev.headers['X-Forwarded-For']='203.0.113.1'
    change(ev)
    expect(await run(ev),status,{error})
  }
  assert.deepEqual(calls,[])
})
test('base64 proof request uses each invocation role and platform IP only, then calls Flash once',async()=>{
  const {run,calls}=mock()
  const ev=event()
  ev.isBase64Encoded=true
  ev.body=Buffer.from(ev.body).toString('base64')
  ev.headers['CF-Connecting-IP']='203.0.113.2'
  ev.headers['X-Forwarded-For']='203.0.113.1'
  ev.headers['X-Fc-Security-Token']='invalid'
  ev.requestContext.http.sourceIp='2001:db8::a'
  for(const token of ['one','two']){
    const role={...credentials,securityToken:token}
    const r=await run(ev,{credentials:role})
    expect(r,200,answer)
    assert.equal(r.headers['Access-Control-Allow-Origin'],origin)
    assert.deepEqual(calls.map(c=>c.kind),['reserve','model'])
    assert.deepEqual(calls[0].db,{bucket:config.PROOFLAB_QUOTA_BUCKET,...role})
    assert.equal(calls[0].ip,'2001:db8::a')
    const {url,init}=calls[1]
    assert.equal(url,'https://api.deepseek.com/chat/completions')
    assert.equal(init.headers.Authorization,'Bearer '+config.DEEPSEEK_API_KEY)
    assert.equal(init.redirect,'manual')
    assert.ok(init.signal instanceof AbortSignal)
    const sent=JSON.parse(init.body)
    assert.equal(sent.model,'deepseek-flash')
    assert.equal(JSON.parse(sent.messages[1].content).problem,question.problem)
    calls.length=0
  }
})
test('assistance uses the same reservation path, with original reply format',async()=>{
  const response={message:'Use the definition.'}
  const {run,calls}=mock({response})
  const ev=event('assist',{language:'en',problem:'1+1=2',task:'why',context:[]})
  delete ev.rawPath
  expect(await run(ev),200,response)
  assert.deepEqual(calls.map(c=>c.kind),['reserve','model'])
  assert.equal(JSON.parse(calls[1].init.body).max_tokens,4096)
})
test('limits, storage errors and ambiguous reservations all block the provider',async()=>{
  for(const reservation of ['aiQuota','aiBusy',new Error(credentials.accessKeySecret),false,'bad']){
    const {run,calls}=mock({reservation})
    const limited=['aiQuota','aiBusy'].includes(reservation)
    expect(await run(event()),limited?429:503,{error:limited?reservation:'aiUpstream'})
    assert.deepEqual(calls.map(c=>c.kind),['reserve'])
  }
})
test('provider account details are not exposed and there is no implicit retry',async()=>{
  for(const providerStatus of [401,402,403,429]){
    const {run,calls}=mock({providerStatus})
    const busy=providerStatus===429
    expect(await run(event()),busy?429:503,{error:busy?'aiBusy':'aiUpstream'})
    assert.deepEqual(calls.map(c=>c.kind),['reserve','model'])
  }
})
test('production quota and provider modules cooperate across instances with mocked HTTP',async t=>{
  const now=Date.UTC(2026,4,3,2,0,0)
  t.mock.method(Date,'now',()=>now)
  let log='',modelCalls=0
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    if(url==='https://api.deepseek.com/chat/completions'){
      assert.equal(log.trim().split('\n').length,++modelCalls)
      assert.equal(init.headers.Authorization,'Bearer '+config.DEEPSEEK_API_KEY)
      return Response.json({choices:[{message:{content:JSON.stringify(answer)}}]})
    }
    const target=new URL(url)
    assert.equal(target.hostname,config.PROOFLAB_QUOTA_BUCKET+'.oss-cn-hongkong.aliyuncs.com')
    assert.equal(target.pathname,'/prooflab-quota/2026-05-03.log')
    assert.equal(init.headers['x-oss-security-token'],credentials.securityToken)
    if(init.method==='GET')return log?new Response(log):new Response('<Error><Code>NoSuchKey</Code></Error>',{status:404})
    assert.equal(init.method,'POST')
    assert.ok(target.searchParams.has('append'))
    assert.equal(target.searchParams.get('position'),String(log.length))
    log+=init.body
    return new Response(null,{headers:{'x-oss-next-append-position':String(log.length)}})
  })
  for(let i=0;i<7;i++){
    const run=createHandler({env:config})
    const r=await run(Buffer.from(JSON.stringify(event())),context)
    if(i<6)expect(r,200,answer)
    else expect(r,429,{error:'aiBusy'})
  }
  assert.equal(modelCalls,6)
  assert.equal(log.includes(question.problem),false)
  assert.equal(log.includes('192.0.2.51'),false)
})

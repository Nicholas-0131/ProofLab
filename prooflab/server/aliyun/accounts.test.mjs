import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash,createHmac} from 'node:crypto'
import {createHandler} from './index.js'
import {createAccounts} from './accounts.mjs'
import {accountStore} from './account-store.mjs'
import {deliver} from './mail.mjs'

const admin='teacher@example.test',alice='alice@example.test',bob='bob@example.test'
const config={key:'ab'.repeat(32),admin:createHash('sha256').update(admin).digest('hex'),
  sender:'test@mail.prooflab.nicholasshu.com'}
const credentials={accessKeyId:'fake-id',accessKeySecret:'fake-secret',securityToken:"fake+sts/='!*()"}
const env={PROOFLAB_QUOTA_BUCKET:'fake-bucket',DEEPSEEK_API_KEY:'fake-model-key'}
const db={bucket:env.PROOFLAB_QUOTA_BUCKET,...credentials}
const origin='https://prooflab.nicholasshu.com',ip='192.0.2.55'
const start=Date.parse('2026-12-18T03:00:00Z'),minute=60000,day=86400000
const root='/prooflab-accounts/',head=root+'head',log='/prooflab-quota/2026-12-18.log'
const proof={title:'Private proof',data:{mode:'tree',nodes:[{id:'A',from:[],text:'Private hypothesis'}]}}
const error=(status,code)=>new Response('<Error><Code>'+code+'</Code></Error>',{status})

// Exercise production signing, encryption and compare-and-append across fresh FC invocations.
function fixture(t){
  const previous=process.env.PROOFLAB_PREVIOUS_USAGE
  delete process.env.PROOFLAB_PREVIOUS_USAGE
  t.after(()=>{
    if(previous===undefined)delete process.env.PROOFLAB_PREVIOUS_USAGE
    else process.env.PROOFLAB_PREVIOUS_USAGE=previous
  })
  const objects=new Map(),outbox=[]
  const f={objects,outbox,now:start,conflicts:0,models:0,store:accountStore(db,config.key)}
  t.mock.method(Date,'now',()=>f.now)
  t.mock.method(globalThis,'fetch',async(address,options)=>{
    const url=new URL(address),path=url.pathname
    const {method,headers,body}=options
    if(address==='https://dm.aliyuncs.com/'){
      const fields=new URLSearchParams(body)
      outbox.push({email:fields.get('ToAddress'),code:fields.get('TextBody').match(/\d{6}/)[0]})
      if(f.mailFailure)throw Error('provider detail')
      return Response.json({EnvId:'fake'})
    }
    if(address==='https://api.deepseek.com/chat/completions'){
      f.models++
      return Response.json({choices:[{message:{content:'{"verdict":"explanation","message":"OK"}'}}]})
    }
    assert.equal(url.origin,'https://fake-bucket.oss-cn-hongkong.aliyuncs.com')
    assert.match(path,/^\/(prooflab-accounts\/(head|(state|project)-[a-f0-9]{32})|prooflab-quota\/[\d-]+\.log)$/)
    assert.equal(headers['x-oss-security-token'],credentials.securityToken)
    assert.match(headers.authorization,/^OSS4-HMAC-SHA256 Credential=fake-id\/.+Signature=[a-f0-9]{64}$/)
    assert.equal(options.redirect,'error')
    if(body)assert.equal(headers['content-md5'],createHash('md5').update(body).digest('base64'))
    const old=objects.get(path)
    if(method==='GET')return old?new Response(old,{headers:{'content-length':String(old.length)}}):error(404,'NoSuchKey')
    if(method==='PUT'){
      objects.set(path,Buffer.from(body))
      return new Response(null)
    }
    if(method==='DELETE'){
      objects.delete(path)
      return new Response(null,{status:204})
    }
    assert.equal(method,'POST')
    assert.match(url.search,/^\?append&position=\d+$/)
    if(Number(url.searchParams.get('position'))!==(old?.length??0)){
      f.conflicts++
      return error(409,'PositionNotEqualToLength')
    }
    const next=Buffer.concat([old??Buffer.alloc(0),Buffer.from(body)])
    objects.set(path,next)
    if(f.loseAck)throw Error('acknowledgement lost')
    return new Response(null,{headers:{'x-oss-next-append-position':String(next.length)}})
  })
  async function call(action,body={},cookie='',options={}){
    const publicApi=['status','prove','assist'].includes(action)
    const event={rawPath:'/api/prooflab/'+(publicApi?'':'account/')+action,
      requestContext:{http:{method:options.method??(action==='status'?'GET':'POST'),sourceIp:options.ip??ip}},
      headers:{origin,'X-ProofLab-Client':'1','Content-Type':'application/json',cookie,...options.headers},
      body:JSON.stringify(body),cookies:options.cookies}
    const handle=createHandler({env,config,...options.handler})
    const result=await handle(Buffer.from(JSON.stringify(event)),{credentials})
    assert.equal(result.headers['Cache-Control'],'no-store')
    for(const secret of [config.key,credentials.accessKeySecret,credentials.securityToken,'provider detail'])
      assert.ok(!JSON.stringify(result).includes(secret))
    const set=result.headers['Set-Cookie']
    return {status:result.statusCode,data:result.body&&JSON.parse(result.body),headers:result.headers,
      cookie:set?.split(';')[0]}
  }
  async function issue(email,invite){
    const count=outbox.length
    const r=await call('send',{email,invite})
    assert.deepEqual(ok(r),{ok:true})
    assert.match(r.headers['Set-Cookie'],/^__Host-plverify=[a-f0-9]{64}; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=300$/)
    assert.equal(outbox.length,count+1)
    const message=outbox.at(-1)
    assert.equal(message.email,email.trim().toLowerCase())
    return (session='')=>call('verify',message,session?session+'; '+r.cookie:r.cookie)
  }
  async function login(email,invite){
    const verify=await issue(email,invite)
    const r=await verify()
    assert.deepEqual(ok(r),{user:{email,admin:email===admin}})
    assert.match(r.headers['Set-Cookie'],/^__Host-prooflab=[a-f0-9]{64}; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=/)
    assert.ok(r.headers['Set-Cookie'].endsWith('Max-Age='+(email===admin?3600:28800)))
    return (action,body={},options)=>call(action,{actor:email,...body},r.cookie,options)
  }
  return Object.assign(f,{call,issue,login})
}
function ok(r){
  assert.equal(r.status,200,JSON.stringify(r.data))
  return r.data
}
function denied(r,status,error){
  assert.equal(r.status,status)
  assert.deepEqual(r.data,{error})
  assert.equal(r.cookie,undefined)
}

test('account endpoints require the exact origin, client header, JSON, platform IP and configuration',async t=>{
  const {call,objects,outbox}=fixture(t)
  for(const headers of [{origin:'https://nicholasshu.com'},{origin:'null'},{'X-ProofLab-Client':''},{'Content-Type':'text/plain'}])
    denied(await call('send',{email:admin},'',{headers}),403,'denied')
  denied(await call('send',{email:admin},'',{ip:'bad',headers:{'X-Forwarded-For':ip}}),403,'denied')
  denied(await call('me',{},'',{method:'GET'}),405,'aiDenied')
  const preflight=await call('me',{},'',{method:'OPTIONS'})
  assert.equal(preflight.status,204)
  assert.equal(preflight.headers['Access-Control-Allow-Credentials'],'true')
  assert.equal(preflight.headers['Access-Control-Allow-Origin'],origin)
  const disabled={handler:{config:null}}
  assert.deepEqual(ok(await call('me',{},'',disabled)),{enabled:false,user:null})
  denied(await call('send',{email:admin},'',disabled),503,'unavailable')
  for(const bad of [{key:''},{admin:alice},{sender:admin}])
    assert.throws(()=>createAccounts({db,config:{...config,...bad}}),/unavailable/)
  denied(await call('send',{email:'a..b@example.test'}),400,'invalid')
  denied(await call('send',{email:'一'.repeat(1400)}),400,'tooLarge')
  denied(await call('list',{actor:admin}),401,'login')
  assert.equal(objects.size+outbox.length,0)
})

test('unknown addresses get a dummy challenge, codes are bound to email and browser and cannot be replayed',async t=>{
  const {call,issue,outbox}=fixture(t)
  const dummy=await call('send',{email:bob,invite:'bogus'})
  assert.deepEqual(ok(dummy),{ok:true})
  assert.match(dummy.cookie,/^__Host-plverify=[a-f0-9]{64}$/)
  assert.equal(outbox.length,0)
  const verify=await issue(' '+admin.toUpperCase()+' ')
  const message=outbox[0]
  for(const cookie of ['',dummy.cookie])denied(await call('verify',message,cookie),400,'expired')
  const session=await verify()
  assert.deepEqual(ok(session),{user:{email:admin,admin:true}})
  denied(await verify(),400,'expired')
  assert.deepEqual(ok(await call('me',{},'',{cookies:['other=123',session.cookie]})),{enabled:true,...session.data})
  const logout=await call('logout',{},session.cookie)
  assert.deepEqual(ok(logout),{ok:true})
  assert.match(logout.headers['Set-Cookie'],/^__Host-prooflab=; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=0$/)
  assert.equal(ok(await call('me',{},session.cookie)).user,null)
})

test('five wrong codes lock the challenge, reissue invalidates old codes and expiry is strict',async t=>{
  const f=fixture(t)
  const first=await f.call('send',{email:admin})
  const message=f.outbox[0]
  const wrong=message.code==='000000'?'000001':'000000'
  denied(await f.call('verify',{...message,email:alice},first.cookie),400,'expired')
  for(let i=0;i<5;i++)
    denied(await f.call('verify',{...message,code:wrong},first.cookie),400,'expired')
  denied(await f.call('verify',message,first.cookie),400,'expired')
  f.now+=minute
  const second=await f.issue(admin)
  f.now+=minute
  const third=await f.issue(admin)
  denied(await second(),400,'expired')
  f.now+=5*minute
  denied(await third(),400,'expired')
  const fourth=await f.issue(admin)
  f.now+=5*minute-1
  ok(await fourth())
})

test('a mail error removes the pending code and never returns provider details or a cookie',async t=>{
  const f=fixture(t)
  f.mailFailure=true
  denied(await f.call('send',{email:admin}),503,'mail')
  assert.deepEqual((await f.store.read()).codes,[])
  assert.equal(f.outbox.length,1)
  f.mailFailure=false
  f.now+=minute-1
  ok(await f.call('send',{email:admin}))
  assert.equal(f.outbox.length,1)
  assert.deepEqual((await f.store.read()).codes,[])
  f.now++
  const verify=await f.issue(admin)
  ok(await verify())
})

test('failed delivery leaves a pending code for another email in the same browser valid',async t=>{
  const f=fixture(t),teacher=await f.login(admin)
  const {invite}=ok(await teacher('create'))
  const first=await f.call('send',{email:alice,invite})
  ok(first)
  const message=f.outbox.at(-1)
  assert.equal(message.email,alice)
  f.mailFailure=true
  denied(await f.call('send',{email:bob,invite},first.cookie),503,'mail')
  assert.equal((await f.store.read()).codes.length,1)
  assert.deepEqual(ok(await f.call('verify',message,first.cookie)),{user:{email:alice,admin:false}})
})

test('fresh verification in a shared browser invalidates its earlier session',async t=>{
  const f=fixture(t),first=await f.issue(admin),session=await first()
  ok(session)
  const {invite}=ok(await f.call('create',{actor:admin},session.cookie))
  const verify=await f.issue(alice,invite)
  const second=await verify(session.cookie)
  assert.deepEqual(ok(second),{user:{email:alice,admin:false}})
  assert.notEqual(second.cookie,session.cookie)
  assert.equal(ok(await f.call('me',{},session.cookie)).user,null)
  assert.deepEqual(ok(await f.call('me',{},second.cookie)).user,second.data.user)
})

test('mail limits apply per recipient, invitation, source IP and China day',async t=>{
  const f=fixture(t),teacher=await f.login(admin)
  const {invite}=ok(await teacher('create'))
  const other=ok(await teacher('create')).invite
  async function blocked(email,invite,options){
    const count=f.outbox.length
    const r=await f.call('send',{email,invite},'',options)
    if(r.status===200)assert.deepEqual(r.data,{ok:true})
    else denied(r,429,'limited')
    assert.equal(f.outbox.length,count)
  }
  await blocked(admin)
  for(let i=1;i<6;i++){
    f.now+=minute
    await f.issue(admin)
  }
  f.now+=minute
  await blocked(admin)
  for(let i=0;i<6;i++)await f.issue('user'+i+'@example.test',invite)
  await blocked(alice,invite)
  // Seed only the volume counters so the test never needs 100 OTP sends.
  await f.store.write(s=>{s.sent=Array(35).fill(s.sent.at(-1))})
  await blocked(alice,other,{headers:{'X-Forwarded-For':'203.0.113.1'}})
  f.now+=10*minute
  await f.issue(alice,other)
  await f.store.write(s=>{s.sent=Array(100).fill(s.sent[0])})
  await blocked(bob,other,{ip:'203.0.113.1'})
  f.now=Date.parse('2026-12-18T16:00:00Z')
  await f.issue(bob,other)
})

test('revocation and seven-day expiry invalidate pending codes as well as future sends',async t=>{
  const f=fixture(t),teacher=await f.login(admin)
  denied(await teacher('create',{label:'x'.repeat(41)}),400,'invalid')
  const {invite,expires}=ok(await teacher('create',{label:'  Test class  '}))
  assert.match(invite,/^PL-[a-f0-9]{24}$/)
  assert.equal(expires,start+7*day)
  const [record]=ok(await teacher('admin')).invites
  assert.deepEqual(record,{id:record.id,label:'Test class',expires,used:false,revoked:false})
  assert.match(record.id,/^[a-f0-9]{64}$/)
  const verify=await f.issue(alice,invite.toLowerCase())
  ok(await teacher('revoke',{id:record.id}))
  denied(await teacher('revoke',{id:record.id}),409,'conflict')
  assert.equal(ok(await teacher('admin')).invites[0].revoked,true)
  denied(await verify(),400,'expired')
  ok(await f.call('send',{email:bob,invite}))
  const other=ok(await teacher('create'))
  f.now=other.expires-1
  const pending=await f.issue(bob,other.invite)
  f.now++
  denied(await pending(),400,'expired')
  ok(await f.call('send',{email:alice,invite:other.invite}))
  assert.deepEqual(f.outbox.map(m=>m.email),[admin,alice,bob])
})

test('two workers racing for one invite register one user and preserve only the committed snapshot',async t=>{
  const f=fixture(t),teacher=await f.login(admin)
  const {invite}=ok(await teacher('create'))
  const a=await f.issue(alice,invite),b=await f.issue(bob,invite)
  const results=await Promise.all([a(),b()])
  assert.ok(f.conflicts>0)
  const win=results.findIndex(r=>r.status===200)
  assert.ok(win>=0)
  denied(results[1-win],400,'expired')
  const {user}=ok(results[win])
  assert.deepEqual(user,{email:[alice,bob][win],admin:false})
  assert.equal((await f.store.read()).users.length,1)
  assert.equal([...f.objects.keys()].filter(k=>k.startsWith(root+'state-')).length,1)
  const [record]=ok(await teacher('admin')).invites
  assert.equal(record.used,true)
  denied(await teacher('revoke',{id:record.id}),409,'conflict')
  f.now+=minute
  ok(await f.call('send',{email:[alice,bob][1-win],invite}))
  assert.equal(f.outbox.length,3)
  const again=await f.issue(user.email)
  const replays=await Promise.all([again(),again()])
  assert.deepEqual(replays.map(r=>r.status).sort(),[200,400])
})

test('sessions expire on the server and stale actors cannot act across account changes',async t=>{
  const f=fixture(t),teacher=await f.login(admin)
  const member=await f.login(alice,ok(await teacher('create')).invite)
  for(const action of ['admin','create','revoke','pause']){
    denied(await member(action),403,'denied')
    denied(await teacher(action,{actor:alice}),401,'login')
  }
  for(const action of ['list','put','get','remove']){
    denied(await member(action,{actor:undefined}),401,'login')
    denied(await member(action,{actor:admin}),401,'login')
  }
  f.now+=60*minute
  denied(await teacher('admin'),401,'login')
  assert.deepEqual(ok(await member('list')),{projects:[]})
  f.now=start+8*60*minute
  denied(await member('list'),401,'login')
  assert.equal(ok(await member('me')).user,null)
})

test('each owner has private, deduplicated copies even during concurrent uploads',async t=>{
  const f=fixture(t),teacher=await f.login(admin)
  const member=await f.login(alice,ok(await teacher('create')).invite)
  const [a,b]=await Promise.all([member('put',proof),member('put',proof)])
  const {id}=ok(a)
  assert.match(id,/^[a-f0-9]{32}$/)
  assert.deepEqual(ok(b),{id})
  assert.ok(f.conflicts>0)
  assert.equal([...f.objects.keys()].filter(k=>k.startsWith(root+'project-')).length,1)
  assert.deepEqual(ok(await member('list')),{projects:[{id,title:proof.title,updated:start}]})
  assert.deepEqual(ok(await teacher('list')),{projects:[]})
  for(const action of ['get','remove'])denied(await teacher(action,{id}),403,'denied')
  const other=ok(await teacher('put',proof))
  assert.notEqual(other.id,id)
  assert.deepEqual(ok(await member('get',{id})),proof)
  for(const bytes of f.objects.values()){
    for(const value of [alice,admin,proof.title,proof.data.nodes[0].text])assert.ok(!bytes.includes(value))
  }
  ok(await member('remove',{id}))
  assert.equal(f.objects.has(root+'project-'+id),false)
  denied(await member('get',{id}),403,'denied')
  assert.deepEqual(ok(await teacher('get',other)),proof)
})

test('invalid or private proof fields and oversized projects are rejected before any upload',async t=>{
  const f=fixture(t),teacher=await f.login(admin),before=f.objects.get(head)
  for(const extra of [{mode:'other'},{nodes:[]},{nodes:[{}]},{nodes:Array(301).fill(proof.data.nodes[0])},
    {photo:'x'},{image:null},{child:{notes:'private'}},{text:'data:image/jpeg;base64,x'},
    JSON.parse('{"__proto__":{}}'),{constructor:{}}])
    denied(await teacher('put',{...proof,data:{...proof.data,...extra}}),400,'invalid')
  denied(await teacher('put',{...proof,title:'  '}),400,'invalid')
  denied(await teacher('put',{...proof,data:{...proof.data,text:'文'.repeat(175000)}}),413,'tooLarge')
  assert.equal(f.objects.get(head),before)
  assert.equal(f.objects.size,2)
})

test('the hundredth copy is atomic, duplicate uploads stay idempotent at capacity',async t=>{
  const f=fixture(t),teacher=await f.login(admin)
  const first=ok(await teacher('put',proof))
  for(let i=1;i<99;i++)ok(await teacher('put',{...proof,title:'Copy '+i}))
  const last=await Promise.all(['A','B'].map(title=>teacher('put',{...proof,title})))
  assert.equal(last.filter(r=>r.status===200).length,1)
  denied(last.find(r=>r.status!==200),429,'quota')
  assert.deepEqual(ok(await teacher('put',proof)),first)
  assert.equal(ok(await teacher('list')).projects.length,100)
  assert.equal([...f.objects.keys()].filter(k=>k.startsWith(root+'project-')).length,100)
})

test('pause blocks paid calls and reservations, usage includes carried quota, members keep one limit across IPs',async t=>{
  const f=fixture(t),teacher=await f.login(admin)
  process.env.PROOFLAB_PREVIOUS_USAGE='2026-12-18=93'
  const question={problem:'Prove 1+1=2.',language:'en'}
  denied(await teacher('pause',{paused:'false'}),400,'invalid')
  ok(await teacher('pause',{paused:true}))
  assert.deepEqual(ok(await teacher('admin')),{paused:true,used:93,limit:100,invites:[]})
  const status=ok(await f.call('status'))
  assert.equal(status.accounts,true)
  assert.equal(status.enabled,false)
  assert.equal(status.vision,false)
  for(const action of ['prove','assist'])denied(await f.call(action,question),503,'aiMissing')
  assert.equal(f.models,0)
  assert.ok(!f.objects.has(log))
  ok(await teacher('pause',{paused:false}))
  assert.ok(ok(await f.call('status')).enabled)
  const verify=await f.issue(alice,ok(await teacher('create')).invite)
  const {cookie}=await verify()
  for(let i=1;i<=6;i++)ok(await f.call('prove',question,cookie,{ip:'192.0.2.'+i}))
  denied(await f.call('prove',question,cookie),429,'aiBusy')
  // A cookie supplied from another allowed website must not consume the member's quota.
  ok(await f.call('prove',question,cookie,{headers:{origin:'https://nicholasshu.com'}}))
  denied(await f.call('prove',question),429,'aiQuota')
  assert.equal(f.models,7)
  assert.equal(ok(await teacher('admin')).used,100)
  assert.ok(!f.objects.get(log).includes(alice))
  f.now=Date.parse('2026-12-18T16:00:00Z')
  const next=await f.login(admin)
  assert.equal(ok(await next('admin')).used,0)
})

test('lost append acknowledgements are never resubmitted, corrupt or missing snapshots fail closed',async t=>{
  const f=fixture(t)
  f.loseAck=true
  await assert.rejects(f.store.write(s=>{s.paused=true}),/acknowledgement lost/)
  assert.equal(f.objects.get(head).length,33)
  assert.equal((await f.store.read()).paused,true)
  const path=root+'state-'+f.objects.get(head).toString().trim()
  f.objects.get(path)[0]^=1
  denied(await f.call('me'),503,'unavailable')
  f.objects.delete(path)
  denied(await f.call('me'),503,'unavailable')
  f.objects.set(head,Buffer.from('bogus\n'))
  await assert.rejects(f.store.read(),/unavailable/)
  assert.throws(()=>accountStore(db,'ab'),/unavailable/)
})

test('encrypted projects authenticate both ciphertext and object path',async t=>{
  const {objects,store}=fixture(t)
  const a='a'.repeat(32),b='b'.repeat(32)
  await store.put(a,proof)
  const bytes=objects.get(root+'project-'+a)
  objects.set(root+'project-'+b,bytes)
  await assert.rejects(store.get(b))
  assert.deepEqual(await store.get(a),proof)
  await assert.rejects(accountStore(db,'cd'.repeat(32)).get(a))
  bytes[12]^=1
  await assert.rejects(store.get(a))
  await assert.rejects(store.get('../head'),/unavailable/)
})

test('DirectMail signs the exact RPC fields including temporary credentials and encoded text',async()=>{
  const nonces=new Set()
  const encode=value=>new URLSearchParams([['',value]]).toString().slice(1)
    .replaceAll('+','%20').replaceAll('*','%2A').replaceAll('%7E','~')
  for(const [language,subject] of [['zh','ProofLab 登录验证码'],['en','Your ProofLab sign-in code'],['ja','ProofLab ログイン認証コード']]){
    const email='student+label@example.test'
    await deliver(db,config.sender,email,'000123',language,async(url,options)=>{
      assert.equal(url,'https://dm.aliyuncs.com/')
      assert.equal(options.method,'POST')
      assert.equal(options.redirect,'error')
      assert.equal(options.cache,'no-store')
      assert.match(options.headers['Content-Type'],/^application\/x-www-form-urlencoded/)
      const params=new URLSearchParams(options.body)
      const signature=params.get('Signature')
      params.delete('Signature')
      const fields=Object.fromEntries(params)
      assert.equal(fields.AccountName,config.sender)
      assert.equal(fields.ToAddress,email)
      assert.equal(fields.Subject,subject)
      assert.match(fields.TextBody,/000123/)
      assert.equal(fields.Action,'SingleSendMail')
      assert.equal(fields.AccessKeyId,db.accessKeyId)
      assert.equal(fields.SecurityToken,db.securityToken)
      assert.equal(fields.SignatureMethod,'HMAC-SHA1')
      assert.match(fields.Timestamp,/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/)
      assert.ok(fields.SignatureNonce)
      nonces.add(fields.SignatureNonce)
      params.sort()
      const canonical=Array.from(params,([key,value])=>encode(key)+'='+encode(value)).join('&')
      const expected=createHmac('sha1',db.accessKeySecret+'&').update('POST&%2F&'+encode(canonical)).digest('base64')
      assert.equal(signature,expected)
      assert.ok(!options.body.includes(db.accessKeySecret))
      return Response.json({EnvId:'fake-id'})
    })
  }
  assert.equal(nonces.size,3)
})

test('DirectMail rejects failed or ambiguous delivery without logging the message or addressee',async t=>{
  const logs=[]
  t.mock.method(console,'error',(...args)=>logs.push(args))
  for(const [status,body] of [[200,{}],[403,{EnvId:'unexpected'}],[200,{Code:'Bad input: '+alice,Message:'123456'}]])
    await assert.rejects(deliver(db,config.sender,alice,'123456','en',async()=>Response.json(body,{status})),/mail/)
  for(const value of [alice,'123456',db.securityToken,db.accessKeySecret])assert.ok(!JSON.stringify(logs).includes(value))
})

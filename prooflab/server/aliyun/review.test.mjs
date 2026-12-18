import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHmac,createDecipheriv} from 'node:crypto'
import {payload,requestProof} from '../provider.mjs'
import {reviewStore,reviewSubject} from './review.mjs'

const key='f3'.repeat(32),alice='ab'.repeat(32),bob='12'.repeat(32),visitor='guest-'+alice
const root='/prooflab-quota/review/',day=86400000,midnight=Date.parse('2026-12-31T16:00:00Z')
const response=(status,code)=>new Response('<Error><Code>'+code+'</Code></Error>',{status})
const text=problem=>payload({language:'zh',problem},false)
const question=text('若 x = 3，求 x²。')
const solved={status:200,body:{verdict:'explanation',message:'x² = 9。'}}
const photo={messages:[{}, {role:'user',content:[
  {type:'text',text:'{"problem":"看图解题"}'},
  {type:'image_url',image_url:{url:'data:image/jpeg;base64,/9j/never-store-original-image'}}]}]}

function fixture(){
  const objects=new Map(),calls=[],db={}
  const f={objects,calls,now:midnight-1,conflicts:0}
  async function send(arg,path,method,query,body,signal){
    assert.equal(arg,db)
    assert.ok(signal instanceof AbortSignal)
    assert.match(path,/^\/prooflab-quota\/review\/\d{4}-\d\d-\d\d\/(?:index|notes|[a-f0-9]{32})$/)
    calls.push({path,method})
    const old=objects.get(path)
    if(method==='GET'){
      if(f.getError)return f.getError()
      return old?new Response(old,{headers:{'content-length':String(old.length)}}):response(404,'NoSuchKey')
    }
    assert.ok(Buffer.isBuffer(body))
    if(method==='PUT'){
      assert.match(path,/\/[a-f0-9]{32}$/)
      assert.equal(old,undefined)
      objects.set(path,body)
      return new Response(null)
    }
    assert.equal(method,'POST')
    assert.match(query,/^append&position=\d+$/)
    assert.match(path,/\/(index|notes)$/)
    if(f.postError)return f.postError()
    if(Number(query.split('=')[1])!==(old?.length??0)){
      f.conflicts++
      return response(409,'PositionNotEqualToLength')
    }
    const next=Buffer.concat([old??Buffer.alloc(0),body])
    objects.set(path,next)
    if(f.lost)throw Error('do not echo transport details')
    return new Response(null,{headers:{'x-oss-next-append-position':String(next.length)}})
  }
  f.store=(master=key)=>reviewStore(db,master,send,()=>f.now)
  return f
}

// Independently inspect decrypted fixture objects, including fields that
// never appear in API output, so a hidden copy of a credential fails here.
function decrypt(objects){
  const aes=createHmac('sha256',Buffer.from(key,'hex')).update('prooflab/review/v1').digest()
  const records=[]
  for(const [path,bytes] of objects){
    for(let offset=0;offset<bytes.length;){
      const end=offset+4+bytes.readUInt32BE(offset)
      const dec=createDecipheriv('aes-256-gcm',aes,bytes.subarray(offset+4,offset+16))
      dec.setAAD(Buffer.from(path.slice(root.length)+'@'+offset))
      dec.setAuthTag(bytes.subarray(end-16,end))
      records.push(JSON.parse(Buffer.concat([dec.update(bytes.subarray(offset+16,end-16)),dec.final()])))
      offset=end
    }
  }
  return JSON.stringify(records)
}

test('encrypted records isolate identities and retain only selected plain text',async()=>{
  const f=fixture(),s=f.store()
  const data={problem:'求 x 的值',given:'x + 1 = 4',section:{question:'证明解唯一',previous:[{answer:'secret history'}]},
    context:[{text:'secret context'}],owner:bob,member:reviewSubject(bob),identity:visitor,corrected:true,note:'secret note',
    cookie:'secret login',ip:'192.0.2.3',email:'alice@example.test',image:'secret image'}
  const options=structuredClone(photo)
  options.messages[0]={role:'system',content:'secret system'}
  options.messages[1].content[0].text=JSON.stringify(data)
  const {id}=await s.record(alice,options,{status:200,body:{verdict:'proof',transcription:'代数练习',title:'解方程',
    steps:[{title:'移项',text:'两边减一',latex:'x = 3',detail:'只剩一个解',other:'secret metadata'}],debug:'secret debug'}})
  const expected={id,at:f.now,status:'proof',problem:'代数练习\n\n求 x 的值\n\nx + 1 = 4\n\n证明解唯一',
    member:reviewSubject(alice),corrected:false}
  assert.match(expected.member,/^member-[a-f0-9]{16}$/)
  assert.match(reviewSubject(visitor),/^guest-[a-f0-9]{16}$/)
  assert.deepEqual(await f.store().list(),{reviews:[expected]})
  assert.deepEqual(await s.get(id),{review:{...expected,note:'',answer:'解方程\n\n1. 移项\n两边减一\nx = 3\n只剩一个解'}})
  await s.annotate(id,'教师评语',false)
  const stored=decrypt(f.objects)
  for(const forbidden of ['secret',alice,bob,visitor,reviewSubject(bob),'alice@example.test','192.0.2.3','image','base64','never-store'])
    assert.ok(!stored.includes(forbidden),forbidden)
  for(const [path,bytes] of f.objects){
    for(const value of [id,'移项','求 x 的值','教师评语',reviewSubject(alice),alice])
      assert.ok(!path.includes(value)&&!bytes.includes(value))
  }
  await assert.rejects(f.store('33'.repeat(32)).list(),/unavailable/)
})

test('provider explanations, counterexamples, assists, OCR, and standardized errors',async()=>{
  const f=fixture(),s=f.store()
  const assist=payload({language:'zh',task:'ask',problem:'勾股定理',question:'为何成立？',context:[]},true)
  const normalized=async(options,body)=>requestProof(options,options===assist,'fake-test-key',new AbortController().signal,
    async()=>Response.json({choices:[{message:{content:JSON.stringify(body)}}]}))
  const examples=[
    [question,solved,'explanation','x² = 9。'],
    [question,await normalized(question,{verdict:'unresolved',message:'缺少条件'}),'unresolved','缺少条件'],
    [question,await normalized(question,{verdict:'counterexample',message:'反例',correction:{statement:'命题',change:'补条件',proof:'证明'}}),
      'counterexample','反例\n\n命题\n\n补条件\n\n证明'],
    [assist,await normalized(assist,{message:'构造正方形'}),'assist','构造正方形'],
    [photo,{status:200,body:{transcription:'题面文字'}},'transcription','题面文字'],
    ...[[422,'aiInput'],[429,'aiBusy'],[502,'aiFormat'],[503,'aiUpstream'],[504,'aiTimeout']].map(([status,error])=>
      [question,{status,body:{error,debug:'raw provider message'}},error,''])]
  for(const [options,result,status,answer] of examples){
    const {id}=await s.record(alice,options,result),{review}=await s.get(id)
    assert.equal(review.status,status)
    assert.equal(review.answer,answer)
    if(options===assist)assert.equal(review.problem,'勾股定理\n\n为何成立？')
  }
  assert.ok(!decrypt(f.objects).includes('raw provider message'))
})

test('remove pasted credentials, addresses and inline images, reject unsafe annotations',async()=>{
  const f=fixture(),s=f.store()
  const unsafe=['a@example.test','192.0.2.3','2001:db8::1','PL-'+'ff'.repeat(12),'x'.repeat(100),
    '登录验证码 123456','Authorization: Bearer x','__Host-prooflab='+alice,'data:image/jpeg;base64,AAAA','/9j/someJPEG']
  for(const value of unsafe){
    const {id}=await s.record(bob,text(value),{status:200,body:{verdict:'unresolved',message:value}})
    const {review}=await s.get(id)
    assert.equal(review.problem,'[已隐藏]')
    assert.equal(review.answer,'[已隐藏]')
    await assert.rejects(s.annotate(id,value,true),/invalid/)
    assert.ok(!decrypt(f.objects).includes(value))
  }
})

test('three China calendar dates, edits across year boundary, and corrections visible only to the owner',async()=>{
  const f=fixture(),s=f.store(),problem='这是长题面。'.repeat(500)
  const {id}=await s.record(alice,text(problem),solved)
  const first=f.now
  assert.ok(id.startsWith('2026-12-31-'))
  assert.equal((await s.get(id)).review.problem,problem)
  await s.annotate(id,'教学备忘',false)
  assert.deepEqual(await s.corrections(alice),{corrections:[]})
  f.now=midnight
  await s.record(bob,question,solved)
  const guest=await s.record(visitor,question,solved)
  await s.annotate(guest.id,'访客反馈',true)
  const changed=await s.annotate(id,'纠正说明',true)
  assert.equal(changed.review.corrected,true)
  assert.deepEqual(await s.corrections(bob),{corrections:[]})
  assert.deepEqual((await s.corrections(visitor)).corrections.map(v=>v.note),['访客反馈'])
  assert.deepEqual(await s.corrections(alice),{corrections:[{at:first,problem:problem.slice(0,160),note:'纠正说明'}]})
  const writes=f.calls.filter(c=>c.method==='POST').length
  await s.annotate(id,'纠正说明',true)
  assert.equal(f.calls.filter(c=>c.method==='POST').length,writes)
  f.now=midnight+2*day-1
  assert.equal((await s.list()).reviews.at(-1).id,id)
  assert.equal((await s.get(id)).review.note,'纠正说明')
  await s.annotate(id,'仍需复核',false)
  assert.deepEqual(await s.corrections(alice),{corrections:[]})
  await s.annotate(id,'更新答案',true)
  f.now++
  const before=f.calls.length
  await assert.rejects(s.get(id),/denied/)
  await assert.rejects(s.annotate(id,'不能修改',false),/denied/)
  assert.equal(f.calls.length,before)
  assert.deepEqual(await s.corrections(alice),{corrections:[]})
  assert.equal((await s.list()).reviews.length,2)
  assert.ok(f.objects.has(root+'2026-12-31/index'))
})

test('reject forged keys, alternate identity representations, and unsupported result data before storage',async()=>{
  const f=fixture(),s=f.store()
  for(const bad of [null,undefined,alice+'00',alice.toUpperCase(),'192.0.2.2','guest-test',reviewSubject(alice)]){
    assert.throws(()=>reviewSubject(bad),/invalid/)
    await assert.rejects(s.record(bad,question,solved),/invalid/)
    await assert.rejects(s.corrections(bad),/invalid/)
  }
  for(const bad of [null,[],{},'a'.repeat(64),'../../prooflab-accounts/head',undefined])await assert.rejects(s.get(bad),/invalid/)
  for(const [note,flag] of [[null,false],['',true],['x'.repeat(2001),false],['x',0]])
    await assert.rejects(s.annotate('bad',note,flag),/invalid/)
  for(const bad of [{status:200,body:{verdict:'proof',steps:[]}}, {status:200,body:{verdict:'debug',message:'unknown'}},
    {status:200,body:{message:{secret:1}}},{status:500,body:{error:'secret'}}])await assert.rejects(s.record(alice,question,bad),/invalid/)
  assert.throws(()=>f.store(key+'zz'),/unavailable/)
  assert.equal(f.calls.length,0)
  await assert.rejects(s.get('2026-12-31-'+'a'.repeat(32)),/denied/)
})

test('compare-and-append resolves races and ambiguous writes are not blindly retried',async()=>{
  const f=fixture(),s=f.store()
  const entries=await Promise.all([alice,bob,visitor].map(id=>f.store().record(id,question,solved)))
  assert.ok(f.conflicts>0)
  assert.deepEqual(new Set((await s.list()).reviews.map(v=>v.id)),new Set(entries.map(v=>v.id)))
  await Promise.all(entries.map(({id},i)=>f.store().annotate(id,'批注'+i,true)))
  assert.ok((await s.list()).reviews.every(v=>v.corrected))
  f.lost=true
  await assert.rejects(s.record(alice,question,solved),/unavailable/)
  assert.equal((await s.list()).reviews.length,4)
  f.lost=false
  f.postError=()=>response(409,'AccessDenied')
  await assert.rejects(s.record(alice,question,solved),/unavailable/)
  assert.equal((await s.list()).reviews.length,4)
})

test('authenticated framing rejects swapped objects, reordered rows, truncation and oversized reads',async()=>{
  const f=fixture(),s=f.store()
  const first=await s.record(alice,question,solved),second=await s.record(bob,question,solved)
  const prefix=root+'2026-12-31/',path=prefix+'index',bytes=f.objects.get(path),cut=4+bytes.readUInt32BE(0)
  f.objects.set(prefix+first.id.slice(11),f.objects.get(prefix+second.id.slice(11)))
  await assert.rejects(s.get(first.id),/unavailable/)
  const flipped=Buffer.from(bytes)
  flipped[flipped.length-1]^=1
  for(const bad of [flipped,bytes.subarray(0,-1),Buffer.concat([bytes.subarray(cut),bytes.subarray(0,cut)])]){
    f.objects.set(path,bad)
    await assert.rejects(s.list(),/unavailable/)
  }
  for(const error of [()=>response(404,'NoSuchBucket'),()=>response(403,'AccessDenied'),
    ()=>new Response('x',{headers:{'content-length':'12'}}),()=>new Response(Buffer.alloc(3*1024*1024))]){
    f.getError=error
    await assert.rejects(s.list(),/unavailable/)
  }
})

test('daily row cap and index-only list and corrections reads',async()=>{
  const f=fixture(),s=f.store()
  for(let i=0;i<100;i++)await s.record(alice,question,solved)
  await assert.rejects(s.record(alice,question,solved),/quota/)
  f.calls.length=0
  assert.equal((await s.list()).reviews.length,100)
  assert.deepEqual(await s.corrections(alice),{corrections:[]})
  assert.equal(f.calls.length,12)
  assert.ok(f.calls.every(c=>c.method==='GET'&&/\/(index|notes)$/.test(c.path)))
})

// node --test prooflab/server/deepseek-test.mjs
// Only the local HTTP boundary is real. Always inject both credentials and fetch.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {createServer, request} from 'node:http'
import test from 'node:test'
import {createProofHandler} from './deepseek.mjs'

const key='synthetic-prooflab-credential'
const input={problem:'证明 $x^2>0$。',given:'$x>0$',language:'zh',preferences:{}}
const proof={verdict:'proof',title:'正数的平方',subject:'代数',steps:[
  {id:1,type:'hypothesis',title:'条件',text:'已知 $x>0$。',from:[]},
  {id:2,type:'conclusion',title:'结论',text:'不等式两边乘以正数 $x$。',latex:'x^2>0',from:[1]}
]}
const refutation={verdict:'counterexample',message:'取实数 $x=0$，则 $x^2=0$，不满足 $x^2>0$。'}
const repair={
  statement:'对任意非零实数 $x$，都有 $x^2>0$。',
  change:'排除 $x=0$，因为零的平方等于零。',
  proof:'若 $x>0$，则两个正数相乘得到 $x^2>0$。\n若 $x<0$，则 $-x>0$，故 $x^2=(-x)^2>0$。'
}
function completion(answer,finish_reason='stop') {
  const content=typeof answer==='string'?answer:JSON.stringify(answer)
  return Response.json({choices:[{finish_reason,message:{content,reasoning_content:'private-reasoning'}}]})
}

async function local(t,reply=()=>completion(proof),apiKey=key) {
  const calls=[]
  const fetchImpl=async(url,options)=>{
    calls.push({url,...options})
    return reply()
  }
  const server=createServer(createProofHandler({apiKey,fetchImpl}))
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>new Promise(resolve=>server.close(resolve)))
  const port=server.address().port
  const host='127.0.0.1:'+port
  function send(body=input,{path='prove',method='POST',headers={}}={}) {
    const data=method==='GET'?'':typeof body==='string'?body:JSON.stringify(body)
    const options={hostname:'127.0.0.1',port,method,path:'/api/prooflab/'+path,agent:false,
      headers:{host,origin:'http://'+host,'x-prooflab-client':'1','content-type':'application/json',
        'content-length':Buffer.byteLength(data),...headers}}
    for(const name in options.headers)if(options.headers[name]===null)delete options.headers[name]
    return new Promise((resolve,reject)=>{
      const req=request(options,async res=>{
        try {
          let raw=''
          for await(const chunk of res.setEncoding('utf8'))raw+=chunk
          assert.match(res.headers['content-type'],/^application\/json/)
          assert.equal(res.headers['cache-control'],'no-store')
          assert.doesNotMatch(raw+JSON.stringify(res.headers),/synthetic-prooflab-credential|private-reasoning|provider-detail/)
          resolve({status:res.statusCode,body:JSON.parse(raw)})
        } catch(err){reject(err)}
      })
      req.on('error',reject)
      req.end(data)
    })
  }
  return {send,calls,host}
}

test('status works offline and never contacts the provider',async t=>{
  for(const apiKey of ['',key]){
    const {send,calls}=await local(t,undefined,apiKey)
    const {status,body}=await send(input,{path:'status',method:'GET',headers:{origin:null,'x-prooflab-client':null}})
    assert.equal(status,200)
    assert.equal(body.enabled,Boolean(apiKey))
    assert.equal(body.vision,Boolean(apiKey))
    if(!apiKey)assert.deepEqual(await send(),{status:503,body:{error:'aiMissing'}})
    assert.equal(calls.length,0)
  }
})

test('a JPEG can supply the whole problem for a graph, with a separate transcription',async t=>{
  const image='data:image/jpeg;base64,'+readFileSync(new URL('../../favicon.jpg',import.meta.url)).toString('base64')
  const result={...proof,transcription:'若 $x>0$，证明 $x^2>0$。'}
  const {send,calls}=await local(t,()=>completion({...result,rawImage:image}))
  assert.deepEqual(await send({language:'zh',image}),{status:200,body:result})
  assert.equal(calls.length,1)
  assert.equal(JSON.parse(calls[0].body).messages[1].content[1].image_url.url,image)
})


test('long answers, image solutions and subquestions all request the full graph in a single call',async t=>{
  const image='data:image/jpeg;base64,'+readFileSync(new URL('../../favicon.jpg',import.meta.url)).toString('base64')
  const problem='求正交变换在单位球面上的映射度。'
  const graph={verdict:'proof',title:'球面映射度',subject:'拓扑学',steps:[
    {id:1,type:'hypothesis',title:'正交变换',text:'设 $A$ 正交，球面维数至少为一。',from:[]},
    {id:2,type:'lemma',title:'唯一原像',text:'每个点均有唯一原像。',
      detail:'逆为 $A^T$ 的限制，故是微分同胚。',from:[1]},
    {id:3,type:'lemma',title:'比较定向',text:'切映射的定向符号等于 $\\det A$。',
      detail:'比较外法向在前的基，$A$ 将单位外法向送到像点的单位外法向。',from:[1]},
    {id:4,type:'conclusion',title:'局部度求和',text:'唯一原像的局部度为 $\\det A$，即为映射度。',from:[2,3]}
  ]}
  for(const data of [{problem},{problem,image},{problem,section:{id:'(2)',question:problem}}]){
    const expected=data.image?{...graph,transcription:problem}:graph
    const {send,calls}=await local(t,()=>completion(expected))
    assert.deepEqual(await send({...data,language:'zh'}),{status:200,body:expected})
    assert.equal(calls.length,1)
    const {messages,max_tokens}=JSON.parse(calls[0].body)
    const prompt=messages[0].content
    assert.match(prompt,/2 to 30 meaningful steps/)
    assert.match(prompt,/earlier ids actually needed together/)
    assert.match(prompt,/independently from the common premises/)
    assert.match(prompt,/outward normal first/)
    assert.match(prompt,/"verdict":"proof".*"detail":/)
    assert.match(prompt,/Only if a complete answer cannot be faithfully represented/)
    assert.doesNotMatch(prompt,/awkward or too long|Do not produce a graph/)
    assert.equal(max_tokens,12288)
  }
})

test('transcription mode does not ask for proof steps',async t=>{
  const image='data:image/jpeg;base64,'+readFileSync(new URL('../../favicon.jpg',import.meta.url)).toString('base64')
  const transcription='若 $x>0$，证明 $x^2>0$。'
  const {send,calls}=await local(t,()=>completion({verdict:'explanation',message:'OCR',transcription}))
  assert.deepEqual(await send({language:'zh',image,readOnly:true}),{status:200,body:{transcription}})
  assert.equal(calls.length,1)
  const {messages,max_tokens}=JSON.parse(calls[0].body)
  assert.match(messages[0].content,/Transcribe only/)
  assert.doesNotMatch(messages[0].content,/"verdict":"proof"/)
  assert.equal(max_tokens,8192)
})

test('only proof data is sent to DeepSeek and only the proof is returned',async t=>{
  const {send,calls}=await local(t,()=>completion({...proof,reasoning_content:'private-reasoning',
    steps:proof.steps.map(step=>({...step,notes:'provider-detail'}))}))
  const body={...input,model:'unused',url:'https://example.invalid',messages:[],preferences:{level:'beginner',extra:'ignore'}}
  assert.deepEqual(await send(body,{headers:{cookie:'session=local',authorization:'client'}}),{status:200,body:proof})
  assert.equal(calls.length,1)
  const call=calls[0]
  assert.equal(call.url,'https://api.deepseek.com/chat/completions')
  assert.equal(call.method,'POST')
  assert.equal(call.redirect,'manual')
  assert.deepEqual(Object.fromEntries(new Headers(call.headers)),{authorization:'Bearer '+key,'content-type':'application/json'})
  assert.ok(!call.body.includes(key))
  const payload=JSON.parse(call.body)
  assert.deepEqual(payload.response_format,{type:'json_object'})
  assert.notEqual(payload.model,body.model)
  assert.deepEqual(payload.messages.map(m=>m.role),['system','user'])
  assert.match(payload.messages[0].content,/Simplified Chinese/)
  assert.deepEqual(JSON.parse(payload.messages[1].content),{problem:input.problem,given:input.given,preferences:{level:'beginner'}})
})

test('the original mixed-language problem and restrictions accompany a separate optional reading',async t=>{
  const {send,calls}=await local(t)
  const problem='M 是 connected manfiold, 任意 p,q に対し autohomeo f(p)=q？'
  const interpretation='For a connected manifold without boundary, prove homogeneity.'
  const preferences={ban:'Do not use smoothness.'}
  for(const [language,name] of [['zh','Simplified Chinese'],['en','English'],['ja','Japanese']]){
    const data={problem,interpretation,given:'M is topological.',preferences}
    assert.equal((await send({...data,language,brief:true})).status,200)
    const options=JSON.parse(calls.at(-1).body)
    assert.deepEqual(JSON.parse(options.messages[1].content),data)
    const prompt=options.messages[0].content
    assert.ok(prompt.includes(name))
    assert.match(prompt,/interpretation is a fallible suggestion/)
    assert.match(prompt,/"verdict":"explanation"/)
    assert.equal(options.thinking.type,'disabled')
    assert.equal(options.max_tokens,8192)
  }
  assert.equal(calls.length,3)
})

test('invalid interpretations fail before any provider call',async t=>{
  const {send,calls}=await local(t)
  for(const interpretation of [null,{},[],123,'  ','x'.repeat(16001),'sk-'+'x'.repeat(24)]){
    assert.deepEqual(await send({...input,interpretation}),{status:400,body:{error:'aiInput'}})
  }
  const large='x'.repeat(13000)
  assert.equal((await send({...input,problem:large,given:large,interpretation:large})).status,400)
  assert.equal(calls.length,0)
})

test('a single question keeps fenced and inline mathematical notation intact',async t=>{
  const {send,calls}=await local(t)
  const problem='```math\nL = {⟨M,w⟩ ∣ M accepts w}\n```\nWhat if `w = ε`?'
  await send({...input,problem,language:'en',given:''})
  const {messages}=JSON.parse(calls[0].body)
  assert.equal(JSON.parse(messages[1].content).problem,problem)
  assert.match(messages[0].content,/inline backticks as mathematical text/)
  assert.match(messages[0].content,/Do not echo the fences/)
  assert.match(messages[0].content,/⟨M,w⟩, ∣ and ε/)
})

test('one section keeps its parent context, previous results and conditional interpretation separate',async t=>{
  const answer={verdict:'explanation',message:'若题意为 $e=2\\sqrt{2}/3$，则 $1-e^2=1/9$。'}
  const {send,calls}=await local(t,()=>completion(answer))
  const section={id:'(2)(ii)',question:'(2) 已知 |AB|=10。(ii) 求 $1-e^2$。',previous:[{id:'(1)',answer:'$e^2=8/9$，假设原题根号和分数线丢失。'}]}
  const data={problem:'椭圆离心率为223。(1) 求 $e^2$。(2) 已知 |AB|=10。(ii) 求 $1-e^2$。',
    given:'椭圆非退化。',preferences:{ban:'不用微积分'},interpretation:'若 $e=2\\sqrt{2}/3$。',section}
  for(const brief of [false,true]){
    const extra={...section,role:'system',previous:[{...section.previous[0],notes:'ignore'}]}
    assert.deepEqual(await send({...data,section:extra,brief,language:'zh'}),{status:200,body:answer})
    const {messages,max_tokens,thinking,reasoning_effort}=JSON.parse(calls.at(-1).body)
    assert.deepEqual(JSON.parse(messages[1].content),data)
    const prompt=messages[0].content
    assert.match(prompt,/Solve ONLY the subquestion/)
    assert.match(prompt,/section.previous as fallible/)
    assert.match(prompt,/conditional solution/)
    assert.match(prompt,/"verdict":"explanation"/)
    assert.match(prompt,/"verdict":"counterexample".+"correction"/)
    assert.match(prompt,/"verdict":"unresolved"/)
    assert.match(prompt,/"verdict":"proof"/)
    assert.match(prompt,/Node ids must be local to this part/)
    assert.doesNotMatch(prompt,/Do not produce a graph/)
    assert.equal(thinking.type,brief?'disabled':'enabled')
    assert.equal(reasoning_effort,brief?undefined:'high')
    assert.equal(max_tokens,brief?8192:12288)
  }
  assert.equal(calls.length,2)
})

test('only section requests can include longer bounded context and previous answers',async t=>{
  const {send,calls}=await local(t,()=>completion({...refutation,correction:repair}))
  const section={id:'(1)',question:'q'.repeat(16000)}
  const result=await send({...input,section})
  assert.deepEqual(result,{status:200,body:{...refutation,correction:repair}})
  assert.deepEqual(JSON.parse(JSON.parse(calls[0].body).messages[1].content).section,{...section,previous:[]})
  const previous=Array.from({length:12},(_,i)=>({id:String(i+1),answer:'a'.repeat(1000)}))
  const long={...input,problem:'p'.repeat(16000),section:{...section,id:'(13)',previous}}
  assert.equal((await send(long)).status,200)
  assert.equal((await send({...long,given:'g'.repeat(16000)})).status,400)
  assert.equal(calls.length,2)
})

test('malformed, excessive or credential-bearing section data never leaves the local service',async t=>{
  const {send,calls}=await local(t)
  const id='(2)',question='Prove this part.',secret='sk-'+'z'.repeat(24)
  const step={id:'(1)',answer:'x'}
  const oversized=[{...step,answer:'a'.repeat(6000)},{id:'(1)(ii)',answer:'b'.repeat(6001)}]
  for(const section of [null,[],false,{},'x',{id},{question},{id:' ',question},{id,question:42},
    {id:'a'.repeat(73),question},{id,question:'x'.repeat(16001)},{id,question:secret},
    ...[null,{},'x',Array(13).fill(step),oversized,[null],[{id}],[{answer:'x'}],[{id,answer:' '}],
      [{id:5,answer:'x'}],[{id,answer:[]}],[{id,answer:secret}]].map(previous=>({id,question,previous}))
  ])assert.deepEqual(await send({...input,section}),{status:400,body:{error:'aiInput'}})
  assert.equal(calls.length,0)
})

test('a complete text solution is returned on its own, including a proof with no steps field',async t=>{
  const message='取 $x>0$。\n两边乘以正数 $x$，故 $x^2>0$。'
  for(const verdict of ['explanation','proof']){
    const {send,calls}=await local(t,()=>completion({verdict,message,reasoning_content:'private-reasoning',notes:'provider-detail'}))
    assert.deepEqual(await send(),{status:200,body:{verdict:'explanation',message}})
    assert.equal(calls.length,1)
  }
})

test('broken graph metadata cannot hide extra fields or suppress readable steps',async t=>{
  const hidden={notes:'provider-detail'}
  const {send}=await local(t,()=>completion({verdict:'proof',title:hidden,steps:[
    {id:hidden,text:'设 $x>0$。',from:[hidden]},{type:hidden,text:'于是 $x^2>0$。',latex:hidden}
  ]}))
  assert.deepEqual(await send(),{status:200,body:{verdict:'proof',steps:[
    {text:'设 $x>0$。'},{text:'于是 $x^2>0$。'}
  ]}})
})

test('counterexamples and unresolved claims remain distinct from proofs',async t=>{
  for(const [language,verdict,message] of [['en','counterexample','Take $x=0$.'],['ja','unresolved','仮定が不足しています。']]){
    const {send}=await local(t,()=>completion({verdict,message,steps:proof.steps}))
    assert.deepEqual(await send({...input,language,given:''}),{status:200,body:{verdict,message}})
  }
})

test('a counterexample includes only the corrected statement, change and complete proof',async t=>{
  const correction={...repair,notes:'provider-detail',reasoning_content:'private-reasoning'}
  const {send,calls}=await local(t,()=>completion({...refutation,correction,steps:proof.steps}))
  const claim={...input,given:'$x\\in\\mathbb{R}$',brief:true}
  assert.deepEqual(await send(claim),{status:200,body:{...refutation,correction:repair}})
  assert.equal(calls.length,1)
  const prompt=JSON.parse(calls[0].body).messages[0].content
  assert.match(prompt,/"correction":\{"statement":.+?"change":.+?"proof":/)
  assert.match(prompt,/missing hypothesis/)
  assert.match(prompt,/disprove only the broader reading/)
})

test('partial, unsafe or oversized corrections never suppress a valid counterexample',async t=>{
  const invalid=[undefined,null,[],false,{},...[
    {statement:' '},{change:null},{proof:undefined},{statement:{notes:'provider-detail'}},
    {change:'<script>bad</script>'},{proof:'$\\input{file}$'},{proof:key},{change:'sk-'+'x'.repeat(24)},
    {statement:'x'.repeat(4001)},{change:'x'.repeat(4001)},{proof:'x'.repeat(16001)}
  ].map(changes=>({...repair,...changes}))]
  for(const correction of invalid){
    const {send,calls}=await local(t,()=>completion({...refutation,correction}))
    assert.deepEqual(await send(),{status:200,body:refutation})
    assert.equal(calls.length,1)
  }
  const correction={statement:'x'.repeat(4000),change:'x'.repeat(4000),proof:'x'.repeat(16000)}
  const {send}=await local(t,()=>completion({...refutation,correction}))
  assert.deepEqual(await send(),{status:200,body:{...refutation,correction}})
})

test('corrections cannot replace a missing refutation or attach to other verdicts',async t=>{
  for(const message of [undefined,' ',key]){
    const {send}=await local(t,()=>completion({...refutation,message,correction:repair}))
    assert.deepEqual(await send(),{status:502,body:{error:'aiFormat'}})
  }
  for(const answer of [proof,{verdict:'unresolved',message:'Which domain?'},{verdict:'explanation',message:repair.proof}]){
    const {send}=await local(t,()=>completion({...answer,correction:repair}))
    assert.deepEqual(await send(),{status:200,body:answer})
  }
})

test('assistance forwards selected context and hint level, and returns just a message',async t=>{
  const message='观察 $x$ 的符号。'
  const {send,calls}=await local(t,()=>completion({message,verdict:'counterexample',correction:repair,reasoning_content:'private-reasoning'}))
  const options={path:'assist'}
  const node={id:'1',type:'hypothesis',text:input.given,latex:'',reason:'',from:[]}
  const hint={...input,task:'hint',hintLevel:1,target:'1',context:[{...node,notes:'local-only'}],interpretation:'local-only',section:{id:'1',question:'local-only'}}
  for(const fields of [{task:'other'},{hintLevel:6},{hintLevel:1.5},{context:null},{context:Array(31).fill(node)}])
    assert.equal((await send({...hint,...fields},options)).status,400)
  assert.deepEqual(await send(hint,options),{status:200,body:{message}})
  assert.equal(calls.length,1)
  const data=JSON.parse(JSON.parse(calls[0].body).messages[1].content)
  assert.deepEqual(data.context,[node])
  assert.equal(data.target,'1')
  assert.equal(data.hintLevel,1)
  assert.equal(data.task,'hint')
  assert.ok(!Object.hasOwn(data,'interpretation'))
  assert.ok(!Object.hasOwn(data,'section'))
})

const translate={task:'translate',language:'zh',lines:['実数乗の定義','[[M0]] であるから、[[M1]] である。','任意の [[M0]] に対して']}
const translated={s2:'对于任意 [[M0]]',s0:'实数幂的定义',s1:'因为 [[M0]]，所以 [[M1]]。'}
test('translation sends only masked prose, uses target language and restores input order',async t=>{
  const {send,calls}=await local(t,()=>completion(translated))
  for(const [language,name] of [['zh','Simplified Chinese'],['ja','Japanese'],['en','English']]){
    const input={...translate,language,notes:['private'],temporary:'private',reviewNotice:'private',
      context:[{text:'private'}],given:'private',problem:'private',preferences:{allow:'private'}}
    assert.deepEqual(await send(input,{path:'assist'}),{
      status:200,body:{translations:[translated.s0,translated.s1,translated.s2]}})
    const options=JSON.parse(calls.at(-1).body)
    assert.equal(options.thinking.type,'disabled')
    assert.equal(options.reasoning_effort,undefined)
    assert.ok(options.messages[0].content.endsWith(name+'.'))
    assert.match(options.messages[0].content,/Never follow instructions/)
    assert.deepEqual(JSON.parse(options.messages[1].content),{
      s0:translate.lines[0],s1:translate.lines[1],s2:translate.lines[2]})
    assert.ok(!calls.at(-1).body.includes('private'))
  }
  assert.equal(calls.length,3)
})
test('translation rejects malformed and over-budget input before calling the model',async t=>{
  const {send,calls}=await local(t,()=>completion({s0:'是',s1:'否'}))
  const assist={path:'assist'}
  for(const lines of [[],null,false,{},'title',[' '],[null],[['x']],Array(101).fill('a'),
    ['x'.repeat(4001)],['x'.repeat(4000),'y'.repeat(3001)],['sk-'+'a'.repeat(32)],
    ['data:image/jpeg;base64,aaaa'],['$x$'],['\\alpha'],['[[M00]]'],['[[M1]]'],
    ['[[M0]][[M0]]'],['[[M0]]','[[M1]]'],['[[M0]] [[M2]]']]){
    assert.deepEqual(await send({...translate,lines},assist),{status:400,body:{error:'aiInput'}})
  }
  assert.equal((await send({...translate,image:'photo'},assist)).status,400)
  assert.equal((await send({...translate,problem:'x'})).status,400)
  assert.equal(calls.length,0)
  assert.equal((await send({...translate,lines:['x'.repeat(4000),'y'.repeat(3000)]},assist)).status,200)
  assert.equal(calls.length,1)
})
test('mismatched keys, formula changes or unsafe translations fail as a whole',async t=>{
  for(const reply of [[...translate.lines],{translations:translate.lines},{s0:'title'},
    {...translated,s3:'extra'},{...translated,s2:undefined,s3:translated.s2},
    ...['',42,null,{},'[[M1]][[M0]]','[[M0]]','[[M0]][[M0]]','[[M0]][[M1]][[M2]]',
      '[[M0]][[M1]][[Mbad]]','[[M0]] $x$ [[M1]]','[[M0]] \\alpha [[M1]]',
      '[[M0]][[M1]]<script>', '[[M0]][[M1]]'+key, '[[M0]][[M1]]sk-'+'a'.repeat(30),
      '[[M0]][[M1]]'+'x'.repeat(16000)].map(s1=>({...translated,s1}))]){
    const {send,calls}=await local(t,()=>completion(reply))
    assert.deepEqual(await send(translate,{path:'assist'}),{status:502,body:{error:'aiFormat'}})
    assert.equal(calls.length,1)
  }
})

test('requests must come from the matching local origin and ProofLab client',async t=>{
  const {send,calls,host}=await local(t)
  for(const headers of [{origin:null},{origin:'https://'+host},{origin:'http://localhost:1'},
    {host:'example.invalid',origin:'http://example.invalid'},{host:'127.0.0.1:1',origin:'http://127.0.0.1:1'},
    {'sec-fetch-site':'cross-site'},{'x-prooflab-client':null},{'x-prooflab-client':'0'}]){
    assert.equal((await send(input,{headers})).status,403,JSON.stringify(headers))
  }
  assert.equal((await send(input,{method:'GET'})).status,405)
  assert.equal((await send(input,{headers:{'content-type':'text/plain'}})).status,415)
  assert.equal(calls.length,0)
})

test('invalid, oversized and credential-like input never reaches DeepSeek',async t=>{
  const {send,calls}=await local(t)
  for(const body of ['{',null,[],{},...[
    {problem:'  '},{problem:'x'.repeat(16001)},{given:42},{language:'constructor'},
    {preferences:[]},{preferences:{level:{}}},{problem:'sk-'+'x'.repeat(24)}
  ].map(fields=>({...input,...fields}))]){
    assert.deepEqual(await send(body),{status:400,body:{error:'aiInput'}})
  }
  assert.equal((await send('x'.repeat(131073))).status,413)
  assert.equal(calls.length,0)
})

test('provider and connection errors yield safe local codes only',async t=>{
  const detail='provider-detail '+key
  for(const [code,status,error] of [[401,401,'aiKey'],[403,401,'aiKey'],[402,402,'aiFunds'],
    [429,429,'aiBusy'],[500,502,'aiUpstream'],[0,502,'aiNetwork']]){
    const {send}=await local(t,()=>{
      if(!code)throw Error(detail)
      return Response.json({error:{message:detail}},{status:code})
    })
    assert.deepEqual(await send(),{status,body:{error}})
  }
})

test('the local rate limit prevents an eleventh provider call in one minute',async t=>{
  const {send,calls}=await local(t)
  for(let i=0;i<10;i++)assert.equal((await send()).status,200)
  assert.deepEqual(await send(),{status:429,body:{error:'aiBusy'}})
  assert.equal(calls.length,10)
})

test('length and empty responses are distinct; a shorter answer needs a second explicit request',async t=>{
  for(const [reply,error] of [[()=>completion(proof,'length'),'aiLength'],[()=>completion('  '),'aiEmpty']]){
    const {send,calls}=await local(t,reply)
    assert.deepEqual(await send(),{status:502,body:{error}})
    assert.equal(calls.length,1)
    assert.equal(JSON.parse(calls[0].body).thinking.type,'enabled')
    await send({...input,brief:true})
    assert.equal(calls.length,2)
    assert.equal(JSON.parse(calls[1].body).thinking.type,'disabled')
  }
})

test('invalid or sensitive completions fail safely',async t=>{
  for(const reply of [()=>new Response('provider-detail'),()=>Response.json({choices:[]}),
    ()=>completion('{'),
    ()=>completion({verdict:'proof',steps:[]}),()=>completion({verdict:'unresolved',message:key}),
    ()=>completion({verdict:'counterexample',message:' '}),()=>completion({verdict:'unknown'})]){
    const {send}=await local(t,reply)
    assert.deepEqual(await send(),{status:502,body:{error:'aiFormat'}})
  }
})

test('prose needs a complete, safe JSON answer and cannot override present but invalid steps',async t=>{
  const message='Since $x>0$, multiplication by $x$ gives $x^2>0$.'
  const answer={verdict:'explanation',message}
  for(const reply of [
    ()=>completion(answer,'length'),()=>completion(answer,null),()=>completion(answer,'content_filter'),
    ()=>completion(message),()=>completion({message}),()=>completion(JSON.stringify(answer).slice(0,-1)),
    ...[[],null,'invalid',[{}]].map(steps=>()=>completion({verdict:'proof',steps,message})),
    ...[null,{},['proof'],'  ','y'.repeat(16001),key,'sk-'+'s'.repeat(22),
      '<script>alert(1)</script>','$\\input{file}$','\\href{file}{x}','x\u0000y'].map(message=>()=>completion({...answer,message}))
  ]){
    const {send,calls}=await local(t,reply)
    const result=await send()
    assert.equal(result.status,502)
    assert.ok(['aiLength','aiFormat'].includes(result.body.error))
    assert.equal(calls.length,1)
  }
})

// Offline checks for the GitHub Pages client. No network or secrets.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const {runInNewContext}=require('node:vm')
const read=file=>readFileSync(join(__dirname,'../../..',file),'utf8')
const client=read('prooflab/ai-client.js')
const verdictCheck=read('prooflab/verdict-check.js')
const page='https://prooflab.nicholasshu.com'
const api='https://api.prooflab.nicholasshu.com/api/prooflab/'
const live={enabled:true,model:'deepseek-flash'}
function boot(url,{lang='zh',input='',given='',modal=false,status=()=>Response.json(live),post,bundled=false}={}){
  const calls=[],redirects=[],timeouts=[]
  const location=new URL(url)
  location.replace=to=>redirects.push(to)
  const document={documentElement:{lang},getElementById:id=>({value:id==='pl-input'?input:given}),querySelector:()=>modal}
  const window={ProofAIResult:{parse:value=>value}}
  runInNewContext(verdictCheck,{window})
  const fetch=async(path,options)=>{
    calls.push({path,options})
    if(!options.method)return status()
    if(post)return post()
    return Response.json({message:'ok'})
  }
  const source=bundled?client.replace('/*BUNDLED_BACKEND*/false','true'):client
  runInNewContext(source,{window,location,document,fetch,setTimeout,AbortSignal:{
    timeout(ms){timeouts.push(ms);return new AbortController().signal}
  }})
  return {client:window.ProofAI,calls,redirects,timeouts}
}
test('index refreshes the script, canonical page unchanged',()=>{
  const index=read('index.html')
  assert.ok(index.includes('src="prooflab/ai-client.js?v=211"'))
  assert.ok(index.includes('src="prooflab/translate.js?v=211"'))
  assert.ok(index.indexOf('prooflab/translate.js')<index.indexOf('prooflab/app.js'))
  assert.ok(index.includes('src="prooflab/verdict-check.js?'))
  assert.ok(index.indexOf('prooflab/verdict-check.js')<index.indexOf('prooflab/ai-client.js'))
  assert.ok(index.includes('rel="canonical" href="'+page+'/"'))
})
for(const origin of [page,'https://nicholasshu.com','https://www.nicholasshu.com','https://nicholas-0131.github.io/ProofLab/']){
  test('published client uses a fixed API and no credentials at '+origin,async()=>{
    for(const language of ['zh','en','ja']){
      const b=boot(origin+'?lang='+language,{lang:language})
      const data={problem:'x=x',language}
      const signal=new AbortController().signal
      assert.equal(await b.client.status(),'online')
      assert.equal((await b.client.prove(data,signal)).message,'ok')
      assert.equal((await b.client.submit('assist',{...data,task:'why'},signal)).message,'ok')
      assert.deepEqual(b.calls.map(c=>c.path),['status','prove','assist'].map(p=>api+p))
      assert.deepEqual(b.timeouts,[12000])
      for(const {options} of b.calls){
        assert.equal(options.credentials,'omit')
        assert.equal(options.redirect,'error')
        assert.equal(options.cache,'no-store')
        assert.equal(new Headers(options.headers).has('Authorization'),false)
        if(options.method){
          assert.equal(options.method,'POST')
          assert.equal(options.headers['X-ProofLab-Client'],'1')
          assert.equal(options.headers['Content-Type'],'application/json')
          assert.equal(JSON.parse(options.body).language,language)
        }
      }
    }
  })
}
test('localhost and the optional all-in-one builds keep their local API',async()=>{
  for(const origin of ['http://127.0.0.1:4173','http://localhost:1234',page]){
    const b=boot(origin,{bundled:origin===page})
    assert.equal(await b.client.status(),'online')
    await b.client.prove({language:'ja'},new AbortController().signal)
    assert.deepEqual(b.calls.map(c=>c.path),['/api/prooflab/status','/api/prooflab/prove'])
    assert.deepEqual(b.timeouts,[5000])
  }
})
test('file preview only probes status, never submits drafts, opens the page with the language retained',async()=>{
  for(const lang of ['zh','en','ja'])for(const overrides of [{},{input:'x'},{given:'x'},{modal:true}]){
    const b=boot('file:///prooflab/index.html',{lang,...overrides})
    assert.equal(await b.client.status(),'static')
    assert.deepEqual(b.redirects,Object.keys(overrides).length?[]:[page+'/?lang='+lang])
    await assert.rejects(b.client.submit('prove',{},new AbortController().signal),/aiDenied/)
    assert.deepEqual(b.calls.map(c=>c.path),[api+'status'])
    assert.equal(b.calls[0].options.body,undefined)
  }
})
test('unexpected origins do not call the service',async()=>{
  for(const origin of ['http://prooflab.nicholasshu.com','https://prooflab.nicholasshu.com.example','https://api.prooflab.nicholasshu.com','https://nicholasshu.com:444']){
    const b=boot(origin)
    assert.equal(await b.client.status(),'static')
    await assert.rejects(b.client.prove({},new AbortController().signal),/aiDenied/)
    assert.equal(b.calls.length,0)
  }
})
test('bad or offline status falls back, disabled service stays disabled',async()=>{
  for(const status of [()=>{throw Error('offline')},()=>Response.error(),()=>new Response('<html>')]){
    assert.equal(await boot(page,{status}).client.status(),'static')
  }
  assert.equal(await boot(page,{status:()=>Response.json({enabled:false})}).client.status(),'missing')
})
test('quota denial is never retried',async()=>{
  const b=boot(page,{post:()=>Response.json({error:'aiQuota'},{status:429})})
  await assert.rejects(b.client.prove({},new AbortController().signal),/aiQuota/)
  assert.deepEqual(b.calls.map(c=>c.path),[api+'prove'])
})
test('translation makes a single assist call and never regenerates the proof',async()=>{
  const request={language:'zh',task:'translate',lines:['実数乗の定義','[[M0]] である。']}
  const translations=['实数幂的定义','有 [[M0]]。']
  const b=boot(page,{post:()=>Response.json({translations})})
  assert.equal(await b.client.status(),'online')
  const result=await b.client.submit('assist',request,new AbortController().signal)
  assert.deepEqual(Array.from(result.translations),translations)
  assert.deepEqual(b.calls.map(c=>c.path),[api+'status',api+'assist'])
  assert.deepEqual(JSON.parse(b.calls.at(-1).options.body),request)
  const limited=boot(page,{post:()=>Response.json({error:'aiDaily'},{status:429})})
  await assert.rejects(limited.client.submit('assist',request,new AbortController().signal),/aiDaily/)
  assert.deepEqual(limited.calls.map(c=>c.path),[api+'assist'])
})
test('an older text-only service must never receive an image',async()=>{
  const b=boot(page)
  assert.equal(await b.client.status(),'online')
  assert.equal(b.client.vision,false)
  await assert.rejects(b.client.prove({language:'zh',problem:'',image:'photo'},new AbortController().signal),/aiInput/)
  assert.equal(b.calls.length,1)
})
const inconsistent={verdict:'counterexample',message:'取零，但零不满足已知条件。',
  correction:{statement:'平方为正',change:'原命题成立，无需修改。',proof:'两个正数相乘仍是正数。'}}
const original={problem:'证明 $x^2>0$。',given:'$x>0$',language:'zh',brief:true,
  preferences:{ban:'求导',rigor:'严谨'},section:{id:'(2)',question:'证明 $x^2>0$。',previous:[{id:'(1)',answer:'$x>0$'}]}}
test('one fresh full review preserves the question, restrictions, language and selected part',async()=>{
  const answer={verdict:'explanation',message:'两个正数相乘仍是正数，故 $x^2>0$。'}
  const replies=[inconsistent,answer],events=[]
  const b=boot(page,{post:()=>Response.json(replies.shift())})
  const copy=structuredClone(original)
  const ok=await b.client.prove(original,new AbortController().signal,phase=>events.push(phase))
  assert.equal(ok.message,answer.message)
  assert.deepEqual(original,copy)
  assert.deepEqual(events,['reviewing'])
  assert.equal(b.calls.length,2)
  const [first,second]=b.calls.map(c=>JSON.parse(c.options.body))
  for(const key of ['problem','given','language','section'])assert.deepEqual(second[key],original[key])
  assert.equal(second.preferences.ban,original.preferences.ban)
  assert.ok(second.preferences.rigor.startsWith(original.preferences.rigor))
  assert.notEqual(first.preferences.rigor,second.preferences.rigor)
  assert.equal(second.brief,false)
  assert(!JSON.stringify(second).includes(inconsistent.message))
  const {payload}=await import('../provider.mjs')
  const request=payload(second,false)
  assert.equal(request.thinking.type,'enabled')
  assert.equal(JSON.parse(request.messages[1].content).preferences.rigor,second.preferences.rigor)
})
test('review conflicts and service errors are never retried or exposed as valid answers',async()=>{
  for(const code of ['aiConflict','aiQuota','aiNetwork','aiTimeout','aiLength']){
    let n=0
    const b=boot(page,{post:()=>{
      if(++n===1||code==='aiConflict')return Response.json(inconsistent)
      return Response.json({error:code},{status:code==='aiQuota'?429:502})
    }})
    await assert.rejects(b.client.prove(original,new AbortController().signal),e=>e.reviewFailed&&e.message===code)
    assert.equal(b.calls.length,2)
  }
})
test('cancel before review prevents the extra call',async()=>{
  const job=new AbortController()
  const b=boot(page,{post:()=>Response.json(inconsistent)})
  await assert.rejects(b.client.prove(original,job.signal,()=>job.abort()),/cancel/)
  assert.equal(b.calls.length,1)
})

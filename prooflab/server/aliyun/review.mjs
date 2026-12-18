// Short-lived teaching reviews share the quota prefix's lifecycle, never the
// account store. Only the authenticated account routes may expose list, get
// and annotate. The identity argument always comes from server-side auth.
import {createCipheriv,createDecipheriv,createHash,createHmac,randomBytes} from 'node:crypto'
import {isIP} from 'node:net'
import {setTimeout as pause} from 'node:timers/promises'
import {ossRequest} from './oss-quota.mjs'

const root='/prooflab-quota/review/'
const day=86400000,limit=100,noteLimit=300,preview=160
const maxDetail=768*1024,maxIndex=128*1024,maxNotes=2*1024*1024
const fail=(code='unavailable')=>{throw Error(code)}
const dates=at=>[0,1,2].map(i=>new Date(at+8*3600000-i*day).toISOString().slice(0,10))
const token=()=>randomBytes(16).toString('hex')
const validId=id=>typeof id==='string'&&/^\d{4}-\d\d-\d\d-[a-f0-9]{32}$/.test(id)
const errors={422:['aiInput'],429:['aiBusy'],502:['aiUpstream','aiFormat','aiLength','aiEmpty','aiNetwork'],
  503:['aiUpstream'],504:['aiTimeout']}
const statuses=['proof','explanation','counterexample','unresolved','transcription','assist',...Object.values(errors).flat()]

function subject(identity){
  if(typeof identity!=='string'||!/^(?:guest-)?[a-f0-9]{64}$/.test(identity))fail('invalid')
  const hash=createHash('sha256').update('prooflab/review/subject/'+identity).digest('hex')
  return (identity.startsWith('guest-')?'guest-':'member-')+hash
}
const shortCode=owner=>owner.slice(0,owner.indexOf('-')+17)
export const reviewSubject=identity=>shortCode(subject(identity))

// Only plain text fields are copied. Omit the entire field on evidence of a
// pasted credential, encoded image or other private identifier. In particular,
// never serialize options, messages, body or error objects into the review.
function clean(value='',max=16000){
  if(typeof value!=='string'||value.length>max)fail('invalid')
  const text=value.replace(/\r\n?/g,'\n').replace(/[\x00-\x08\x0b-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'').trim()
  if(/data\s*:\s*(?:image|application)|base64|\/9j\/|iVBORw0KG|R0lGOD|UklGR|<\s*(?:img|svg|script|iframe|object|embed)\b/i.test(text)||
    /__Host-|\b(?:sk-|PL-[a-f0-9]{24}|bearer\s|authorization\s*:|cookie\s*:|(?:api[_ -]?key|password|token)\s*[:=])|验证码|認証コード|verification code/i.test(text)||
    /[\w.+%-]@[\w-]|[a-f\d]{32}|[\w+/-]{48}|(?:\d{1,3}\.){3}\d{1,3}/i.test(text)||
    (text.match(/[a-f\d:]*:[a-f\d:]+/gi)||[]).some(s=>isIP(s)))return '[已隐藏]'
  return text
}
function content(options,result){
  const message=options?.messages?.[1],input=message?.content,photo=Array.isArray(input)
  if(message?.role!=='user'||photo&&input[0]?.type!=='text')fail('invalid')
  const json=photo?input[0].text:input
  if(typeof json!=='string'||json.length>60000)fail('invalid')
  let data
  try{data=JSON.parse(json)}catch{fail('invalid')}
  if(!data||typeof data.problem!=='string'||!data.problem&&!photo)fail('invalid')
  const {status:code,body}=result??{}
  if(!body||typeof body!=='object'||!Number.isInteger(code))fail('invalid')
  const problem=[photo&&code===200?clean(body.transcription):'',clean(data.problem),
    clean(data.given),clean(data.section?.question),clean(data.question,3000)].filter(Boolean).join('\n\n')
  if(code!==200){
    if(!Object.hasOwn(errors,code)||!errors[code].includes(body.error))fail('invalid')
    return {problem,status:body.error,answer:''}
  }
  const status=body.verdict??(photo?'transcription':'assist')
  let answer
  if(status==='proof'){
    if(!Array.isArray(body.steps)||!body.steps.length||body.steps.length>30)fail('invalid')
    let remaining=150000
    const field=value=>{
      const text=clean(value,remaining)
      remaining-=text.length
      return text
    }
    const steps=body.steps.map((step,i)=>{
      const text=[step?.title,step?.text,step?.latex,step?.detail].map(field).filter(Boolean)
      return text.length?(i+1)+'. '+text.join('\n'):''
    })
    answer=[field(body.title),...steps].filter(Boolean).join('\n\n')
  }else if(status==='transcription'&&photo){
    answer=clean(body.transcription)
  }else if(['explanation','counterexample','unresolved','assist'].includes(status)){
    const correction=status==='counterexample'?body.correction:null
    answer=[clean(body.message),clean(correction?.statement,4000),clean(correction?.change,4000),
      clean(correction?.proof)].filter(Boolean).join('\n\n')
  }
  if(!answer)fail('invalid')
  return {problem,status,answer}
}

// Immutable details are written once. The much smaller daily index and
// annotation log use compare-and-append. Notes belong to the day of editing
// so correcting an old review cannot extend its index or detail lifetime.
export function reviewStore(db,master,send=ossRequest,clock=Date.now){
  if(typeof master!=='string'||!/^[a-f0-9]{64}$/.test(master))fail()
  const key=createHmac('sha256',Buffer.from(master,'hex')).update('prooflab/review/v1').digest()
  function seal(path,offset,obj){
    const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv)
    cipher.setAAD(Buffer.from(path+'@'+offset))
    const bytes=Buffer.concat([iv,cipher.update(JSON.stringify(obj),'utf8'),cipher.final(),cipher.getAuthTag()])
    const length=Buffer.alloc(4)
    length.writeUInt32BE(bytes.length)
    return Buffer.concat([length,bytes])
  }
  function open(path,bytes,maxRows){
    const rows=[]
    try{
      for(let i=0;i<bytes.length;){
        const end=i+4+bytes.readUInt32BE(i)
        if(end<i+32||end>bytes.length||rows.length>=maxRows)fail()
        const cipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(i+4,i+16))
        cipher.setAAD(Buffer.from(path+'@'+i))
        cipher.setAuthTag(bytes.subarray(end-16,end))
        rows.push(JSON.parse(Buffer.concat([cipher.update(bytes.subarray(i+16,end-16)),cipher.final()]).toString('utf8')))
        i=end
      }
    }catch{fail()}
    return rows
  }
  async function request(path,signal,method='GET',body,query=''){
    try{return await send(db,root+path,method,query,body,signal)}catch{fail()}
  }
  // Enforce bounds even when a proxy omits the Content-Length header.
  async function bounded(response,maxBytes){
    const length=response.headers.get('content-length')
    if(Number(length)>maxBytes){
      await response.body?.cancel()
      fail()
    }
    let total=0
    const chunks=[]
    try{
      for await(const chunk of response.body){
        total+=chunk.length
        if(total>maxBytes)fail()
        chunks.push(chunk)
      }
    }catch{fail()}
    if(!total||length!==null&&length!==String(total))fail()
    return Buffer.concat(chunks,total)
  }
  async function read(path,signal,maxBytes,maxRows){
    const response=await request(path,signal)
    if(response.status===404&&/<Code>NoSuchKey<\/Code>/.test(await bounded(response,8192)))return {position:0,rows:[]}
    if(response.status!==200){
      await response.body?.cancel()
      fail()
    }
    const bytes=await bounded(response,maxBytes)
    return {position:bytes.length,rows:open(path,bytes,maxRows)}
  }
  // Only retry confirmed position conflicts, never an ambiguous commit.
  async function append(path,signal,row,maxBytes,maxRows){
    for(let attempt=0;attempt<10;attempt++){
      const {position,rows}=await read(path,signal,maxBytes,maxRows)
      const bytes=seal(path,position,row)
      if(rows.length>=maxRows||position+bytes.length>maxBytes)fail('quota')
      const r=await request(path,signal,'POST',bytes,'append&position='+position)
      if(r.status===409&&/<Code>(?:PositionNotEqualToLength|FileAlreadyExists)<\/Code>/.test(await bounded(r,8192))){
        await pause(10+Math.random()*80,undefined,{signal})
        continue
      }
      await r.body?.cancel()
      if(r.status!==200||r.headers.get('x-oss-next-append-position')!==String(position+bytes.length))fail()
      return
    }
    fail('conflict')
  }
  async function record(identity,options,result){
    const owner=subject(identity),at=clock(),date=dates(at)[0],id=date+'-'+token()
    const {problem,answer,status}=content(options,result)
    const path=date+'/'+id.slice(11),bytes=seal(path,0,{problem,answer})
    if(bytes.length>maxDetail)fail('tooLarge')
    const signal=AbortSignal.timeout(8000)
    const r=await request(path,signal,'PUT',bytes)
    await r.body?.cancel()
    if(r.status!==200)fail()
    const excerpt=Array.from(problem).slice(0,preview).join('')
    await append(date+'/index',signal,{id,at,owner,status,problem:excerpt},maxIndex,limit)
    return {id}
  }
  async function recent(signal,id){
    const days=dates(clock())
    if(id!==undefined){
      if(!validId(id))fail('invalid')
      if(!days.includes(id.slice(0,10)))fail('denied')
    }
    const changes=new Map(),items=[]
    // Apply notes from oldest to newest, including edits across midnight.
    const groups=await Promise.all(days.reverse().map(async date=>{
      if(id!==undefined&&date<id.slice(0,10))return
      const [index,notes]=await Promise.all([
        id!==undefined&&!id.startsWith(date)?null:read(date+'/index',signal,maxIndex,limit),
        read(date+'/notes',signal,maxNotes,noteLimit)])
      return {date,entries:index?.rows??[],notes:notes.rows}
    }))
    for(const group of groups){
      if(!group)continue
      for(const item of group.entries){
        if(!validId(item?.id)||!Number.isSafeInteger(item.at)||!item.id.startsWith(group.date)||
          dates(item.at)[0]!==group.date||!statuses.includes(item.status)||typeof item.owner!=='string'||
          !/^(?:member|guest)-[a-f0-9]{64}$/.test(item.owner)||typeof item.problem!=='string')fail()
        if(id===undefined||item.id===id)items.push(item)
      }
      for(const change of group.notes){
        if(!validId(change?.id)||typeof change.note!=='string'||change.note.length>2000||
          typeof change.corrected!=='boolean')fail()
        changes.set(change.id,change)
      }
    }
    return items.sort((a,b)=>b.at-a.at).map(row=>({note:'',corrected:false,...row,...changes.get(row.id)}))
  }
  function summary({id,at,owner,problem,status,corrected}){
    return {id,at,member:shortCode(owner),problem,status,corrected}
  }
  async function detail(id,signal){
    if(!validId(id))fail('invalid')
    const [item]=await recent(signal,id)
    if(!item)fail('denied')
    const {rows:[entry]}=await read(id.slice(0,10)+'/'+id.slice(11),signal,maxDetail,1)
    if(typeof entry?.problem!=='string'||typeof entry.answer!=='string'||!entry.problem.startsWith(item.problem))fail()
    return {...summary(item),problem:entry.problem,answer:entry.answer,note:item.note}
  }
  async function annotate(id,note,corrected){
    if(typeof note!=='string'||typeof corrected!=='boolean')fail('invalid')
    note=clean(note,2000)
    if(note==='[已隐藏]'||corrected&&!note)fail('invalid')
    const signal=AbortSignal.timeout(8500),review=await detail(id,signal)
    if(review.note!==note||review.corrected!==corrected){
      const days=dates(clock())
      if(!days.includes(id.slice(0,10)))fail('denied')
      await append(days[0]+'/notes',signal,{id,note,corrected},maxNotes,noteLimit)
    }
    return {review:{...review,note,corrected}}
  }
  async function corrections(identity){
    const owner=subject(identity),all=await recent(AbortSignal.timeout(8500))
    return {corrections:all.filter(v=>v.owner===owner&&v.corrected&&v.note).map(({at,problem,note})=>({at,problem,note}))}
  }
  return {record,annotate,corrections,
    get:async id=>({review:await detail(id,AbortSignal.timeout(8500))}),
    list:async()=>({reviews:(await recent(AbortSignal.timeout(8500))).map(summary)})}
}

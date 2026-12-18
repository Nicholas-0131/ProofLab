import {createHash,createHmac,randomBytes,randomInt,timingSafeEqual} from 'node:crypto'
import {accountStore} from './account-store.mjs'
import {reviewStore,reviewSubject} from './review.mjs'
import {quotaUsage,personalUsage} from './oss-quota.mjs'
import {deliver} from './mail.mjs'

const fail=code=>{throw Error(code)}
const ok={ok:true}, min=60000,day=86400000
const currentDay=t=>Math.floor((t+8*3600000)/day)
const sid='__Host-prooflab',ticket='__Host-plverify'
const cookie=(name,value,seconds)=>name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+seconds
const read=(raw,name)=>raw.split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1)||''
const uid=()=>randomBytes(16).toString('hex')
const token=()=>randomBytes(32).toString('hex')
const sha=s=>createHash('sha256').update(s).digest('hex')
const cleanEmail=e=>{
  if(typeof e!=='string'||e.length>254)fail('invalid')
  e=e.trim().toLowerCase()
  if(!/^[a-z0-9_+%-][a-z0-9._+%-]{0,63}@[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63})*\.[a-z]{2,63}$/.test(e)||e.includes('..'))fail('invalid')
  return e
}
function inviteOf(db,id,now){
  return db.invites?.find(v=>v.id===id&&!v.used&&!v.revoked&&v.expires>now)
}
function tidy(db,now){
  db.invites=(db.invites||[]).filter(v=>v.expires>now-30*day)
  db.codes=(db.codes||[]).filter(v=>v.expires>now)
  db.sessions=(db.sessions||[]).filter(v=>v.expires>now)
  db.sent=(db.sent||[]).filter(v=>v.at>now-day)
  db.users??=[]
  db.files??=[]
}
const validProof=data=>data&&['tree','guide'].includes(data.mode)&&Array.isArray(data.nodes)&&
  data.nodes.length>0&&data.nodes.length<=300&&data.nodes.every(n=>n&&typeof n.id==='string'&&Array.isArray(n.from))&&
  !/data:image\/|"(?:image|photo|notes|__proto__|constructor|prototype)"\s*:/i.test(JSON.stringify(data))

export function createAccounts({db,config,store,mail=deliver,clock=Date.now,usage=quotaUsage}){
  if(!config||![config.key,config.admin].every(s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s))||
    !/^[a-z0-9.-]+@mail\.prooflab\.nicholasshu\.com$/.test(config.sender))fail('unavailable')
  store??=accountStore(db,config.key)
  const tag=(...parts)=>createHmac('sha256',Buffer.from(config.key,'hex')).update(JSON.stringify(parts)).digest('hex')
  const reviews=reviewStore(db,config.key,undefined,clock)
  const visitorCookie='__Host-plvisitor'
  // A browser receives a random receipt only after submitting online. Never
  // derive access to answers from an IP shared by an entire school.
  function subject(identity,raw,temporary,setCookie){
    if(identity)return identity
    if(temporary!==undefined){
      if(typeof temporary!=='string'||!/^[a-f0-9]{64}$/.test(temporary))fail('invalid')
      return 'guest-'+tag('temporary',temporary)
    }
    let receipt=read(raw,visitorCookie)
    if(!/^[a-f0-9]{64}$/.test(receipt)){
      if(!setCookie)return null
      receipt=token()
    }
    if(setCookie)setCookie(cookie(visitorCookie,receipt,3*86400))
    return 'guest-'+tag('visitor',receipt)
  }
  const isAdmin=email=>sha(email)===config.admin
  function auth(state,raw,now){
    const id=read(raw,sid)
    if(!/^[a-f0-9]{64}$/.test(id))return null
    const handle=tag('session',id)
    const entry=state.sessions?.find(s=>s.handle===handle&&s.expires>now)
    return entry?{email:entry.email,admin:isAdmin(entry.email)}:null
  }
  async function access(raw=''){
    const state=await store.read()
    const user=auth(state,raw,clock())
    return {paused:!!state.paused,identity:user?tag('member',user.email):null}
  }
  async function route(action,body,raw,ip,setCookie){
    if(!body||typeof body!=='object'||Array.isArray(body))fail('invalid')
    const now=clock(),src=tag('ip',currentDay(now),ip)
    const write=fn=>store.write(state=>{tidy(state,now);return fn(state)})
    if(action==='me'||action==='corrections'){
      const user=auth(await store.read(),raw,now)
      const info={enabled:true,user}
      if(action==='me'&&!body.details)return info
      const member=user&&tag('member',user.email)
      const who=subject(member,raw,body.temporary)
      if(action==='corrections'){
        if((user?.email||null)!==body.actor)fail('login')
        return who?reviews.corrections(who):{corrections:[]}
      }
      // A usage outage should not lock the owner out of administration.
      const limits=await personalUsage(db,member?'member-'+member:ip,now).catch(()=>null)
      return {...info,limits,subject:who&&reviewSubject(who),classroom:true}
    }
    if(action==='logout'){
      const handle=tag('session',read(raw,sid))
      if(read(raw,sid))await write(state=>{
        const before=state.sessions.length
        state.sessions=state.sessions.filter(s=>s.handle!==handle)
        return {unchanged:before===state.sessions.length}
      })
      setCookie(cookie(sid,'',0))
      return ok
    }
    if(action==='send'){
      const email=cleanEmail(body.email)
      const invite=String(body.invite||'').trim().toLowerCase()
      const key=tag('user',email)
      const language=['en','ja'].includes(body.language)?body.language:'zh'
      const prior=read(raw,ticket)
      const challenge=/^[a-f0-9]{64}$/.test(prior)?prior:token(),code=String(randomInt(1000000)).padStart(6,'0')
      const binding=tag('challenge',challenge),hash=tag('code',email,challenge,code)
      const result=await write(state=>{
        const invited=inviteOf(state,tag('invite',invite),now)
        const member=isAdmin(email)||state.users.includes(key)
        const via=member?'':invited?.id
        if(!member&&!via)return {unchanged:true}
        const count=test=>state.sent.filter(test).length
        if(count(v=>v.at>now-min&&v.key===key)||count(v=>v.at>now-60*min&&v.key===key)>=6||
           count(v=>v.at>now-10*min&&v.src===src)>=35||count(v=>currentDay(v.at)===currentDay(now))>=100||
           (via&&count(v=>v.via===via)>=6))return {unchanged:true}
        state.sent.push({at:now,src,key,via})
        state.codes=state.codes.filter(c=>c.key!==key)
        state.codes.push({key,binding,via,expires:now+5*min,tries:0,hash})
        return {deliver:true}
      })
      if(result.deliver){
        try{await mail(db,config.sender,email,code,language)}
        catch{
          await write(s=>{s.codes=s.codes.filter(c=>c.hash!==hash);return ok}).catch(()=>{})
          fail('mail')
        }
      }
      // Identical response for unknown addresses, including a random binding.
      setCookie(cookie(ticket,challenge,300))
      return ok
    }
    if(action==='verify'){
      const email=cleanEmail(body.email),key=tag('user',email)
      const challenge=read(raw,ticket)
      if(!/^\d{6}$/.test(body.code)||typeof body.code!=='string'||!/^[a-f0-9]{64}$/.test(challenge))fail('expired')
      const binding=tag('challenge',challenge),secret=token(),admin=isAdmin(email)
      const ttl=admin?3600:8*3600
      const got=await write(state=>{
        const c=state.codes.find(c=>c.key===key&&c.binding===binding)
        if(!c||c.expires<=clock()||c.tries>=5)return {unchanged:true}
        if(!timingSafeEqual(Buffer.from(c.hash),Buffer.from(tag('code',email,challenge,body.code)))){
          c.tries++
          return {invalid:true}
        }
        if(!admin&&!state.users.includes(key)){
          const v=inviteOf(state,c.via,clock())
          if(!v)return {unchanged:true}
          v.used=true
          state.users.push(key)
        }
        state.codes=state.codes.filter(v=>v.key!==key)
        const old=tag('session',read(raw,sid))
        state.sessions=state.sessions.filter(v=>v.handle!==old)
        state.sessions.push({handle:tag('session',secret),email,expires:now+ttl*1000})
        return {valid:true}
      })
      if(!got.valid)fail('expired')
      setCookie(cookie(sid,secret,ttl))
      return {user:{email,admin}}
    }
    const state=await store.read()
    const user=auth(state,raw,now)
    if(!user)fail('login')
    const owner=tag('user',user.email)
    if(body.actor!==user.email)fail('login')
    const update=fn=>write(s=>{
      if(auth(s,raw,clock())?.email!==user.email)fail('login')
      return fn(s)
    })
    if(['reviews','review','annotate'].includes(action)){
      if(!user.admin)fail('denied')
      if(action==='reviews')return reviews.list()
      if(action==='review')return reviews.get(body.id)
      if(typeof body.note!=='string'||body.note.length>2000||typeof body.corrected!=='boolean'||
         (body.corrected&&!body.note.trim()))fail('invalid')
      return reviews.annotate(body.id,body.note.trim(),body.corrected)
    }
    if(['admin','pause','create','revoke'].includes(action)){
      if(!user.admin)fail('denied')
      if(action==='admin')return {...await usage(db,now),paused:!!state.paused,invites:(state.invites||[]).slice().reverse()}
      return update(s=>{
        if(action==='pause'){
          if(typeof body.paused!=='boolean')fail('invalid')
          s.paused=body.paused
          return ok
        }
        if(action==='revoke'){
          const v=inviteOf(s,body.id,now)
          if(!v)fail('conflict')
          v.revoked=true
          return ok
        }
        const label=body.label??''
        if(typeof label!=='string'||label.length>40)fail('invalid')
        if(s.invites.length>=500)fail('quota')
        const invite='PL-'+randomBytes(12).toString('hex'),expires=now+7*day
        s.invites.push({id:tag('invite',invite.toLowerCase()),expires,label:label.trim(),used:false,revoked:false})
        return {invite,expires}
      })
    }
    const files=(state.files||[]).filter(v=>v.owner===owner)
    if(action==='list')return {projects:files.map(({id,title,updated,favorite})=>({id,title,updated,...(favorite?{favorite:true}:{})})).reverse()}
    if(action==='put'){
      const {title,data}=body
      if(typeof title!=='string'||!title.trim()||title.length>240||!validProof(data))fail('invalid')
      if(Buffer.byteLength(JSON.stringify(data))>512*1024)fail('tooLarge')
      const hash=tag('project',owner,title,data)
      const existing=files.find(f=>f.hash===hash)
      if(existing)return {id:existing.id}
      if(files.length>=100)fail('quota')
      const id=uid()
      await store.put(id,{owner,data})
      const answer=await update(s=>{
        const prior=s.files.find(f=>f.owner===owner&&f.hash===hash)
        if(prior)return {id:prior.id,unchanged:true}
        if(s.files.filter(f=>f.owner===owner).length>=100)return {unchanged:true}
        s.files.push({owner,id,hash,title,updated:now})
        return {id}
      })
      if(answer.id!==id)await store.remove(id)
      if(!answer.id)fail('quota')
      return {id:answer.id}
    }
    const record=files.find(f=>f.id===body.id)
    if(!record)fail('denied')
    if(action==='favorite'){
      if(typeof body.favorite!=='boolean')fail('invalid')
      return update(s=>{
        const item=s.files.find(f=>f.id===record.id&&f.owner===owner&&!f.deleting)
        if(!item)fail('conflict')
        item.favorite=body.favorite
        return ok
      })
    }
    if(action==='get'){
      if(record.deleting)fail('conflict')
      const obj=await store.get(record.id)
      if(!obj||obj.owner!==owner)fail('unavailable')
      return {title:record.title,data:obj.data}
    }
    if(action==='remove'){
      // Commit deletion authorization before touching the encrypted payload.
      await update(s=>{
        const found=s.files.find(f=>f.owner===owner&&f.id===record.id)
        if(!found)fail('conflict')
        found.deleting=true
        return ok
      })
      await store.remove(record.id)
      await write(s=>{s.files=s.files.filter(f=>f.id!==record.id||f.owner!==owner);return ok})
      return ok
    }
    fail('invalid')
  }
  return {route,access,subject,reviews}
}

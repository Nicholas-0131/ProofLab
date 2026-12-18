// Standalone, offline browser test. The API, clipboard and local library are test doubles.
const assert=require('node:assert/strict')
const {resolve}=require('node:path')
const {chromium}=require('playwright')

async function check(browser) {
  const page=await browser.newPage({viewport:{width:390,height:770}})
  const errors=[],calls=[],now=Date.now()
  let user=null,paused=false,unavailable=true,nextFail='',counter=0
  const projects=[],invites=[
    {id:'1',label:'Used',used:true,expires:now+900000},
    {id:'2',label:'Expired',expires:now-8000}
  ]
  const invitation='PL-'+('12ab34'.repeat(4))
  function api(action,body) {
    if(nextFail===action){nextFail='';return {error:'unavailable'}}
    if(action==='me')return {enabled:!unavailable,user}
    if(action==='send')return {ok:true}
    if(action==='verify') {
      if(body.code!=='012345')return {error:'invalid'}
      user={email:body.email,admin:false}
      return {user}
    }
    if(!user)return {error:'login'}
    if(action==='logout'){user=null;return {ok:true}}
    if(body.actor!==user.email)return {error:'login'}
    if(action==='list')return {projects}
    if(action==='put'){
      const id='copy'+(++counter)
      projects.push({...body,id,updated:now})
      return {id}
    }
    if(action==='get')return projects.find(p=>p.id===body.id)
    if(action==='remove'){projects.splice(projects.findIndex(p=>p.id===body.id),1);return {ok:true}}
    if(!user.admin)return {error:'denied'}
    if(action==='admin')return {invites,paused,used:12,limit:100}
    if(action==='pause'){paused=body.paused;return {ok:true}}
    if(action==='create'){
      const expires=now+7*86400000
      invites.unshift({id:'3',label:body.label,expires,used:false,revoked:false})
      return {invite:invitation,expires}
    }
    if(action==='revoke'){invites.find(i=>i.id===body.id).revoked=true;return {ok:true}}
    throw Error('Unexpected action '+action)
  }
  page.setDefaultTimeout(3000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
    const req=route.request()
    if(req.url()==='https://prooflab.test/')return route.fulfill({contentType:'text/html',body:
      '<!doctype html><html data-lang="zh" data-theme="light"><body><main class="pl"></main></body></html>'})
    const action=req.url().split('/').pop()
    if(!req.url().startsWith('https://prooflab.test/api/prooflab/account/')||req.method()!=='POST'||
        req.headers()['x-prooflab-client']!=='1'){
      errors.push(req.url())
      return route.abort()
    }
    const body=req.postDataJSON()
    calls.push([action,body])
    const json=api(action,body)
    return route.fulfill({json,status:json.error?400:200})
  })
  await page.goto('https://prooflab.test/')
  for(const file of ['../style.css','prooflab.css','account.css'])await page.addStyleTag({path:resolve(__dirname,file)})
  for(const file of ['art.js','account.js'])await page.addScriptTag({path:resolve(__dirname,file)})
  await page.evaluate(()=>{
    window.shared=false
    window.cleared=0
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.copied=text}})
    ProofAccount.init({
      lang:'zh',api:'/api/prooflab/',projects:()=>[
        {title:'<img src=bad>',updated:Date.now(),id:'1',data:{example:1}},
        {title:'Keep local',updated:Date.now(),id:'2',data:{example:2}}
      ],
      shared:()=>window.shared,setShared:async b=>{window.shared=b;return true},
      open:data=>{window.opened=data},clearPrivate:()=>{++window.cleared}
    })
    document.querySelector('main').append(ProofAccount.button())
  })
  const dialog=page.locator('#pl-account')
  const field=name=>dialog.locator('[name='+name+']')
  const idle=()=>dialog.locator('xpath=self::*[not(@aria-busy)]').waitFor()
  const open=async()=>{await page.locator('.pl-account').click();await idle()}
  const click=async key=>{
    await dialog.locator('[data-account='+key+']').click()
    if(['close','guest','open'].includes(key))await dialog.waitFor({state:'detached'})
    else await idle()
  }
  const submit=async()=>{await dialog.locator('[type=submit]').click();await idle()}
  const fit=async()=>assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  assert.deepEqual(calls,[])
  await open()
  await field('shared').check()
  await idle()
  assert(await page.evaluate(()=>window.shared))
  await click('guest')
  unavailable=false
  await open()
  await field('email').fill('student@example.test')
  await field('invite').fill(invitation)
  await submit()
  assert.deepEqual(calls.at(-1),['send',{email:'student@example.test',invite:invitation,language:'zh'}])
  await field('code').fill('000000')
  await submit()
  assert.match(await dialog.innerText(),/验证码有误/)
  await field('code').fill('012345')
  await submit()
  assert.equal(await dialog.locator('[data-account=admin]').count(),0)
  await click('local')
  assert.equal(await dialog.locator('img').count(),0)
  assert.equal(await dialog.locator('[name=project]:checked').count(),0)
  assert(await dialog.locator('[type=submit]').isDisabled())
  await field('project').first().check()
  await submit()
  assert.equal(projects.length,1)
  assert.deepEqual(projects[0].data,{example:1})
  await fit()
  await click('open')
  assert.deepEqual(await page.evaluate(()=>window.opened),{example:1})
  await open()
  await click('remove')
  await click('cancel')
  assert.equal(projects.length,1)
  await click('remove')
  await click('remove')
  assert.equal(projects.length,0)
  await click('logout')
  assert.equal(await page.evaluate(()=>window.cleared),1)
  await field('email').fill('student@example.test')
  await submit()
  assert(!('invite' in calls.at(-1)[1]))
  await click('guest')
  user={email:'teacher@example.test',admin:true}
  await page.evaluate(()=>ProofAccount.save({example:3},'Third'))
  await idle()
  assert.equal(projects.length,0)
  await click('upload')
  assert.deepEqual(projects[0].data,{example:3})
  await click('admin')
  await click('pause')
  assert.equal(paused,true)
  await click('resume')
  assert.equal(paused,false)
  await field('label').fill('<Class 3>')
  nextFail='admin'
  await submit()
  assert.equal(await field('newCode').inputValue(),invitation)
  await click('copy')
  assert.equal(await page.evaluate(()=>window.copied),invitation)
  await click('refresh')
  assert.equal(await field('newCode').count(),0)
  for(const state of ['used','unused','expiredInvite'])assert.equal(await dialog.locator('.pa-'+state).count(),1)
  await click('revoke')
  await click('revoke')
  assert(invites[0].revoked)
  await click('close')
  for(const lang of ['zh','en','ja']){
    await page.evaluate(lang=>{
      document.documentElement.dataset.lang=lang
      document.documentElement.dataset.theme='dark'
      document.dispatchEvent(new CustomEvent('site:language',{detail:lang}))
    },lang)
    for(const width of [320,940]){
      await page.setViewportSize({width,height:660})
      await open()
      await fit()
      await click('admin')
      await fit()
      await click('close')
    }
  }
  // Switching sessions in a different tab must never move selected data to it.
  await open()
  await click('local')
  await field('project').first().check()
  const previous=user
  user={email:'other@example.test',admin:false}
  await submit()
  assert.equal(calls.at(-1)[1].actor,previous.email)
  assert.equal(projects.length,1)
  assert(await field('email').isVisible())
  assert.equal(await dialog.locator('[data-account=admin]').count(),0)
  assert.deepEqual(errors,[])
  await page.close()
}
;(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined})
  try {await check(browser);console.log('ProofLab account browser checks passed')}
  finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})

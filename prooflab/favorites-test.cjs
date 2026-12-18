// Offline browser checks. All requests are fulfilled from this checkout or mocked.
const assert=require('node:assert/strict')
const {readFile}=require('node:fs/promises')
const {resolve}=require('node:path')
const {chromium}=require('playwright')
const site='http://127.0.0.1:41553'
const action=(page,key,id)=>page.locator('[data-act="'+key+'"]'+(id?'[data-id="'+id+'"]':'')).first()
const click=(page,key,id)=>action(page,key,id).click()
const flush=page=>page.evaluate(()=>favoriteTest.flush())
const records=page=>page.evaluate(()=>ProofCore.storage()('getAll'))
const starred=(page,id)=>action(page,'favorite',id).getAttribute('aria-pressed')
async function toggle(page,id){
  await click(page,'favorite',id)
  await flush(page)
}
async function check(browser){
  const context=await browser.newContext({serviceWorkers:'block'})
  context.setDefaultTimeout(5000)
  const errors=[],accountCalls=[]
  context.on('page',page=>page.on('pageerror',e=>errors.push(e.message)))
  await context.route('**/*',async route=>{
    const req=route.request(), {origin,pathname}=new URL(req.url())
    if(origin!==site){errors.push(req.url());return route.abort()}
    if(pathname==='/api/prooflab/status')return route.fulfill({json:{enabled:false,accounts:true}})
    if(req.method()==='POST'&&pathname.startsWith('/api/prooflab/account/')){
      const key=pathname.split('/').pop()
      accountCalls.push([key,req.postDataJSON()])
      if(key==='me')return route.fulfill({json:{enabled:true,user:{email:'reader@example.test',admin:false}}})
      if(key==='list')return route.fulfill({json:{projects:[]}})
      if(key==='put')return route.fulfill({json:{id:'copy'}})
    }
    if(req.method()!=='GET'||pathname.startsWith('/api/')){errors.push(req.url());return route.abort()}
    const file=resolve(__dirname,'..','.'+(pathname==='/'?'/index.html':pathname))
    if(pathname==='/prooflab/app.js'){
      const src=await readFile(file,'utf8')
      const hook='window.favoriteTest={setShared,flush:()=>writes};'
      return route.fulfill({contentType:'application/javascript',body:src.replace('const match=location.hash',hook+'const match=location.hash')})
    }
    return route.fulfill({path:file})
  })
  await context.addInitScript(()=>{
    const open=IDBFactory.prototype.open,put=IDBObjectStore.prototype.put
    window.opens=0
    IDBFactory.prototype.open=function(...args){window.opens++;return open.apply(this,args)}
    IDBObjectStore.prototype.put=function(...args){
      const req=put.apply(this,args)
      if(window.fail)req.addEventListener('success',()=>this.transaction.abort())
      return req
    }
  })
  const a=await context.newPage(), b=await context.newPage()
  await a.goto(site+'/?lang=en')
  await a.waitForSelector('#pl-input')
  await a.evaluate(async()=>{
    const store=ProofCore.storage()
    for(const [id,title,subject,updated] of [['a','First <img src=x>','Logic',101],['b','Second','Analysis',102]]){
      await store('put',{id,title,subject,created:100,updated,problem:'Statement '+id,mode:'tree',prefs:{},
        tree:{nodes:[
          {id:'h',type:'hypothesis',from:[],title:'Premise',text:'A'},
          {id:'g',type:'conclusion',from:['h'],title:'Goal',text:'B'}
        ]}})
    }
  })
  await a.reload()
  await b.goto(site+'/?lang=en#library')
  await action(b,'open','a').waitFor()
  const before=await records(a)
  await a.locator('#pl-input').fill('Unfinished problem')
  await a.locator('.pl-given summary').click()
  await a.locator('#pl-given').fill('Premise for later')
  await toggle(a,'a')
  assert.deepEqual(await records(a),[{...before[0],favorite:true},before[1]])
  assert.equal(await starred(a,'a'),'true')
  assert.equal(await a.locator('#pl-input').inputValue(),'Unfinished problem')
  assert.equal(await a.locator('#pl-given').inputValue(),'Premise for later')
  assert.equal(await a.locator('.pl-project img').count(),0)
  assert.equal(await action(a,'open').getAttribute('data-id'),'b')
  assert.deepEqual(accountCalls,[])

  // An edit from a tab loaded before the star must preserve it without a conflict copy.
  await click(b,'rename','a')
  await b.locator('input[name=name]').fill('First revised')
  await b.locator('#pl-form button[type=submit]').click()
  await flush(b)
  const revised=await records(b)
  assert.equal(revised.length,2)
  assert.equal(revised[0].title,'First revised')
  assert.equal(revised[0].favorite,true)
  assert.equal(await starred(b,'a'),'true')
  await toggle(a,'a')
  assert.match(await a.locator('#pl-toast').innerText(),/Another tab/)
  assert.deepEqual(await records(b),revised)
  await b.evaluate(()=>{window.fail=true})
  await toggle(b,'a')
  assert.match(await b.locator('#pl-toast').innerText(),/Storage unavailable/)
  assert.equal(await starred(b,'a'),'true')
  assert.deepEqual(await records(b),revised)
  await b.evaluate(()=>{window.fail=false})
  await b.reload()
  await click(b,'libraryFilter','favorites')
  assert.equal(await b.locator('.pl-project').count(),1)
  await b.locator('#pl-filter').selectOption('Analysis')
  assert.match(await b.locator('#pl-results').innerText(),/No matching proofs/)
  await b.locator('#pl-filter').selectOption('Logic')
  await b.locator('#pl-find').fill('revised')
  await action(b,'favorite','a').press('Space')
  await flush(b)
  assert.equal(await b.locator('#pl-find').inputValue(),'revised')
  assert.equal(await b.locator('#pl-filter').inputValue(),'Logic')
  assert.match(await b.locator('#pl-results').innerText(),/No favorites yet/)
  assert.equal(await b.locator(':focus').getAttribute('data-id'),'favorites')
  await click(b,'libraryFilter','all')
  await b.locator('#pl-filter').selectOption('')
  await b.locator('#pl-find').fill('')
  for(const [lang,label] of [['zh','已收藏'],['ja','お気に入り'],['en','Favorites']]){
    await b.locator('.lang-select').selectOption(lang)
    assert((await action(b,'libraryFilter','favorites').innerText()).includes(label))
    for(const width of [320,375,900,1440]){
      await b.setViewportSize({width,height:760})
      assert(await b.evaluate(()=>document.body.scrollWidth<=innerWidth+1),lang+' library overflow at '+width)
    }
  }
  await b.setViewportSize({width:320,height:760})
  await b.locator('.pl-account').click()
  await b.locator('#pl-account:not([aria-busy]) .pa-user').waitFor()
  await b.locator('[data-account=close]').click()
  await b.locator('.pl-account.pa-signed').waitFor()
  await click(b,'open','a')
  await b.waitForSelector('.pfc-node')
  await toggle(b,'a')
  assert.equal(await starred(b,'a'),'true')
  assert(await b.locator('#pl-tools').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'mobile toolbar overflow')
  assert.deepEqual(accountCalls.map(([key])=>key),['me','list'])
  await click(b,'export')
  await click(b,'saveCloud')
  await b.locator('[data-account=upload]').click()
  await b.locator('#pl-account:not([aria-busy]) .pa-user').waitFor()
  const upload=accountCalls.find(([key])=>key==='put')[1]
  assert.equal(upload.title,'First revised')
  assert(!JSON.stringify(upload).includes('favorite'))
  await b.locator('[data-account=close]').click()
  await click(b,'library')
  await click(b,'libraryFilter','favorites')
  await click(b,'duplicateProject','a')
  await flush(b)
  assert.equal(await b.locator('.pl-project').count(),3)
  assert.equal((await records(b)).filter(p=>p.favorite).length,1)

  // A successful star cannot commit another edit whose transaction aborted.
  await b.evaluate(()=>{window.fail=true})
  await click(b,'rename','b')
  await b.locator('input[name=name]').fill('Pending edit')
  await b.locator('#pl-form button[type=submit]').click()
  await flush(b)
  await b.evaluate(()=>{window.fail=false})
  await toggle(b,'b')
  assert.equal((await records(b)).find(p=>p.id==='b').title,'Second')
  assert.match(await action(b,'open','b').innerText(),/Pending edit/)
  await click(b,'open','b')
  await b.keyboard.press('Control+s')
  await flush(b)
  const retried=(await records(b)).find(p=>p.id==='b')
  assert.equal(retried.title,'Pending edit')
  assert.equal(retried.favorite,true)
  const saved=await records(b)
  await Promise.all([b.waitForNavigation(),b.evaluate(()=>favoriteTest.setShared(true))])
  await click(b,'quickSample')
  await b.waitForSelector('.pfc-node')
  await toggle(b)
  await click(b,'library')
  await click(b,'libraryFilter','favorites')
  assert.equal(await b.locator('.pl-project').count(),1)
  assert.equal(await b.evaluate(()=>window.opens),0)
  await b.reload()
  await click(b,'libraryFilter','favorites')
  assert.equal(await b.locator('.pl-project').count(),0)
  assert.equal(await b.evaluate(()=>window.opens),0)
  assert.deepEqual(await records(a),saved)
  assert.deepEqual(errors,[])
  await context.close()
}
;(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined})
  try {await check(browser);console.log('ProofLab offline favorites checks passed')}
  finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

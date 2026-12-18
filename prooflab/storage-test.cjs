// Offline Playwright test. Everything, including the application origin, is
// fulfilled from the local checkout in an isolated browser context.
const assert=require('node:assert/strict')
const {readFile}=require('node:fs/promises')
const {resolve}=require('node:path')
const {chromium}=require('playwright')
const site='https://storage.test/'
const click=(p,name)=>p.locator('[data-act="'+name+'"]:visible').first().click()
const submit=p=>p.locator('#pl-form button[type=submit]').click()
const flush=p=>p.evaluate(()=>window.storageTest.flush())
const all=p=>p.evaluate(()=>window.ProofCore.storage()('getAll'))
async function rename(p,title){
  await click(p,'rename')
  await p.locator('input[name=name]').fill(title)
  await submit(p)
  await flush(p)
}
async function shortcut(p,key='Control+s'){
  await p.evaluate(()=>{
    document.activeElement.blur()
    const el=document.getElementById('pl-toast')
    el.textContent=''
    window.committed=false
    window.earlySuccess=false
    const observer=new MutationObserver(()=>{
      if(el.textContent==='Saved'&&!window.committed)window.earlySuccess=true
      observer.disconnect()
    })
    observer.observe(el,{childList:true})
  })
  await p.keyboard.press(key)
  await flush(p)
  assert.equal(await p.evaluate(()=>window.earlySuccess),false)
  return p.locator('#pl-toast').innerText()
}
async function check(browser){
  const context=await browser.newContext({serviceWorkers:'block'})
  context.setDefaultTimeout(5000)
  const errors=[]
  context.on('page',page=>page.on('pageerror',e=>errors.push(e.message)))
  await context.route('**/*',async route=>{
    const url=new URL(route.request().url())
    const path=url.pathname==='/'?'/index.html':url.pathname
    if(url.origin!==new URL(site).origin||route.request().method()!=='GET'||path.startsWith('/api/'))
      return route.abort()
    const file=resolve(__dirname,'..','.'+path)
    if(path==='/prooflab/app.js'){
      const src=await readFile(file,'utf8')
      const hook='window.storageTest={shared,setShared,clearPrivate,flush:()=>writes};'
      return route.fulfill({contentType:'application/javascript',body:src.replace('const match=location.hash',hook+'const match=location.hash')})
    }
    return route.fulfill({path:file})
  })
  await context.addInitScript(()=>{
    const open=IDBFactory.prototype.open
    const transaction=IDBDatabase.prototype.transaction
    window.opens=0
    IDBFactory.prototype.open=function(...args){window.opens++;return open.apply(this,args)}
    IDBDatabase.prototype.transaction=function(...args){
      const tx=transaction.apply(this,args)
      if(tx.mode==='readwrite')tx.addEventListener('complete',()=>{window.committed=true})
      return tx
    }
    for(const method of ['put','delete']){
      const original=IDBObjectStore.prototype[method]
      IDBObjectStore.prototype[method]=function(...args){
        const req=original.apply(this,args)
        if(window.fail===method){
          // A successful request is insufficient. Abort before tx.oncomplete.
          req.addEventListener('success',()=>this.transaction.abort())
        }
        return req
      }
    }
  })
  const a=await context.newPage(),b=await context.newPage()
  await a.goto(site+'?lang=en')
  await a.waitForSelector('#pl-input')
  await a.evaluate(()=>ProofCore.storage()('put',{
    id:'legacy',title:'Legacy',created:100,updated:101,problem:'Legacy',mode:'tree',prefs:{},
    tree:{nodes:[
      {id:'a',type:'hypothesis',from:[],title:'Premise',text:'A'},
      {id:'b',type:'conclusion',from:['a'],title:'Result',text:'B'}
    ]}
  }))
  await a.reload()
  await b.goto(site+'?lang=en')
  await b.waitForSelector('[data-act=open]')
  await click(a,'open')
  await rename(a,'Other tab')
  const before=await all(a)
  assert.equal(before.length,1)
  assert.equal(before[0].title,'Other tab')
  assert(before[0].localRevision)
  await click(b,'open')
  await b.locator('[data-name=plus]').click()
  await b.locator('.pfc-node').first().click()
  await flush(b)
  assert.match(await shortcut(b),/Another tab/)
  assert.deepEqual(await all(a),before)
  await click(b,'library')
  await click(b,'removeProject')
  await submit(b)
  await b.locator('#pl-error').filter({hasText:'Another tab'}).waitFor()
  assert.deepEqual(await all(a),before)
  await click(b,'close')
  await click(b,'open')
  await rename(b,'My edit')
  const copies=await all(a)
  assert.equal(copies.length,2)
  assert.deepEqual(copies.find(p=>p.id==='legacy'),before[0])
  const copy=copies.find(p=>p.id!=='legacy')
  assert.match(copy.title,/My edit.*Copy/)
  assert.equal(new URL(b.url()).hash,'#project/'+copy.id)
  await rename(b,'Continued')
  assert.equal((await all(a)).find(p=>p.id===copy.id).title,'Continued')
  console.log('Legacy record, stale open/zoom/select/save/delete, conflict copy and continued editing passed')

  await b.evaluate(()=>{window.fail='put'})
  await rename(b,'Retry')
  assert.match(await shortcut(b),/Storage unavailable/)
  assert.equal((await all(a)).find(p=>p.id===copy.id).title,'Continued')
  await b.evaluate(()=>{window.fail=null})
  assert.equal(await shortcut(b,'Meta+s'),'Saved')
  assert.equal((await all(a)).find(p=>p.id===copy.id).title,'Retry')
  assert.equal(await shortcut(b),'Saved')
  await b.evaluate(()=>{window.fail='put'})
  await rename(b,'Unsaved')
  await click(b,'library')
  await b.locator('[data-act=removeProject][data-id="'+copy.id+'"]').click()
  await b.evaluate(()=>{window.fail='delete'})
  await submit(b)
  await b.locator('#pl-error').filter({hasText:'Storage unavailable'}).waitFor()
  assert.equal((await all(a)).length,2)
  await b.evaluate(()=>{window.fail=null})
  await submit(b)
  await b.locator('dialog').waitFor({state:'hidden'})
  assert.deepEqual(await all(a),before)
  console.log('Transaction abort, keyboard save timing, retry and durable deletion passed')

  const switchMode=async fn=>{
    await Promise.all([b.waitForNavigation(),b.evaluate(fn)])
    await b.waitForSelector('#pl-input')
  }
  await switchMode(()=>storageTest.setShared(true))
  assert.equal(await b.evaluate(()=>storageTest.shared()),true)
  assert.equal(await b.locator('[data-act=open]').count(),0)
  await click(b,'quickSample')
  await b.waitForSelector('.pfc-node')
  assert.match(await shortcut(b),/tab only/)
  assert.equal(await b.evaluate(()=>window.opens),0)
  await click(b,'library')
  assert.equal(await b.locator('[data-act=open]').count(),1)
  b.once('dialog',d=>d.dismiss())
  assert.equal(await b.evaluate(()=>storageTest.clearPrivate()),false)
  b.once('dialog',d=>d.accept())
  await switchMode(()=>storageTest.clearPrivate())
  assert.equal(await b.evaluate(()=>storageTest.shared()),true)
  assert.equal(await b.locator('[data-act=open]').count(),0)
  assert.equal(await b.evaluate(()=>window.opens),0)
  await switchMode(()=>storageTest.setShared(false))
  assert.equal(await b.locator('[data-act=open]').count(),1)
  assert.deepEqual(await all(a),before)
  assert.deepEqual(errors,[])
  console.log('Temporary mode isolation, cancellation, clearing and original library restoration passed')
  await context.close()
}
;(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined})
  try{await check(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

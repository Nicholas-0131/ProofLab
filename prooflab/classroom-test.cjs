// Local-only real page. Neither a student address nor the network is needed.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {resolve}=require('node:path')
const site='http://127.0.0.1:42301'
async function check(browser){
 const page=await browser.newPage()
 const errors=[],sent=[]
 const member={email:'admin@example.test',admin:true}
 const c={at:Date.now(),member:'guest-abcd1234',problem:'Find $x$ <img src=bad>',answer:'$x=2$ <script>bad()</script>',status:'proof',note:'',corrected:false,id:'r1'}
 const items=[c,{...c,id:'r2',member:'member-deadbeef',problem:'Integral',status:'aiTimeout'}]
 let user=null,star=false
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(4500)
 await page.route('**/*',route=>{
   const req=route.request(),{origin,pathname}=new URL(req.url())
   if(origin!==site){errors.push(origin);return route.abort()}
   if(!pathname.startsWith('/api/'))return route.fulfill({path:resolve(__dirname,'..','.'+(pathname==='/'?'/index.html':pathname))})
   const action=pathname.split('/').at(-1),args=req.postDataJSON()
   let json
   if(action==='status')json={enabled:true,accounts:true,vision:true,classroom:true,model:'deepseek-flash'}
   if(action==='me')json={user,enabled:true,classroom:true,limits:user?{used:21,limit:50,photos:3,photoLimit:null}:{used:3,limit:5,photos:1,photoLimit:2}}
   if(action==='corrections')json={corrections:c.corrected?[c]:[]}
   if(action==='list')json={projects:[{title:'A very long cloud item saved on another device',id:'p',favorite:star,updated:Date.now()}]}
   if(action==='favorite'){star=args.favorite;json={ok:true}}
   if(action==='admin')json={invites:[],used:58,limit:100,paused:false}
   if(action==='reviews')json={reviews:items}
   if(action==='review')json={review:c}
   if(action==='annotate'){Object.assign(c,args);json={review:c}}
   if(action==='prove'){sent.push(args);json={error:'aiDaily'}}
   if(!json){errors.push(action);return route.abort()}
   return route.fulfill({json,status:json.error?429:200})
 })
 const a=page.locator('#pl-account')
 const fit=async()=>assert(await a.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
 const idle=()=>page.locator('#pl-account:not([aria-busy])').waitFor()
 const press=async key=>{
   await page.locator('[data-account="'+key+'"]').first().click()
   if(key==='close')return a.waitFor({state:'detached'})
   await idle()
 }
 const open=async()=>{await page.locator('button.pl-account').click();await idle()}
 const start=async()=>{await page.locator('#pl-input').fill('Exercise ABCDEF?');await page.locator('[data-act=start]').first().click()}
 await page.goto(site+'/?lang=zh')
 await page.waitForFunction(()=>window.ProofAI?.classroom)
 await start()
 await page.locator('#pl-consent [data-account=decline]').click()
 await page.getByText(/未发送题目/).waitFor()
 assert.equal(sent.length,0)
 await page.keyboard.press('Escape')
 await start()
 await page.locator('#pl-consent [data-account=agree]').click()
 await page.getByText(/今日个人额度/).waitFor()
 assert.equal(sent.length,1)
 assert.equal(sent[0].reviewNotice,'classroom-1')
 await page.keyboard.press('Escape')
 for(const lang of ['zh','en','ja']){
  await page.selectOption('.lang-select',lang)
  for(const width of [320,1024]){
   await page.setViewportSize({width,height:715})
   user=null
   await open();await fit()
   assert.match(await a.innerText(),/3 \/ 5/)
   assert.equal(await a.locator('[data-account=admin]').count(),0)
   await press('close')
   user=member
   await open();await fit()
   assert.match(await a.innerText(),/21 \/ 50/)
   if(star)await press('favorite')
   await press('favorites')
   assert.equal(await a.locator('[data-account=favorite]').count(),0)
   await press('all');await press('favorite');assert.equal(star,true)
   await press('favorites');await fit()
   assert.equal(await a.locator('[data-account=favorite]').count(),1)
   await press('admin');await press('reviews');await fit()
   assert.equal(await a.locator('.pa-review-row').count(),2)
   await a.locator('[name=person]').selectOption('visitors')
   assert.equal(await a.locator('.pa-review-row').count(),1)
   await a.locator('[name=query]').fill('no match')
   assert.equal(await a.locator('.pa-review-row').count(),0)
   await a.locator('[name=query]').fill('Find')
   await press('viewSubmission');await fit()
   assert.equal(await a.locator('img,script').count(),0)
   assert(await a.locator('.katex').count())
   await a.locator('[name=note]').fill('Check $x=3$.')
   await a.locator('[name=publish]').check()
   await a.locator('[type=submit]').click();await idle()
   assert.equal(c.corrected,true)
   await press('backReviews');await press('cloud');await press('corrections')
   assert.match(await a.innerText(),/Check/);await fit()
   await press('close')
  }
 }
 assert.deepEqual(errors,[])
}
;(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined})
 try{await check(browser);console.log('Consent, daily usage, cloud favorites, review filters, safe math, correction feedback and multilingual layout passed.')}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

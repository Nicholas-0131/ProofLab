// The local server has no model key and browser tests mock all API calls.
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const assert=require('node:assert/strict')
const path=require('node:path')
const cwd=path.resolve(__dirname,'..')
const env={...process.env,PROOFLAB_OFFLINE:'1'}
delete env.DEEPSEEK_API_KEY

async function main(){
  const server=spawn(process.execPath,['universe/tools/serve.mjs','0'],{
    windowsHide:true,env,cwd,stdio:['ignore','pipe','inherit']
  })
  try{
    const [data]=await Promise.race([
      once(server.stdout,'data'),
      once(server,'exit').then(()=>{throw Error('Preview failed to start')})
    ])
    const url=String(data).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    assert(url)
    for(const script of ['browser-test.cjs','navigation-test.cjs','graph-features-test.cjs','practice-tour-test.cjs','verdict-browser-test.cjs','photo-browser-test.cjs','account-browser-test.cjs','storage-test.cjs','favorites-test.cjs','classroom-test.cjs','translation-browser-test.cjs']){
      const child=spawn(process.execPath,['prooflab/'+script],{
        windowsHide:true,stdio:'inherit',env:{...env,PROOFLAB_URL:url},cwd
      })
      const [code]=await once(child,'exit')
      assert.equal(code,0,script)
    }
  }finally{server.kill()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

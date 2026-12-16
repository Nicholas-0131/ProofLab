// Optional Windows shortcut. Keep the same profile and port for existing libraries.
const {spawn} = require('node:child_process')
const {once} = require('node:events')
const {existsSync} = require('node:fs')
const {join} = require('node:path')

async function launch() {
  const chrome=[
    join(process.env.ProgramFiles,'Google','Chrome','Application','chrome.exe'),
    join(process.env.LOCALAPPDATA,'Google','Chrome','Application','chrome.exe'),
    join(process.env['ProgramFiles(x86)']||process.env.ProgramFiles,'Microsoft','Edge','Application','msedge.exe')
  ].find(p=>existsSync(p))
  if(!chrome)throw Error('Install Chrome or Edge to run ProofLab locally.')
  const port='43817'
  const url='http://127.0.0.1:'+port+'/?lang=zh'
  const server=spawn(process.execPath,[join(__dirname,'../universe/tools/serve.mjs'),port],{windowsHide:true})
  try {
    const started=await Promise.race([once(server.stdout,'data').then(()=>true),once(server,'exit').then(()=>false)])
    if(!started)throw Error('The ProofLab server port is in use. Check for an existing ProofLab window.')
    console.log('ProofLab  '+url)
    const status=await fetch(new URL('/api/prooflab/status',url)).then(r=>r.json())
    console.log(status.enabled?'DeepSeek enabled':'Offline rules only. Run ProofLab-Key.cmd to set up DeepSeek.')
    console.log('Keep this console open while using ProofLab.')
    const args=['--no-first-run','--no-default-browser-check',
      '--user-data-dir='+join(process.env.LOCALAPPDATA,'ProofLab','Browser'),'--app='+url]
    const env={...process.env}
    delete env.DEEPSEEK_API_KEY
    const app=spawn(chrome,args,{stdio:'ignore',env})
    await once(app,'exit')
  } finally {
    server.kill()
  }
}
launch().catch(err=>{console.error(err.message);process.exitCode=1})

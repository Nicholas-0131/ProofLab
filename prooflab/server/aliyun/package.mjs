import {execFileSync} from 'node:child_process'
import {copyFileSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

// Package only the production modules. Never recurse over a checkout.
const source=readFileSync(new URL('./index.js',import.meta.url),'utf8')
const original="import('../provider.mjs')"
if(!source.includes(original))throw Error('Check the FC provider import before packaging')
const cwd=mkdtempSync(join(tmpdir(),'prooflab-fc-'))
const zip='prooflab-api.zip'
const modules=['index.js','oss-quota.mjs','provider.mjs','account-store.mjs','accounts.mjs','mail.mjs','review.mjs']
if(process.env.PROOFLAB_PRIVATE_CONFIG){
  const config=JSON.parse(readFileSync(process.env.PROOFLAB_PRIVATE_CONFIG,'utf8'))
  const {createAccounts}=await import('./accounts.mjs')
  createAccounts({config})
  writeFileSync(join(cwd,'private.json'),JSON.stringify(config),{mode:0o600})
  modules.push('private.json')
}
writeFileSync(join(cwd,'index.js'),source.replace(original,"import('./provider.mjs')"))
for(const path of ['./oss-quota.mjs','../provider.mjs','./accounts.mjs','./account-store.mjs','./mail.mjs','./review.mjs']){
  copyFileSync(new URL(path,import.meta.url),join(cwd,path.split('/').at(-1)))
}
if(process.platform==='win32')execFileSync('tar.exe',['-a','-cf',zip,...modules],{cwd})
else execFileSync('zip',['-q',zip,...modules],{cwd})
console.log(join(cwd,zip))

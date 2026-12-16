// Build a portable, allowlisted upload, without any credentials or local state.
import {execFileSync} from 'node:child_process'
import {readFileSync, writeFileSync, mkdirSync, mkdtempSync} from 'node:fs'
import {resolve, join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'

const here=fileURLToPath(new URL('.',import.meta.url))
const output=resolve(process.argv[2]||'ProofLab-Aliyun.tar.gz')
if(!output.endsWith('.tar.gz'))throw Error('Expected a .tar.gz output path')
const folder=mkdtempSync(join(tmpdir(),'prooflab-build-'))
const root=join(folder,'ProofLab')
mkdirSync(root)
execFileSync(process.execPath,[join(here,'../hosted/scripts/build.mjs')],{stdio:'inherit'})
function write(file,data){
  if(/sk-[\w-]{16,}|BEGIN PRIVATE KEY|appgprj_|chatgpt\.site/i.test(data))
    throw Error('Unexpected credential or hosted dependency in '+file)
  writeFileSync(join(root,file),data.replaceAll('\r\n','\n'))
}
const source=readFileSync(join(here,'../hosted/dist/server/index.js'),'utf8')
write('bundle.mjs',source)
for(const file of ['server.mjs','start.sh','compose.yaml','Caddyfile','Dockerfile','.dockerignore','README.md'])
  write(file,readFileSync(join(here,file),'utf8'))
for(const file of ['bundle.mjs','server.mjs'])
  execFileSync(process.execPath,['--check',join(root,file)])
execFileSync('tar',['-czf',output,'-C',folder,'ProofLab'])
console.log('SHA256',createHash('sha256').update(readFileSync(output)).digest('hex'))
console.log(output)

import {readFileSync,mkdirSync,readdirSync,writeFileSync,cpSync} from 'node:fs'
import {join,extname} from 'node:path'
import {fileURLToPath} from 'node:url'

const here=fileURLToPath(new URL('../',import.meta.url))
const root=fileURLToPath(new URL('../../../../',import.meta.url))
const read=path=>readFileSync(join(here,path),'utf8')
const assets={}
const types={'.svg':'image/svg+xml','.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.jpg':'image/jpeg','.txt':'text/plain'}

// Use the same frontend as GitHub Pages. Never bundle the repository tree,
// the local server, its tests, or a copy of the desktop credential store.
const paths=['index.html','prooflab.html','universe/points.svg','script.js','style.css','favicon.jpg',
  'universe/vendor/katex-LICENSE.txt','universe/vendor/katex.min.css','universe/vendor/katex.min.js']
for(const [folder,allow] of [
  ['prooflab',/^[\w-]+\.(?:js|css)$/],
  ['prooflab/solutions',/^[\w-]+\.js$/],
  ['universe/vendor/fonts',/^KaTeX_[\w-]+\.woff2$/]
]){
  for(const file of readdirSync(join(root,folder)).sort()){
    if(allow.test(file))paths.push(folder+'/'+file)
  }
}
for(const path of paths.sort()){
  const disk=join(root,path),name='/'+path
  const mime=types[extname(name)]
  if(!mime)throw Error('Non-public asset '+disk)
  const encoded=!mime.startsWith('text/')
  let body=readFileSync(disk,encoded?'base64':'utf8')
  // The Worker and standalone packages include an API on the page origin.
  if(path==='prooflab/ai-client.js')body=body.replace('/*BUNDLED_BACKEND*/false','true')
  if(!encoded&&/sk-[\w-]{20,}/.test(body))throw Error('Possible credential')
  assets[name]=[mime+(encoded?'':'; charset=utf-8'),body,encoded]
}
if(!assets['/index.html']||!assets['/prooflab/app.js'])throw Error('Missing page')
const code=['../provider.mjs','worker/quota.js','worker/assets.js','worker/index.js'].map(file=>
  read(file).replace(/^import .* from '\.\.?\/.*'$/gm,'').replace(/^export \{.*\}$/gm,'').replace(/^export (?!default)/gm,'')
).join('\n').replace('/*INJECT_ASSETS*/{}',()=>JSON.stringify(assets))
const dist=join(here,'dist')
for(const folder of ['.openai','server'])mkdirSync(join(dist,folder),{recursive:true})
const manifest={d1:'DB',r2:null}
if(process.env.PROOFLAB_SITE_ID)manifest.project_id=process.env.PROOFLAB_SITE_ID
writeFileSync(join(dist,'.openai/hosting.json'),JSON.stringify(manifest,null,2))
cpSync(join(here,'drizzle'),join(dist,'drizzle'),{recursive:true})
writeFileSync(join(dist,'server/index.js'),code)
console.log('Packaged',Object.keys(assets).length,'public files')

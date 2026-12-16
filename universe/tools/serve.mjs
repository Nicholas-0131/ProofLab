// A loopback-only static preview for the HTML site. Node 22+, no dependencies.
import {createServer} from 'node:http'
import {readFile,realpath} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {extname,relative,resolve,isAbsolute} from 'node:path'
import {createProofHandler} from '../../prooflab/server/deepseek.mjs'
const proofHandler=createProofHandler()
const root=await realpath(fileURLToPath(new URL('../../',import.meta.url)))
const mime={
  '.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.json':'application/json; charset=utf-8','.woff2':'font/woff2','.pdf':'application/pdf',
  '.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml'
}
const server=createServer(async(req,res)=>{
  try{
    if(req.url.startsWith('/api/prooflab/'))return await proofHandler(req,res)
    let path=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
    if(path==='/')path='/index.html'
    if(!/^\/(?:universe\/|prooflab\/|[^/]+$)/.test(path)||path.includes('..')||path.includes('\\'))throw Error()
    const file=await realpath(resolve(root,'.'+path))
    const rel=relative(root,file)
    const type=mime[extname(file)]
    if(!type||rel.startsWith('..')||isAbsolute(rel)||/^prooflab[\\/]server[\\/]/i.test(rel)||!['GET','HEAD'].includes(req.method))throw Error()
    const data=await readFile(file)
    res.writeHead(200,{'Content-Type':type,'Content-Length':data.length,'Cache-Control':'no-store',
      'X-Frame-Options':'SAMEORIGIN','X-Content-Type-Options':'nosniff'})
    res.end(req.method==='GET'?data:undefined)
  }catch{res.writeHead(404);res.end('Not found')}
})
server.listen(Number(process.argv[2]||4173),'127.0.0.1',()=>{
  console.log('ProofLab  http://127.0.0.1:'+server.address().port+'/')
})

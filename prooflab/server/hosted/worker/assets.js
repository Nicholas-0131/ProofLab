// Build injects the allowlisted public page files below.
const pageFiles=/*INJECT_ASSETS*/{}
export function servePage(request,url){
  const path=url.pathname==='/'?'/index.html':url.pathname
  if(!Object.hasOwn(pageFiles,path)||!['HEAD','GET'].includes(request.method))return new Response('Not found',{status:404})
  const [type,body,encoded]=pageFiles[path]
  return new Response(request.method==='HEAD'?null:encoded?Uint8Array.from(atob(body),c=>c.charCodeAt(0)):body,{
    headers:{'Content-Type':type,'Cache-Control':encoded?'public, max-age=86400':'no-cache',
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'}
  })
}

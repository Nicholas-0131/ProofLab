// Rasterize the graph itself using the browser's measured type and KaTeX
// layout. No screenshots, external renderers, foreignObject, or font downloads.
(function(){
  'use strict'

  // Keep whole runs together (including ligatures). Only measure individual
  // characters if a single text node crosses line breaks.
  function drawText(ctx,node,style) {
    if(!node.data.trim())return
    const range=document.createRange()
    range.selectNodeContents(node)
    const rects=range.getClientRects()
    if(!rects.length)return
    ctx.fillStyle=style.color
    ctx.font=style.fontStyle+' '+style.fontWeight+' '+style.fontSize+' '+style.fontFamily
    const metrics=ctx.measureText('Mg')
    const offset=(metrics.fontBoundingBoxAscent-metrics.fontBoundingBoxDescent)/2
    ctx.textBaseline=Number.isFinite(offset)?'alphabetic':'middle'
    function line(value,box){
      if(!value.trim()||!box?.width)return
      const y=box.top+box.height/2+(Number.isFinite(offset)?offset:0)
      ctx.fillText(value,box.left,y,box.width+.8)
    }
    if(rects.length===1)return line(node.data,rects[0])
    let start=0,pos=0,first,right
    function flush(){
      if(first)line(node.data.slice(start,pos),{top:first.top,height:first.height,left:first.left,width:right-first.left})
      first=null
      start=pos
    }
    for(const ch of node.data) {
      range.setStart(node,pos)
      range.setEnd(node,pos+ch.length)
      const r=range.getBoundingClientRect()
      if(first&&(Math.abs(r.top-first.top)>.5||r.left<first.left-1))flush()
      if(r.width){first||=r;right=r.right}
      else if(!first)start=pos+ch.length
      pos+=ch.length
    }
    flush()
  }

  function drawSvg(ctx,svg) {
    // KaTeX stretches radicals by clipping a very long SVG path.
    ctx.save()
    if(svg.parentElement.closest('.katex')) {
      const b=svg.parentElement.getBoundingClientRect()
      ctx.beginPath()
      ctx.rect(b.left-.2,b.top-.5,b.width+.4,b.height+1)
      ctx.clip()
    }
    for(const shape of svg.querySelectorAll('path,circle,rect,line,polyline')) {
      const m=shape.getScreenCTM()
      if(!m)continue
      const style=getComputedStyle(shape)
      const f=name=>parseFloat(shape.getAttribute(name))||0
      const path=new Path2D(shape.getAttribute('d')||'')
      if(shape.localName==='circle')path.arc(f('cx'),f('cy'),f('r'),0,2*Math.PI)
      if(shape.localName==='rect')path.rect(f('x'),f('y'),f('width'),f('height'))
      if(shape.localName==='line'){path.moveTo(f('x1'),f('y1'));path.lineTo(f('x2'),f('y2'))}
      if(shape.localName==='polyline')for(const pt of shape.points)path.lineTo(pt.x,pt.y)
      ctx.save()
      ctx.transform(m.a,m.b,m.c,m.d,m.e,m.f)
      if(style.fill!=='none'){ctx.fillStyle=style.fill;ctx.fill(path)}
      if(style.stroke!=='none'){
        ctx.strokeStyle=style.stroke
        ctx.lineWidth=parseFloat(style.strokeWidth)||1
        ctx.lineCap=style.strokeLinecap
        ctx.lineJoin=style.strokeLinejoin
        if(style.strokeDasharray!=='none')ctx.setLineDash(style.strokeDasharray.split(/[,\s]+/).map(parseFloat))
        ctx.stroke(path)
      }
      ctx.restore()
    }
    ctx.restore()
  }

  function content(ctx,el){
    if(el.matches('.katex-mathml,.pfc-port,.vlist-s'))return
    if(el.localName==='svg')return drawSvg(ctx,el)
    const s=getComputedStyle(el)
    if(s.display==='none'||s.visibility==='hidden'||s.opacity==='0')return
    // Fraction bars, arrays and overlines are CSS borders, not glyphs.
    if(!el.classList.contains('pfc-node')&&el.closest('.katex')){
      for(const side of ['Top','Bottom','Left','Right']){
        const w=parseFloat(s['border'+side+'Width'])
        if(!w)continue
        const r=el.getBoundingClientRect()
        ctx.fillStyle=s['border'+side+'Color']
        if(side==='Top'||side==='Bottom')ctx.fillRect(r.left,side==='Top'?r.top:r.bottom-w,r.width,w)
        else ctx.fillRect(side==='Left'?r.left:r.right-w,r.top,w,r.height)
      }
    }
    for(const child of el.childNodes){
      if(child.nodeType===Node.TEXT_NODE)drawText(ctx,child,s)
      if(child.nodeType===Node.ELEMENT_NODE)content(ctx,child)
    }
  }

  function paint(root,cards,notice){
    const edges=root.querySelector('.pfc-edges')
    const rects=cards.map(el=>el.getBoundingClientRect())
    if(edges.childElementCount){
      const r=edges.getBoundingClientRect(), b=edges.getBBox()
      rects.push(new DOMRect(b.x+r.left,b.y+r.top,b.width,b.height))
    }
    const left=Math.floor(Math.min(...rects.map(r=>r.left)))-32
    const top=Math.floor(Math.min(...rects.map(r=>r.top)))-32-(notice?34:0)
    const width=Math.ceil(Math.max(...rects.map(r=>r.right)))-left+32
    const height=Math.ceil(Math.max(...rects.map(r=>r.bottom)))-top+32
    // Bound backing memory on mobile, never cut off a large diagram.
    const scale=Math.min(3,16000/width,16000/height,Math.sqrt(15_000_000/(width*height)))
    if(!Number.isFinite(scale)||scale<.3)throw Error('pngFail')
    const out=document.createElement('canvas')
    out.width=Math.ceil(width*scale)
    out.height=Math.ceil(height*scale)
    const ctx=out.getContext('2d',{alpha:false})
    const vars=getComputedStyle(root)
    ctx.fillStyle=vars.getPropertyValue('--pf-surface')
    ctx.fillRect(0,0,out.width,out.height)
    ctx.scale(scale,scale)
    ctx.fillStyle=vars.getPropertyValue('--pf-grid')
    for(let y=12;y<height;y+=20)for(let x=12;x<width;x+=20){
      ctx.beginPath();ctx.arc(x,y,.76,0,Math.PI*2);ctx.fill()
    }
    if(notice){
      ctx.fillStyle=vars.getPropertyValue('--inkblue').trim()||'#3054a0'
      ctx.font='14px system-ui, sans-serif'
      ctx.textAlign='center'
      ctx.fillText(notice,width/2,32,width-26)
      ctx.textAlign='start'
    }
    ctx.translate(-left,-top)
    drawSvg(ctx,edges)
    for(const el of cards){
      const s=getComputedStyle(el), r=el.getBoundingClientRect()
      ctx.save()
      ctx.beginPath()
      if(ctx.roundRect)ctx.roundRect(r.left,r.top,r.width,r.height,10)
      else ctx.rect(r.left,r.top,r.width,r.height)
      ctx.shadowOffsetY=2*scale;ctx.shadowBlur=6*scale;ctx.shadowColor='#17345a10'
      ctx.fillStyle=s.backgroundColor;ctx.fill()
      ctx.shadowColor='transparent'
      if(s.borderTopStyle==='dashed')ctx.setLineDash([5,4])
      ctx.strokeStyle=s.borderTopColor;ctx.stroke()
      ctx.restore()
      content(ctx,el)
    }
    return new Promise((resolve,reject)=>out.toBlob(blob=>{
      out.width=out.height=0
      if(blob?.size)resolve(blob)
      else reject(Error('pngFail'))
    },'image/png'))
  }

  window.ProofGraphImage=async function(nodes,lang,viewportWidth){
    const stage=document.createElement('div')
    stage.className='pl pl-graph-print'
    stage.inert=true
    stage.style.width=Math.max(320,viewportWidth)+'px'
    document.body.append(stage)
    let graph
    try{
      const render=async width=>{
        graph?.destroy()
        graph=createProofCanvas(stage,{},width)
        const data={nodes,lang,selected:[],view:{x:0,y:0,k:1}}
        graph.render(data)
        await document.fonts?.ready
        graph.render(data)
        return [...stage.querySelectorAll('.pfc-node')]
      }
      let cards=await render(278)
      // Widen *the export only* to accommodate horizontally scrolling math.
      const extra=Math.max(0,...cards.map(el=>el.scrollWidth-el.clientWidth),
        ...[...stage.querySelectorAll('.pfc-math')].map(el=>el.scrollWidth-el.clientWidth))
      if(extra>1)cards=await render(278+extra+8)
      // Expanded text may overlap a hand-positioned card. Only in that case
      // recompute the layout, without touching the saved editor coordinates.
      const boxes=cards.map(c=>c.getBoundingClientRect())
      if(boxes.some((r,i)=>boxes.slice(0,i).some(b=>r.left<b.right+2&&r.right>b.left-2&&
        r.top<b.bottom+2&&r.bottom>b.top-2)))graph.layout(false)
      const root=stage.querySelector('.pfc-root')
      return await paint(root,cards,nodes[0]?.reading&&root.getAttribute('aria-label'))
    }finally{
      graph?.destroy()
      stage.remove()
    }
  }
})()

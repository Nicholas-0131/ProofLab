/* Interactive DAG, also available over file://. Edges always point from a
   premise to its consequence, even when a card is dragged above its premises. */
(function () {
  'use strict'
  const DY = 48
  const labels = {
    minus:'缩小|Zoom out|縮小', plus:'放大|Zoom in|拡大', percent:'原始大小|Actual size|原寸',
    layout:'自动布局|Arrange nodes|自動配置', fit:'适应画布|Fit view|全体表示',
    box:'框选节点（Shift + 拖动）|Box select (Shift + drag)|範囲選択（Shift + ドラッグ）',
    map:'小地图，拖动可平移视图|Mini map. Drag to pan.|ミニマップ。ドラッグで移動',
    port:'从此前提拖到推论|Drag from this premise to a consequence|この前提から帰結までドラッグ',
    folded:'已折叠前提|Premises collapsed|前提を折りたたみ中',
    joint:'以上前提共同推出|All of these premises are required|すべての前提が必要',
    graph:'证明依赖图|Proof dependency graph|証明の依存関係図'
  }
  const icons = {
    minus:'M5 12h14', plus:'M5 12h14M12 5v14',
    fit:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5M9 9h6v6H9z',
    layout:'M9 3h6v5H9zM3 16h6v5H3zm12 0h6v5h-6zM6 16v-4h12v4M12 8v4',
    box:'M4 8V4h4m5 0h3m5 0v4M4 13v3m0 4h4m3-9 10 4-4 2-2 4z',
    hypothesis:'M3 6h18M3 12h18M3 18h13',
    theorem:'M5 20V6l7-3 7 3v14l-7-3zM9 9h6m-6 4h6',
    definition:'M12 6q-5-3-10-1v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    lemma:'m12 2 10 10-10 10L2 12zM8 12h8',
    deduction:'M3 6h8a3 3 0 0 1 3 3v8M8 12l6 6 6-6',
    construction:'m12 2 10 18H2zM7 11h10', goal:'M5 21V4h14l-3 5 3 5H5',
    conclusion:'M4 4h16v16H4zM8 12l3 3 5-6',
    issue:'M12 3 1 21h22zM12 10v4m0 3v.2', linked:'M9 7h8a5 5 0 0 1 0 10h-1M8 7H7a5 5 0 0 0 0 10h8M7 12h10',
    pending:'M21 12a9 9 0 1 1-9-9m5 1 1 .5m2.5 3 .5 1M12 8v5l3 2',
    stale:'M4 4v6h6M4 10a8.2 8.2 0 1 1 .3 5',
    folded:'m5 17 7-6 7 6M5 8l7-6 7 6'
  }
  function html(tag, name, parent, text) {
    const el = document.createElement(tag)
    el.className = 'pfc-' + name
    if (text != null) el.textContent = text
    parent.append(el)
    return el
  }
  function attrs(el, values) {
    for (const key in values) el.setAttribute(key, values[key])
    return el
  }
  function svg(tag, parent, values = {}) {
    const el = attrs(document.createElementNS('http://www.w3.org/2000/svg', tag), values)
    parent.append(el)
    return el
  }
  function icon(parent, name, size = 18) {
    const el = svg('svg', parent, {width:size, height:size, viewBox:'0 0 24 24', fill:'none',
      stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true})
    svg('path', el, {d:icons[name]})
  }
  function formula(parent, latex) {
    try {
      window.katex.render(latex, parent, {trust:false, strict:'ignore', maxSize:8, maxExpand:500})
    } catch {
      parent.textContent = latex
    }
  }
  function inline(parent, text) {
    if (!window.ProofCore) { parent.textContent = text; return }
    ProofCore.parts(text).forEach((part, i) => {
      if (i % 2) formula(html('span', 'inline', parent), ProofCore.mathSource(part))
      else parent.append(part)
    })
  }

  // Starting at *all* sinks keeps shared lemmas visible when a single
  // consequence is folded. An unfinished goal need not have any incoming edge.
  function visible(nodes) {
    const index = new Map(nodes.map(n => [n.id, n]))
    const used = new Set(nodes.flatMap(n => n.from))
    const result = new Map()
    function visit(id) {
      if (!index.has(id) || result.has(id)) return
      const n = index.get(id)
      const card = {...n, to:[], from:n.collapsed ? [] : n.from.filter(f => index.has(f))}
      result.set(id, card)
      card.from.forEach(visit)
    }
    nodes.filter(n => !used.has(n.id)).forEach(n => visit(n.id))
    const list = nodes.map(n => result.get(n.id)).filter(Boolean)
    list.forEach(n => n.from.forEach(f => result.get(f).to.push(n.id)))
    return {list, index:result}
  }

  // Longest-path layers, with alternating barycentric sweeps. Rank alignment
  // keeps premises with a common consequence together, including disconnected
  // statements in an exercise that has only just been started.
  function positions(list, index, columns, DX) {
    function rank(n) {
      if (n.rank == null) n.rank = Math.max(-1, ...n.from.map(id => rank(index.get(id)))) + 1
      return n.rank
    }
    const last = Math.max(0, ...list.map(rank))
    const layers = []
    for (const n of list) {
      const isGoal = !n.to.length && !n.from.length && ['goal','conclusion'].includes(n.type)
      const layer = isGoal && list.length > 1 ? last + 1 : n.rank
      ;(layers[layer] ||= []).push(n)
    }
    const sorted = []
    for (const group of layers.filter(Boolean)) {
      for (let i=0; i<group.length; i+=columns) sorted.push(group.slice(i,i+columns))
    }
    const mean = (n, key) => n[key].length
      ? n[key].reduce((sum, id) => sum + index.get(id).ax, 0) / n[key].length : n.ax
    const place = group => group.forEach((n,i) => { n.ax = (i - (group.length - 1)/2) * DX })
    sorted.forEach(place)
    for (let pass=0; pass<4; pass++) {
      const key = pass % 2 ? 'to' : 'from'
      const rows = pass % 2 ? [...sorted].reverse() : sorted
      for (const group of rows) {
        group.sort((a,b) => mean(a,key) - mean(b,key))
        place(group)
      }
    }
    let y=0
    for (const group of sorted) {
      const h = Math.max(...group.map(n => n.h))
      group.forEach(n => { n.ay = y + (h - n.h)/2 })
      y += h + DY
    }
    list.forEach(n => { n.x = n.ax; n.y = n.ay })
  }

  function bounds(list, W) {
    if (!list.length) return {x:0,y:0,w:W,h:100}
    const x = Math.min(...list.map(n => n.x)), y = Math.min(...list.map(n => n.y))
    return {x,y,w:Math.max(...list.map(n => n.x + W)) - x, h:Math.max(...list.map(n => n.y + n.h)) - y}
  }
  // A direct curve for adjacent layers. Longer edges go around intermediate
  // statements on a free lane. The final segment always points down.
  function route(source, target, list, lanes, W) {
    const x = source.x + W/2, y = source.y + source.h, a = target.x + W/2, b = target.y
    const dy = b-y, join = target.from.length > 1 ? 22 : 10
    const left = Math.min(x,a), right = Math.max(x,a)
    const between = list.filter(n => n !== source && n !== target &&
      n.y + n.h > Math.min(y,b) + 10 && n.y < Math.max(y,b) - 10)
    if (dy >= join + 9 && !between.some(n => n.x < right && n.x + W > left)) {
      const mid = (y+b-join+6)/2
      return 'M'+x+' '+y+' C'+x+' '+mid+' '+a+' '+mid+' '+a+' '+(b-join)+' V'+(b-8)
    }
    const avoid = dy < 0 ? [...between, source, target] : between
    let l=left,r=right
    for (const n of avoid.sort((i,j) => j.x-i.x)) {
      if (l > n.x-14 && l < n.x+W+14) l = n.x-18
    }
    for (const n of avoid.reverse()) {
      if (r > n.x-14 && r < n.x+W+14) r = n.x+W+18
    }
    // Different starting statements must not share a vertical segment, or a
    // crossing can look like an extra, unintended mathematical implication.
    const low = Math.min(y,b), high = Math.max(y,b)
    const free = value => !lanes.some(other => Math.abs(other.x-value)<12 &&
      other.id!==source.id && other.low<high && other.high>low)
    for (let i=0; i<5 && !free(l); i++) l-=13
    for (let i=0; i<5 && !free(r); i++) r+=13
    const lane = left-l < r-right ? l : r
    lanes.push({x:lane,low,high,id:source.id})
    const near = y+17, far = b-31
    const approach = target.from.length>1 ? 20 : 13
    return 'M'+x+' '+y+' C'+x+' '+near+' '+lane+' '+y+' '+lane+' '+near+
      ' V'+far+' Q'+lane+' '+(b-approach)+' '+(lane+(a-lane)*.15)+' '+(b-approach)+
      ' H'+a+' V'+(b-8)
  }

  window.createProofCanvas = function (host, callbacks = {}, W = 278) {
    const DX = W + 40
    const root = html('div','root',host)
    root.style.setProperty('--pf-w',W+'px')
    root.tabIndex = 0
    const world = html('div','world',root)
    const edges = svg('svg',world,{class:'pfc-edges'})
    const cards = html('div','cards',world)
    const box = html('div','box',root)
    box.hidden = true
    const bar = html('div','tools',root)
    const map = svg('svg',root,{class:'pfc-overview',viewBox:'0 0 116 76'})
    const controller = new AbortController()
    const signal = controller.signal
    const on = (el,name,fn,opts) => el.addEventListener(name,fn,{...opts,signal})
    let list=[], index=new Map(), selected=new Set(), language=0, initialized=false
    let view={x:0,y:0,k:1}, drag, lastClick, space=false, boxing=false
    let lens, overview, fitting=true, prevWidth=0, prevHeight=0, wait
    const pointers = new Map()
    const t = key => (labels[key] || window.ProofWords?.[key] || key).split('|')[language] || key
    const width = () => root.clientWidth, height = () => root.clientHeight
    const columns = w => Math.max(1,Math.floor((w - 30)/218))
    const remember = () => callbacks.view?.({...view})
    const move = () => callbacks.move?.(Object.fromEntries(list.map(n=>[n.id,{x:n.x,y:n.y}])))
    function button(key,action) {
      const b = html('button',key === 'box' ? 'box-select' : key,bar)
      b.type = 'button'
      b.dataset.name = key
      if (key !== 'percent') icon(b,key)
      on(b,'click',action)
      return b
    }
    button('minus',()=>zoom(1/1.2))
    const scale = button('percent',()=>zoom(1/view.k))
    button('plus',()=>zoom(1.2))
    html('span','divider',bar)
    button('fit',()=>fit())
    button('layout',layout)
    const mode = button('box',()=>{
      boxing = !boxing
      mode.setAttribute('aria-pressed', boxing)
      root.classList.toggle('pfc-connect',boxing)
    })
    mode.setAttribute('aria-pressed',false)

    function createCard(n) {
      const el = html('div','node',cards)
      attrs(el,{tabindex:0,role:'button','data-id':n.id,'aria-label':t(n.reading?'readingStep':n.type)+' · '+n.title})
      el.classList.add('pfc-type-' + n.type)
      const tag=html('div','tag',el)
      icon(tag,n.type)
      tag.append(t(n.reading?'readingStep':n.type))
      const flags=html('span','flags',tag)
      function flag(key) {
        const el=html('span',key,flags)
        el.title=t(key)
        el.setAttribute('aria-label',el.title)
        icon(el,key,15)
      }
      if (n.collapsed) flag('folded')
      if (n.status === 'stale' || n.status === 'issue') flag(n.status)
      else if (n.pending || n.branch || n.status === 'pending') flag('pending')
      else if (['linked','plausible'].includes(n.status)) flag('linked')
      inline(html('div','title',el),n.title)
      if (n.latex) formula(html('div','math',el),n.latex)
      else if (n.text && n.text !== n.title) inline(html('div','prose',el),n.text)
      const port=html('span','port',el)
      port.title=t('port')
      el.title=n.title + (n.text && n.text!==n.title ? '\n'+n.text : '')
      n.el=el
    }
    function reachable(key) {
      const set = new Set()
      function visit(id) {
        if (set.has(id) || !index.has(id)) return
        set.add(id)
        index.get(id)[key].forEach(visit)
      }
      selected.forEach(visit)
      return set
    }
    function highlight(ids) {
      selected = new Set(ids)
      const up=reachable('from'), down=reachable('to')
      list.forEach(n => {
        n.el.classList.toggle('pfc-chosen',selected.has(n.id))
        n.el.classList.toggle('pfc-near',up.has(n.id) || down.has(n.id))
        n.el.setAttribute('aria-pressed',selected.has(n.id))
        n.active = up.has(n.id) || down.has(n.id)
      })
      draw()
    }
    function choose(ids) {
      highlight(ids)
      callbacks.select?.(ids)
    }
    function draw() {
      edges.replaceChildren()
      const joints=[], lanes=[]
      for (const n of list) {
        n.el.style.transform = 'translate('+n.x+'px,'+n.y+'px)'
        const x=n.x+W/2, y=n.y
        let hot=false
        for (const id of n.from) {
          const s=index.get(id)
          const on = s.active && n.active
          hot ||= on
          const plan = s.pending || s.branch || n.pending || n.branch
          const line=svg('g',edges,{class:'pfc-edge'+(on?' pfc-on':'')+(plan?' pfc-plan':'')})
          svg('path',line,{class:'pfc-stroke',d:route(s,n,list,lanes,W)})
          svg('path',line,{d:'M'+x+' '+(y-1)+'l-4.4-8.5h8.8z',fill:'currentColor'})
        }
        if (n.from.length>1) joints.push({x,y,hot})
      }
      for (const {x,y,hot} of joints) {
        const joint=svg('g',edges,{class:'pfc-edge pfc-joint'+(hot?' pfc-on':''),transform:'translate('+x+' '+(y-20)+')'})
        svg('title',joint).textContent=t('joint')
        svg('circle',joint,{r:8})
        svg('path',joint,{d:'M-3.5 3 0 -3.5 3.5 3'})
      }
      drawMap()
    }

    function drawMap() {
      map.replaceChildren()
      const {x,y,w,h}=bounds(list,W)
      const k=Math.min(100/w,60/h)
      const dx=58-(x+w/2)*k, dy=38-(y+h/2)*k
      overview={k,dx,dy}
      list.forEach(n=>svg('rect',map,{
        x:n.x*k+dx,y:n.y*k+dy,width:Math.max(1,W*k),height:Math.max(1,n.h*k),rx:1,
        class:'pfc-dot pfc-type-'+n.type+(selected.has(n.id)?' pfc-sel':'')
      }))
      lens=svg('rect',map,{class:'pfc-lens',rx:2})
      updateMap()
    }
    function updateMap() {
      if (!lens) return
      const {k,dx,dy}=overview
      attrs(lens,{x:dx-view.x/view.k*k, y:dy-view.y/view.k*k,
        width:width()/view.k*k, height:height()/view.k*k})
    }
    function transform() {
      const {x,y,k}=view
      world.style.transform='translate('+x+'px,'+y+'px) scale('+k+')'
      const step = 20 * (k < .65 ? k * Math.ceil(.65/k) : k)
      root.style.backgroundSize=step+'px '+step+'px'
      root.style.backgroundPosition=(x-step/2)+'px '+(y-step/2)+'px'
      scale.textContent=(Math.round(k*1000)/10).toFixed(k<.1?1:0)+'%'
      updateMap()
    }
    function center(x,y,k) {
      view={x:width()/2-x*k,y:(height()-46)/2-y*k,k}
      transform()
    }
    function fit(notify=true) {
      fitting=true
      if (!width() || !height()) return
      const {x,y,w,h}=bounds(list,W)
      const k=Math.max(.006,Math.min(1.14,(width()-62)/w,(height()-104)/h))
      if (!notify && width()<510 && k<.7 && w<=W) {
        // A phone can show several legible steps at once. Fit still allows
        // switching to an overview of the entire graph at any time.
        const n=index.get([...selected][0])
        const scale=Math.max(.1,Math.min(.9,(width()-44)/w))
        const half=Math.max(1,(height()-106)/(2*scale))
        const target=n ? n.y+n.h/2 : y
        center(x+w/2,Math.max(y+half,Math.min(y+h-half,target)),scale)
      } else center(x+w/2,y+h/2,k)
      if (notify) remember()
    }
    function zoom(factor,x=width()/2,y=height()/2) {
      fitting=false
      const k = Math.max(.006,Math.min(2.8,view.k*factor))
      view={x:x+(view.x-x)*k/view.k,y:y+(view.y-y)*k/view.k,k}
      transform()
      clearTimeout(wait)
      wait=setTimeout(remember,150)
    }
    function focus(id) {
      if (!index.has(id)) return
      fitting=false
      const n=index.get(id)
      center(n.x+W/2,n.y+n.h/2,Math.max(.9,view.k))
      remember()
    }
    function layout(fitAfter=true) {
      positions(list,index,columns(width()),DX)
      draw()
      if(fitAfter)fit()
      move()
    }

    function render(data) {
      const fresh = !initialized || Object.hasOwn(data,'view')
      const activeID = cards.contains(document.activeElement) ? document.activeElement.dataset.id : null
      language = Math.max(0,['zh','en','ja'].indexOf(data.lang))
      const graph = visible(data.nodes)
      list.forEach(n=>resize.unobserve(n.el))
      list=graph.list
      index=graph.index
      root.setAttribute('aria-label',t(data.nodes[0]?.reading?'readingInfo':'graph'))
      map.setAttribute('aria-label',t('map'))
      for (const b of bar.querySelectorAll('button')) {
        b.title=t(b.dataset.name)
        b.setAttribute('aria-label',b.title)
      }
      cards.replaceChildren()
      list.forEach(createCard)
      list.forEach(n=>{ n.h=n.el.offsetHeight || 98; resize.observe(n.el) })
      positions(list,index,columns(width()),DX)
      // Keep user positions. If a small patch adds a statement next to a
      // manually placed card, try nearby free slots instead of moving the card.
      const originalNodes = new Map(data.nodes.map(n => [n.id, n]))
      const assigned = []
      const additions = []
      for (const n of list) {
        const original = originalNodes.get(n.id)
        const saved = Number.isFinite(original.x) && Number.isFinite(original.y)
        n.fixed=saved
        if (saved) {
          n.x=original.x
          n.y=original.y
          assigned.push(n)
        } else additions.push(n)
      }
      if (assigned.length) {
        for (const n of additions) {
          const overlaps = () => assigned.some(a => Math.abs(a.x-n.x)<W+18 &&
            a.y+a.h+30>n.y && n.y+n.h+30>a.y)
          for (let attempt=1; overlaps(); attempt++) {
            n.x=n.ax + (attempt%2 ? 1 : -1)*Math.ceil(attempt/2)*DX
          }
          assigned.push(n)
        }
      }
      highlight(data.selected || [])
      if (fresh) {
        const v=data.view
        if (v && [v.x,v.y,v.k].every(Number.isFinite) && v.k>0) {
          view={...v}
          fitting=false
          transform()
        } else fit(false)
      } else if (fitting && additions.length) fit(false)
      if (activeID) index.get(activeID)?.el.focus({preventScroll:true})
      initialized=true
      prevWidth=width()
      prevHeight=height()
    }

    function local(e) {
      const rect=root.getBoundingClientRect()
      return {x:e.clientX-rect.left,y:e.clientY-rect.top}
    }
    function worldPoint(p) { return {x:(p.x-view.x)/view.k,y:(p.y-view.y)/view.k} }
    function pair() {
      const [a,b] = pointers.values()
      return {x:(a.x+b.x)/2, y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
    }
    function panMap(e) {
      const rect=map.getBoundingClientRect()
      const {k,dx,dy}=overview
      fitting=false
      center(((e.clientX-rect.left)*116/rect.width-dx)/k,
        ((e.clientY-rect.top)*76/rect.height-dy)/k,view.k)
    }
    function stop(cancel) {
      if (!drag) return
      const {kind,nodes,ghost,target} = drag
      box.hidden=true
      root.classList.remove('pfc-grab')
      root.classList.toggle('pfc-connect',boxing)
      target?.classList.remove('pfc-target')
      ghost?.remove()
      drag=null
      if (cancel && kind==='move' && nodes) {
        for (const [n,x,y] of nodes) { n.x=x; n.y=y }
        draw()
      }
    }
    on(root,'pointerdown',e=>{
      if (bar.contains(e.target) || e.button>1) return
      const scroll=e.target.closest('.pfc-math')
      if (scroll && scroll.scrollWidth>scroll.clientWidth &&
        e.clientY > scroll.getBoundingClientRect().bottom-9) return
      const p=local(e)
      pointers.set(e.pointerId,p)
      root.setPointerCapture(e.pointerId)
      e.preventDefault()
      root.focus({preventScroll:true})
      if (pointers.size===2) {
        stop(true)
        const start=pair()
        drag={kind:'pinch',start,center:worldPoint(start),k:view.k}
        return
      }
      if (pointers.size>2) return
      const card=e.target.closest('.pfc-node')
      const multi = e.shiftKey || e.ctrlKey || e.metaKey
      const id=card?.dataset.id
      drag={id,start:p,multi,pointer:e.pointerId}
      if (map.contains(e.target)) {
        drag.kind='map'
        panMap(e)
      } else if (space || e.button===1) {
        drag.kind='pan'
      } else if (card && e.target.closest('.pfc-port')) {
        drag.kind='connect'
        drag.ghost=svg('path',edges,{fill:'none',stroke:'var(--pf-blue)','stroke-width':2,'stroke-dasharray':'5 4'})
        root.classList.add('pfc-connect')
      } else if (card) {
        drag.kind='move'
        const group=selected.has(id)?selected:new Set([id])
        drag.nodes=list.filter(n=>group.has(n.id)).map(n=>[n,n.x,n.y])
      } else drag.kind=multi || boxing ? 'box' : 'pan'
      if (drag.kind==='pan') drag.origin={...view}
    })
    on(root,'pointermove',e=>{
      if (!drag || !pointers.has(e.pointerId)) return
      const p=local(e)
      pointers.set(e.pointerId,p)
      const d=drag
      if (d.kind==='pinch' && pointers.size>1) {
        const point=pair(), k=Math.min(2.8,Math.max(.006,d.k*point.d/d.start.d))
        view={x:point.x-d.center.x*k,y:point.y-d.center.y*k,k}
        fitting=false
        transform()
        return
      }
      const dx=p.x-d.start.x, dy=p.y-d.start.y
      if (!d.moved && Math.hypot(dx,dy) < 4) return
      d.moved=true
      if (d.kind==='map') panMap(e)
      if (d.kind==='pan') {
        root.classList.add('pfc-grab')
        fitting=false
        view.x=d.origin.x+dx
        view.y=d.origin.y+dy
        transform()
      } else if (d.kind==='box') {
        box.hidden=false
        Object.assign(box.style,{left:Math.min(p.x,d.start.x)+'px',top:Math.min(p.y,d.start.y)+'px',
          width:Math.abs(dx)+'px',height:Math.abs(dy)+'px'})
      } else if (d.kind==='move') {
        root.classList.add('pfc-grab')
        for (const [n,x,y] of d.nodes) { n.x=x+dx/view.k; n.y=y+dy/view.k }
        draw()
      } else if (d.kind==='connect') {
        const n=index.get(d.id)
        if (!n) return
        const end=worldPoint(p), x=n.x+W/2, y=n.y+n.h
        d.ghost.setAttribute('d','M'+x+' '+y+'Q'+x+' '+(y+40)+' '+end.x+' '+end.y)
        d.target?.classList.remove('pfc-target')
        d.target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.pfc-node')
        if (d.target?.dataset.id !== d.id) d.target?.classList.add('pfc-target')
      }
    })
    function tap(id,multi) {
      if (!multi && lastClick?.id===id && performance.now()-lastClick.at<420) {
        lastClick=null
        callbacks.edit?.(id)
        return
      }
      lastClick={id,at:performance.now()}
      choose(!multi ? [id] : selected.has(id) ? [...selected].filter(s=>s!==id) : [...selected,id])
    }
    function finish(e) {
      if (!pointers.delete(e.pointerId) || !drag) return
      const d=drag
      const cancelled=e.type!=='pointerup'
      const target=d.target?.dataset.id
      stop(cancelled)
      if (cancelled) return
      if (d.kind==='pinch' || d.kind==='map') remember()
      if (d.kind==='pan') {
        if (d.moved) remember()
        else if (!space && e.button===0) choose([])
      }
      if (d.kind==='move') {
        if (d.moved) {
          fitting=false
          move()
          if (!selected.has(d.id)) choose([d.id])
        } else tap(d.id,d.multi)
      }
      if (d.kind==='box') {
        const a=worldPoint(d.start), b=worldPoint(local(e))
        const hits=list.filter(n=>n.x+W>=Math.min(a.x,b.x) && n.x<=Math.max(a.x,b.x) &&
          n.y+n.h>=Math.min(a.y,b.y) && n.y<=Math.max(a.y,b.y))
        choose(hits.map(n=>n.id))
      }
      if (d.kind==='connect' && target && d.id!==target) callbacks.connect?.(d.id,target)
    }
    on(root,'pointerup',finish)
    on(root,'pointercancel',finish)
    on(root,'lostpointercapture',finish)
    on(root,'wheel',e=>{
      if (bar.contains(e.target)) return
      const el=e.target.closest('.pfc-math')
      if (el && el.scrollWidth>el.clientWidth && (e.shiftKey || Math.abs(e.deltaX)>Math.abs(e.deltaY))) return
      e.preventDefault()
      if (drag) return
      const p=local(e)
      const amount=e.deltaY*(e.deltaMode ? 16 : 1)
      zoom(Math.exp(-Math.max(-240, Math.min(240,amount)) * .0017),p.x,p.y)
    },{passive:false})
    on(window,'keydown',e=>{
      if (e.target.closest?.('textarea, input, button, select, [contenteditable], math-field, dialog')) return
      if (e.code==='Space') {
        if (root.matches(':hover') || root.contains(e.target)) e.preventDefault()
        space=true
      }
      if (e.key==='Escape') {
        if (boxing) mode.click()
        stop(true)
        pointers.clear()
      }
      if (!root.contains(e.target)) return
      const id=e.target.closest('.pfc-node')?.dataset.id
      if (id && e.key==='Enter') {
        e.preventDefault()
        if (selected.has(id)) callbacks.edit?.(id)
        else choose([id])
      }
      if (e.key==='+' || e.key==='-') zoom(e.key==='+'?1.2:1/1.2)
    })
    on(window,'keyup',e=>{if(e.code==='Space') space=false})
    on(window,'blur',()=>{space=false; stop(true); pointers.clear()})
    const resize=new ResizeObserver(entries=>{
      if (!initialized || !width() || !height()) return
      // Font loading can reflow titles and tall formulae after first paint.
      let reflow=false
      for (const {target} of entries) {
        const n=index.get(target.dataset.id)
        if (n && n.el===target && n.h!==target.offsetHeight) {
          n.h=target.offsetHeight
          reflow=true
        }
      }
      if (!reflow && width()===prevWidth && height()===prevHeight) return
      const reorder=fitting && columns(width())!==columns(prevWidth)
      if (reflow || reorder) {
        if (!drag && !list.some(n=>n.fixed)) positions(list,index,columns(width()),DX)
        draw()
      }
      if (fitting) {
        fit(false)
      }
      else {
        if (prevWidth && prevHeight) {
          view.x+=(width()-prevWidth)/2
          view.y+=(height()-prevHeight)/2
        }
        transform()
      }
      prevWidth=width()
      prevHeight=height()
    })
    resize.observe(root)
    function destroy() {
      clearTimeout(wait)
      controller.abort()
      resize.disconnect()
      root.remove()
    }
    return {render,fit,focus,zoom,layout,destroy}
  }
})()

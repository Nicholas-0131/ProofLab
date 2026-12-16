/* Diagrams drawn directly from their parameterizations, without remote assets. */
(function() {
  const paths={
    tree:'M9 3h6v5H9z M3 16h6v5H3z M15 16h6v5h-6z M12 8v4M6 16v-4h12v4',
    guide:'M4 15l-1 6 6-1L21 8l-5-5z M13 6l5 5 M16 20h5',
    library:'M3 4v16M7 4v16M11 4v16M15 5l5 15',
    prefs:'M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9 M10 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M12 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    arrow:'M4 12h16m-6-6 6 6-6 6',out:'M5 19 19 5M6 5h13v13',
    import:'M12 16V3m-5 5 5-5 5 5M3 15v5h18v-5',export:'M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5',
    add:'M12 4v16M4 12h16',close:'M5 5l14 14M19 5 5 19',back:'M20 12H4m6-6-6 6 6 6',
    check:'M4 12l5 5L20 6',undo:'M4 5v6h6M4 11l4-4a8 8 0 1 1 1 12',redo:'M20 5v6h-6m6 0-4-4a8 8 0 1 0-1 12',
    edit:'M4 15v5h5L21 8l-5-5z M13 6l5 5',remove:'M3 6h18M5 6l1 15h12l1-15M9 6V3h6v3M10 10v7m4-7v7',
    copy:'M8 8h12v13H8z M4 16V3h11',left:'M2 4h20v16H2zM9 4v16',right:'M2 4h20v16H2zM15 4v16',
    hint:'M9 17c0-4-4-3-4-8a7 7 0 1 1 14 0c0 5-4 4-4 8z M9 21h6',
    manual:'M3 4h18v13H9l-6 4zM7 9h10M7 13h6',down:'M5 9l7 7 7-7',tips:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M9 9a3 3 0 1 1 4 3l-1 1v1m0 3v.1',
    diagram:'M4 12h16M12 4v16M4 4h16v16H4z',offline:'M3 4h18v13H3zM8 21h8M12 17v4M8 10l3 3 5-5'
  }
  function icon(name) {
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`
  }
  const mark=`<svg aria-hidden="true" viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linejoin="round"><path d="M22 4 4 22l18 18 18-18zM4 22h36L22 4v36"/><g fill="var(--paper)"><circle cx="22" cy="5" r="3.5"/><circle cx="5" cy="22" r="3.5"/><circle cx="39" cy="22" r="3.5"/><circle cx="22" cy="39" r="3.5"/></g><circle cx="22" cy="22" r="4" fill="currentColor"/></svg>`
  const {sin,cos,PI}=Math
  const list=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
  function curve(f,n=36,attrs='') {
    return `<path d="${list(n+1,i=>(i?'L':'M')+f(i/n).map(x=>x.toFixed(2)).join(' '))}" ${attrs}/>`
  }
  function surface() {
    // Saddle patch in oblique projection with two coordinate curves and tangent.
    const map=(u,v)=>[226+146*u-80*v, 185+35*u+64*v-78*u*u+70*v*v+20*u*v]
    const grid=(f,i)=>curve(t=>f(t*2-1,i/13-1),40,
      `stroke-width="${i%4===1?1.15:.72}" opacity="${i%4===1?.78:.53}"`)
    const edge=curve(t=> t<.25?map(8*t-1,-1):t<.5?map(1,8*t-3):t<.75?map(5-t*8,1):map(-1,7-t*8),144,'fill="var(--wash)" stroke-width="1.35"')
    const p=map(.48,-.3)
    return `<svg class="pl-art" viewBox="-28 -10 500 392" fill="none" stroke="currentColor" aria-hidden="true">
      <defs><pattern id="paper-grid" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="9" cy="9" r=".9" fill="currentColor" stroke="none" opacity=".3"/></pattern></defs>
      <rect x="-8" y="0" width="465" height="375" fill="url(#paper-grid)" stroke="none"/>
      <path d="M226 6v356M-5 130l459 110M64 314 391 53" stroke-dasharray="4 4" opacity=".5"/>
      <path d="M220 14l6-9 6 9M447 232l8 8-11 2M378 54l14-2-5 11" opacity=".7"/>
      ${edge}${list(27,i=>grid(map,i))}${list(27,i=>grid((v,u)=>map(u,v),i))}
      <g stroke="var(--inkblue)" stroke-width="2.3">
      ${curve(t=>map(t*2-1,-.3))}${curve(t=>map(.48,t*2-1))}
      <path d="M${p[0]-94} ${p[1]+30}l188 -60m-10 -2 10 2 -7 8" stroke-width="1.7"/>
      <circle cx="${p[0]}" cy="${p[1]}" r="5" stroke="var(--paper)" fill="var(--inkblue)"/>
      </g>
      <g fill="var(--inkblue)" stroke="none" font-family="Cambria,Georgia,serif" font-size="21" font-style="italic">
      <text x="${p[0]+16}" y="${p[1]-19}">p</text><text x="420" y="115">v</text>
      <text x="14" y="182">M</text><text x="90" y="34">γ(t)</text></g></svg>`
  }
  function illustration(id) {
    const diagrams={
      compact:`<path d="M3 43H68M10 49V5" opacity=".42"/><path d="M9 40Q22 41 31 27T64 9" stroke-width="2"/>
        ${list(4,i=>`<circle cx="${16+13*i}" cy="${[39,30,16,10][i]}" r="10" fill="currentColor" fill-opacity=".07" stroke-dasharray="2 2"/>`)}`,
      linear:`<path d="M7 42h58M13 49V4" opacity=".5"/>${list(5,i=>`<path d="M${13+i*9} ${42-i*2}l12-28M${13+i*3} ${42-i*7}l36-8"/>`)}<path d="M13 42 29 5m-7 5 7-5 1 8M13 42l52-12m-6-4 6 4-4 6" stroke-width="2"/>`,
      projective:list(10,j=>curve(t=>{const u=2*t*PI,v=(j-4.5)*1.9;return [35+(23+v*cos(u/2))*cos(u),26+11*sin(u)+v*sin(u/2)+4*sin(2*u)]},70)),
      forms:list(9,i=>curve(t=>[5+t*58,12+i*4+7*sin(t*6+i/4)]))+list(9,i=>curve(t=>[6+i*7+4*sin(t*6+i*.25),8+t*36])),
      lie:list(6,i=>curve(t=>[5+t*58,7+i*7-5*sin(t*6+i*.45)]))+'<path d="M24 40Q30 23 49 8m-8 1 8-1-1 8" stroke-width="2"/>',
      heat:list(9,i=>curve(t=>[6+49*t+i*1.25,43-i*1.35-36*sin(t*PI)*Math.exp(-.25*i)]))
    }
    return `<svg width="70" height="52" viewBox="0 0 70 52" stroke="currentColor" fill="none" stroke-width="1.12" stroke-linecap="round" aria-hidden="true">${diagrams[id]}</svg>`
  }
  window.ProofArt={icon,mark,surface,illustration}
})()

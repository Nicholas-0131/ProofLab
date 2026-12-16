// Read the whole question before assigning any meaning to the name Z.
// Explicit manifold hypotheses take priority over conventional abbreviations.
(function () {
  'use strict'

  function normalize(input) {
    // NFKC would erase the distinction between ℤ and an arbitrary manifold Z.
    return input.normalize('NFC')
      .replace(/[！-～]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xfee0))
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,s=>'^'+s.normalize('NFKC'))
      .replace(/\$|\\[()[\],;! ]|\\(?:left|right|quad|qquad|displaystyle|bigl|bigr)\b/g,'')
      .replace(/\\([_{}^])/g,'$1')
      .replace(/\\(?:mathbb|Bbb)\s*(?:\{\s*([ZNR])\s*\}|([ZNR])\b)/g,(_,a,b)=>({Z:'ℤ',R:'ℝ',N:'ℕ'})[a||b])
      .replace(/\\(?:smallsetminus|setminus|backslash)\b/g,'∖')
      .replace(/\\infty\b/g,'∞')
      .replace(/\\(?:mathrm|text|operatorname|textrm|mathsf|rm)\s*\{([^{}]*)\}/g,'$1')
      .replace(/\\(?:rm|dim)(?![A-Za-z])/g,s=>s==='\\dim'?'dim':'')
      .replace(/\s+/g,'').replace(/[‐‑–—]/g,'-')
      .replace(/(?:[dD]e-?[rR]ham|德拉姆|ド・?ラーム|ド・?ラム)/g,'dR')
      .replace(/_\{(?:\{)?[dD][rR]\}?\}|_[dD][rR]/g,'_dR')
      .replace(/\^\{([0-9]+|n)\}/g,'^$1')
      .replace(/^[,、.:。]+|[.!?。？！]+$/g,'')
  }

  // Mathematical symbols and plain-language spellings for ordinary degree zero.
  const formula=/(?:dR(?:上同调群?|コホモロジー)?H\^0(?:_?dR)?|H(?:\^0_?dR|_dR\^0))\(([^()]+?)\)/
  const words=/(?:第?[0零]阶|第?[0零]次|第?[0零]个|第?[0零]級)dR(?:上同调群?|コホモロジー)/
  function locate(s) {
    let m=s.match(formula)
    if(m)return [s.slice(0,m.index),m[1].replace(/[;,]ℝ$/,''),s.slice(m.index+m[0].length)]
    const natural=s.match(words)
    if(natural) {
      const before=s.slice(0,natural.index)
      m=before.match(/(整数集[Zℤ]?|全体整数|[A-Zℤℕℝ])(?:上的?|的|の)$/)
      if(m)return [before.slice(0,m.index),m[1],s.slice(natural.index+natural[0].length)]
    }
    m=s.match(/(?:the)?(?:zeroth|0th|degree-?0)dRcohomology(?:group)?of([A-Zℤℕℝ])/i)
    if(m)return [s.slice(0,m.index),m[1],s.slice(m.index+m[0].length)]
    return null
  }

  function standard(x) {
    if(/^(?:[ℤZ]|(?:全体)?整数集(?:[ℤZ])?|全体整数|整数全体)$/.test(x))
      return {space:'\\mathbb{Z}',kind:'discrete',implicit:x==='Z'}
    if(/^(?:[ℕN]|自然数集(?:[ℕN])?)$/.test(x))
      return {space:'\\mathbb{N}',kind:'discrete',implicit:x==='N'}
    if(/^[Rℝ][∖\\][Zℤ]$/.test(x))
      return {space:'\\mathbb{R}\\setminus\\mathbb{Z}',kind:'punctured',implicit:x!=='ℝ∖ℤ'}
    const real=/^[Rℝ](?:\^(n|\d{1,4}))?$/.exec(x)
    if(real)return {space:'\\mathbb{R}'+(real[1]?'^{'+real[1]+'}':''),kind:'finite',count:1}
    const sphere=/^S\^(\d{1,4})$/.exec(x)
    if(sphere)return {space:'S^{'+sphere[1]+'}',kind:'finite',count:+sphere[1]===0?2:1}
    if(/^[A-Z]$/.test(x))return {space:x,kind:'unknown'}
    return null
  }

  const digits={零:0,一:1,二:2,两:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10,
    zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10}
  function hypothesis(x,raw) {
    if(!raw)return standard(x)
    const s=raw.replace(/^(?:如果|假设|已知|若|设|令|给定|对于|let|suppose(?:that)?|assume(?:that)?|if|given)/i,'')
      .replace(/(?:とする|としたとき|とすると|のとき|ならば)$/,'')
    if(/^[Zℤ]$/.test(x)&&/^(?:[Zℤ](?:是|为|表示|=|を|は|isthe|bethe)(?:整数集|整数全体|全体整数|ℤ|(?:setof)?integers)|整数集[Zℤ])$/i.test(s))
      return {space:'\\mathbb{Z}',kind:'discrete'}
    if(/^[ℤℕZN]$/.test(x)&&s.startsWith(x)&&/^(?:取离散拓扑|赋予离散拓扑|配备离散拓扑|withthediscretetopology)$/i.test(s.slice(x.length)))
      return standard(x)
    // The assumptions must use exactly the same name as the cohomology group.
    if(!/^[A-Z]$/.test(x)||!s.startsWith(x))return null
    const p=s.slice(1).replace(/^(?:是|为|表示|be|is|を|は|が)/i,'')
      .replace(/^(?:一个|an?)/i,'').replace(/(?:の|な)?(?:光滑|可微|滑らかな|smooth)?(?:流形|多様体|manifold)$/i,'')
    const info={space:x}
    if(!p&&/(?:流形|多様体|manifold)$/i.test(s))return {...info,kind:'unknown'}
    if(/^(?:(?:非空的?)?(?:紧致?的?)?(?:连通|道路连通)的?|(?:コンパクトな?)?連結|(?:non-?empty)?(?:compact)?(?:path-?)?connected)$/i.test(p))
      return {...info,kind:'finite',count:1}
    if(/^(?:紧致?的?|コンパクト|compact)$/i.test(p))return {...info,kind:'compact'}
    if(/^(?:(?:无限|无穷|可数无限|可数无穷)的?离散(?:集|空间)?|(?:countably)?infinitediscrete(?:set|space)?|無限(?:の)?離散(?:集合|空間)?)$/i.test(p))
      return {...info,kind:'discrete'}
    const q=p.replace(/^(?:(?:光滑|可微|滑らかな|smooth)?(?:流形|多様体|manifold)(?:且|并且|で)?)/i,'')
      .replace(/^(?:具有|拥有|有|存在|恰有|恰好有|只有|with|has|having|の)?(?:恰好|exactly)?/i,'')
      .replace(/(?:个)?(?:连通(?:分支|分量|分枝|成分|部分)|(?:connected)?components?|(?:個の)?連結成分)(?:的|を持つ|がある|をもつ)?$/i,'')
    if(!/(?:连通|components?|連結成分)/i.test(p))return null
    if(/^(?:(?:无穷|无限)(?:多)?|∞|infinitelymany|無限(?:個)?)$/i.test(q))
      return {...info,kind:'infinite'}
    const n=/^\d{1,5}$/.test(q)?Number(q):digits[q.toLowerCase()]
    if(Number.isInteger(n))return {...info,kind:'finite',count:n}
    return null
  }

  function readGoal(raw) {
    const s=raw.replace(/(?:である)?(?:こと)?を(?:証明せよ|示せ|証明してください|示してください|求めよ|計算せよ)$/,'')
      .replace(/[吗呢]$/,'')
      .replace(/^(?:的?维(?:数|度)|の次元|hasdimension)/i,'')
      .replace(/^(?:=|是|为|等于|是否为|是否是|是一个|は|が|is|has)/i,'')
      .replace(/^(?:一个|an?)/i,'')
      .replace(/(?:实?向量空间|实?线性空间|ベクトル空間|(?:real)?vectorspace|である)?$/i,'')
      .replace(/的$/,'')
    if((!s&&/^(?:的?维(?:数|度)|の次元)?(?:を(?:求めよ|計算せよ))?$/.test(raw))||/^(?:多少|何|いくつ|何次元)$/.test(s))return {goal:'compute'}
    if(/^(?:(?:无穷|无限)维?|∞|infinity|infinite(?:-?dimensional|dimension)?|無限(?:次元)?)$/i.test(s))return {goal:'infinite'}
    if(/^(?:有限(?:维|次元)?|finite(?:-?dimensional|dimension)?)$/i.test(s))return {goal:'finite'}
    const n=s.match(/^(\d{1,5}|[零一二两三四五六七八九十]|one|two|three)(?:维|次元|-?dimensional)?$/i)
    if(n)return {goal:'dimension',dimension:digits[n[1].toLowerCase()]??Number(n[1])}
    return null
  }

  window.readDeRham=function(input) {
    if(typeof input!=='string'||input.length>800)return null
    const parts=locate(normalize(input))
    if(!parts)return null
    const [before,x,after]=parts
    if(/\d[.,]\d/.test(before))return null
    const suffix=after.match(/^(.*?)[,;。](?:其中|这里|where|ただし)?(.+)$/i)
    const goal=readGoal((suffix?suffix[1]:after).replace(/(?:的证明|の証明)$/,''))
    if(!goal)return null
    const prefix=before.replace(/[,、。.:;]+/g,'')
      .replace(/(?:dim(?:_\{?ℝ\}?)?|(?:the)?dimensionof)$/i,'')
      .replace(/(?:请(?:你|帮我)?|试|如何|怎么|怎样|能否|帮我)?(?:证明(?:一下)?|求证|说明|解释|求解?|计算|给出|解决(?:一个)?|为什么|为何)$|(?:please)?(?:prove|show|explain|compute|find|calculate|determine|whyis|why|whatis)(?:that|why)?$/i,'')
      .replace(/(?:那么|则|then)$/i,'')
    if(suffix&&prefix)return null
    const data=hypothesis(x,suffix?suffix[2]:prefix)
    if(!data)return null
    return {count:null,implicit:false,...data,...goal}
  }
})()

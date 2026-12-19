// Translate only the prose of a completed proof. A field becomes a tuple
// [zh, en, ja] once translated. null is missing, never a machine translation.
(function(){
  'use strict'
  const C=window.ProofCore
  const languages=['zh','en','ja']
  const invalid=()=>{throw Error('aiFormat')}
  function infer(text,fallback){
    const prose=C.parts(text).filter((_,i)=>i%2===0).join(' ')
    if(/[\u3041-\u3096\u30a1-\u30fa]/u.test(prose))return 'ja'
    if(/\p{Script=Han}/u.test(prose))return fallback==='ja'&&!/[的证明设对]/.test(prose)?'ja':'zh'
    if(/[A-Za-z]{3,}/.test(prose))return 'en'
    return fallback
  }
  function language(project){
    if(languages.includes(project.proofLanguage))return project.proofLanguage
    const sample=project.tree.nodes.flatMap(n=>[n.text,n.title,n.detail])
      .filter(s=>typeof s==='string'&&s).join('\n')
    return infer(sample,'zh')
  }
  function tuple(value,lang){
    return languages.map(l=>l===lang?value:null)
  }
  function fields(p){
    const out=[]
    function add(item,keys){
      for(const k of keys)if(item?.[k])out.push([item,k])
    }
    add(p,['title','subject','problem'])
    for(const n of p.tree.nodes)add(n,['title','text','detail'])
    add(p.repair,['message','explanation'])
    add(p.repair?.correction,['change','statement'])
    return out
  }
  function key(p){
    return JSON.stringify(fields(p).map(([item,k])=>[item.id,k,item[k]]))
  }

  // Cut at sentence boundaries where possible. A single placeholder is
  // indivisible and numbering starts at zero in each independent line.
  function chunks(source){
    const values=[]
    const slot=s=>'[[M'+(values.push(s)-1)+']]'
    const masked=C.parts(source).map((part,i)=>i%2?slot(part):
      part.replace(/\[\[\s*M\d*\]\]|\[\[\s*M|\\[a-zA-Z]*|\$|\d+(?:[.,]\d+)*/gi,slot)).join('')
    const chunks=[]
    let tail=masked
    while(tail.length){
      let end=tail.length
      if(end>3800){
        const head=tail.slice(0,3800)
        const marks=[...head.matchAll(/[。！？!?；;\n]|\.\s|\s/g)]
        const last=marks.at(-1)
        end=last?.index>1900?last.index+last[0].length:3800
        const split=tail.lastIndexOf('[[M',end-1)
        if(split>=0&&tail.indexOf(']]',split)+2>end)end=split
        if(/[\uD800-\uDBFF]/.test(tail[end-1]))end--
      }
      if(!end)invalid()
      const slots=[]
      const raw=tail.slice(0,end).replace(/\[\[M(\d+)\]\]/g,(_,id)=>'[[M'+(slots.push(values[Number(id)])-1)+']]')
      tail=tail.slice(end)
      const line=raw.trim()
      const prefix=raw.slice(0,raw.length-raw.trimStart().length)
      const suffix=raw.slice(raw.trimEnd().length)
      const translate=/\p{L}/u.test(line.replace(/\[\[M\d+\]\]/g,''))
      chunks.push({line:translate?line:null,restore(result){
        if(!translate)result=raw
        if(typeof result!=='string'||!result.trim()&&translate||/[\\$]/.test(result))invalid()
        let seen=0
        const prose=result.replace(/\[\[M(\d+)\]\]/g,(_,n)=>{
          if(String(seen++)!==n)invalid()
          return ''
        })
        if(seen!==slots.length||/\[\[\s*M/i.test(prose))invalid()
        // A Japanese copula can disappear in a translation of a bare equation.
        if(translate&&!/\p{L}/u.test(prose)&&!/^\[\[M0\]\]\s*(である|です)[。.]?$/.test(line))invalid()
        const restored=result.replace(/\[\[M(\d+)\]\]/g,(_,i)=>slots[i])
        return translate?prefix+restored+suffix:restored
      }})
    }
    return chunks
  }
  function plan(project,target){
    const origin=language(project),index=languages.indexOf(target)
    const all=fields(project),changes=[],unique=new Map()
    for(const [i,[obj,k]] of all.entries()){
      const value=obj[k]
      if(Array.isArray(value)&&value[index]!=null)continue
      const from=Array.isArray(value)?(value[languages.indexOf(origin)]?origin:languages[value.findIndex(Boolean)]):
        obj===project&&k==='problem'?infer(value,origin):origin
      if(from===target)continue
      const source=Array.isArray(value)?value[languages.indexOf(from)]:value
      if(!source)continue
      const parts=chunks(source)
      if(!parts.some(part=>part.line))continue
      for(const part of parts)if(part.line&&!unique.has(part.line))unique.set(part.line,unique.size)
      changes.push({i,parts,values:Array.isArray(value)?value.slice():tuple(source,from)})
    }
    const batches=[]
    let size=0
    for(const line of unique.keys()){
      if(!batches.length||batches.at(-1).length===100||size+line.length>7000){
        batches.push([]);size=0
      }
      batches.at(-1).push(line)
      size+=line.length
    }
    const before=key(project)
    return {batches,before,apply(outputs){
      // Never merge a stale result into a renamed/edited proof. Re-read
      // references since moving a card can clone nodes during translation.
      if(key(project)!==before||outputs.length!==unique.size)invalid()
      const live=fields(project)
      for(const {parts,values} of changes){
        const text=parts.map(part=>part.restore(outputs[unique.get(part.line)])).join('')
        if(!text.trim()||text.length>16000)invalid()
        values[index]=text
      }
      for(const {i,values} of changes){
        const [item,k]=live[i]
        item[k]=values
      }
      project.proofLanguage=origin
    }}
  }
  window.ProofTranslation={plan,language,tuple,key}
})()

// One user-selected image. All preparation and previewing happen in the browser.
(function(){
  'use strict'
  const labels={
    upload:'上传图片|Upload image|画像を追加',
    gallery:'从相册选择|Photos|写真を選択',
    camera:'拍照|Camera|撮影',
    replace:'更换图片|Replace|写真を変更',
    remove:'移除图片|Remove image|画像を削除',
    edit:'裁剪与遮盖|Crop & redact|切り抜き・目隠し',
    crop:'裁剪|Crop|切り抜き',
    mask:'涂黑遮盖|Black out|黒塗り',
    undo:'撤销|Undo|元に戻す',
    cancel:'取消|Cancel|キャンセル',
    apply:'应用修改|Apply changes|変更を適用',
    cropTip:'在图片上拖出方框，保留框内的题目。|Drag a rectangle around the part you want to keep.|画像上で残したい範囲をドラッグしてください。',
    maskTip:'拖出方框，涂黑姓名、学号等信息。可多次遮盖。|Drag over names, ID numbers or other details to cover them. Repeat for more areas.|名前や学籍番号など、隠したい部分をドラッグしてください。何度でも塗れます。',
    localEdit:'在本机编辑。请检查遮盖范围，提交时只发送确认后的图片和题目信息。|Edits stay on this device. Check each covered area. Submitting sends the edited image and problem details.|この端末で編集します。隠した範囲を確認してください。送信するのは編集後の画像と問題の情報だけです。',
    edited:'图片已在本机修改。请检查预览，提交时只会发送这张图和题目信息。|Image edited locally. Check the preview. Only this image and the problem details will be sent when you submit.|この端末で編集しました。プレビューを確認してください。送信するのはこの画像と問題の情報だけです。',
    hint:'也可以拖入图片，或在题目框粘贴|Or drop an image here or paste into the problem box|ドラッグや問題欄への貼り付けもできます',
    preparing:'正在处理图片…|Preparing image…|画像を準備しています…',
    preview:'题目图片预览|Problem image preview|問題の画像プレビュー',
    zoom:'放大预览|Enlarge preview|拡大表示',
    shrink:'缩小预览|Reduce preview|縮小表示',
    selected:'提交时仅发送所选图片和题目信息，用于识别和解答。请避开个人信息。|When you submit, only the selected image and problem details are sent for recognition and solving. Omit personal information.|送信すると、選んだ画像と問題の情報だけが読み取りと解答のために送られます。個人情報は含めないでください。',
    one:'一次只能选择一张题目图片。|Choose one problem image at a time.|画像は一度に1枚選んでください。',
    large:'图片过大，请裁剪到题目区域后重试。|The image is too large. Crop it to the problem and try again.|画像が大きすぎます。問題の部分だけに切り取ってください。',
    invalid:'无法读取这张图片，请尝试截图或使用 JPG、PNG 图片。|Could not read this image. Try a screenshot, JPG or PNG.|この画像は読み込めません。スクリーンショット、JPG、PNG をお試しください。'
  }
  const icons={
    image:'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z M3 17l5-5 5 5 4-4 4 4 M16 8a1.5 1.5 0 1 0 0 3 1.5 1.5 0 1 0 0-3',
    camera:'M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    close:'M6 6l12 12M6 18 18 6',
    edit:'M6 3v13a2 2 0 0 0 2 2h13M3 6h13a2 2 0 0 1 2 2v13',
    zoom:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
    shrink:'M10 4v6H4m16 0h-6V4m0 16v-6h6M4 14h6v6'
  }
  const icon=k=>'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+icons[k]+'"/></svg>'

  function loadImage(file,signal){
    return new Promise((resolve,reject)=>{
      const img=new Image(),url=URL.createObjectURL(file)
      function finish(ok){
        signal.removeEventListener('abort',cancel)
        img.onload=img.onerror=null
        URL.revokeObjectURL(url)
        if(ok)resolve(img)
        else{img.removeAttribute('src');reject(Error('invalid'))}
      }
      function cancel(){finish(false)}
      signal.addEventListener('abort',cancel,{once:true})
      img.onload=()=>finish(true)
      img.onerror=cancel
      img.src=url
    })
  }
  function readJPEG(blob){
    return new Promise((resolve,reject)=>{
      const reader=new FileReader()
      reader.onload=()=>resolve(reader.result)
      reader.onerror=reader.onabort=()=>reject(Error('invalid'))
      reader.readAsDataURL(blob)
    })
  }
  async function prepare(file,signal){
    if(!file.size||file.type==='image/svg+xml'||(file.type&&!file.type.startsWith('image/')))throw Error('invalid')
    if(file.size>32*1024*1024)throw Error('large')
    // Native image loading observes EXIF orientation. Re-encoding the pixels
    // removes the original metadata, including GPS tags, and flattens alpha.
    const img=await loadImage(file,signal)
    const w=img.naturalWidth,h=img.naturalHeight
    try{
      if(!w||!h)throw Error('invalid')
      if(w*h>64000000)throw Error('large')
      return await encode(img,w,h,signal)
    }finally{img.removeAttribute('src')}
  }
  async function encode(img,w,h,signal){
    const canvas=document.createElement('canvas')
    canvas.width=0
    const ctx=canvas.getContext('2d',{alpha:false})
    try{
      // Keep fine text crisp. Reduce resolution only if lowering the quality
      // of the full-size preview is insufficient for the photo endpoint.
      for(const [edge,quality] of [[2048,.93],[2048,.82],[1640,.82],[1280,.78],[960,.74]]){
        if(signal.aborted)return
        const scale=Math.min(1,edge/Math.max(w,h))
        const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale))
        if(width!==canvas.width||height!==canvas.height){
          canvas.width=width
          canvas.height=height
          ctx.fillStyle='#fff'
          ctx.fillRect(0,0,width,height)
          ctx.imageSmoothingQuality='high'
          ctx.drawImage(img,0,0,width,height)
        }
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality))
        if(!blob||blob.type!=='image/jpeg')throw Error('invalid')
        if(blob.size<=1024*1024)return readJPEG(blob)
      }
      throw Error('large')
    }finally{
      canvas.width=canvas.height=0
    }
  }

  // Edit a local, metadata-free source. Rectangles are in source pixels, so
  // repeated crops, undo and reopening do not compound JPEG losses.
  function editImage(source,previous,t,finish){
    const dialog=document.createElement('dialog')
    dialog.className='pl pp-editor'
    dialog.setAttribute('aria-labelledby','pp-title')
    const button=(key,style='')=>`<button type="button" data-edit="${key}" class="pl-btn ${style}">${t(key)}</button>`
    dialog.innerHTML=`<div class="pl-bar"><h2 id="pp-title">${t('edit')}</h2><small dir="ltr"></small></div>
      <div class="pp-modes">${button('crop')}${button('mask')}${button('undo','quiet')}</div>
      <p id="pp-tip" aria-live="polite"></p>
      <div class="pp-stage"><canvas aria-label="${t('preview')}" aria-describedby="pp-tip"></canvas></div>
      <p class="pl-muted">${t('localEdit')}</p>
      <div class="pl-actions">${button('cancel','quiet')}${button('apply','primary')}</div>`
    document.body.append(dialog)
    const get=key=>dialog.querySelector('[data-edit="'+key+'"]')
    const canvas=dialog.querySelector('canvas'),ctx=canvas.getContext('2d',{alpha:false})
    const hint=dialog.querySelector('#pp-tip')
    const original=new Image(),job=new AbortController(),steps=previous.slice()
    let mode='crop',crop,drag,encoding=false
    function close(result){
      if(job.signal.aborted)return
      job.abort()
      if(dialog.open)dialog.close()
      dialog.remove()
      original.removeAttribute('src')
      canvas.width=canvas.height=0
      if(result)finish(result)
    }
    function cancel(){close({})}
    function paint(selection){
      const {x,y,w,h}=crop
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      ctx.drawImage(original,x,y,w,h,0,0,w,h)
      ctx.fillStyle='#000'
      for(const r of steps)if(r.mode==='mask')ctx.fillRect(r.x-x,r.y-y,r.w,r.h)
      if(!selection)return
      const r=selection
      if(mode==='mask')ctx.fillRect(r.x-x,r.y-y,r.w,r.h)
      else {
        ctx.fillStyle='rgba(12,20,36,.58)'
        ctx.beginPath()
        ctx.rect(0,0,w,h)
        ctx.rect(r.x-x,r.y-y,r.w,r.h)
        ctx.fill('evenodd')
        ctx.strokeStyle='#2274e4'
        ctx.lineWidth=2*w/Math.max(1,canvas.clientWidth)
        ctx.strokeRect(r.x-x,r.y-y,r.w,r.h)
      }
    }
    function refresh(){
      const dirty=steps.length!==previous.length||steps.at(-1)!==previous.at(-1)
      for(const key of ['crop','mask']){
        get(key).disabled=encoding||!!drag
        get(key).setAttribute('aria-pressed',String(mode===key))
      }
      get('undo').disabled=encoding||!!drag||!steps.length
      get('apply').disabled=encoding||!!drag||!dirty
      hint.textContent=t(encoding?'preparing':mode+'Tip')
      if(!original.naturalWidth)return
      crop=steps.findLast(r=>r.mode==='crop')||{x:0,y:0,w:original.naturalWidth,h:original.naturalHeight}
      dialog.querySelector('small').textContent=crop.w+' × '+crop.h
      paint()
    }
    function point(event){
      const box=canvas.getBoundingClientRect()
      const clamp=n=>Math.max(0,Math.min(n,1))
      return {x:crop.x+clamp((event.clientX-box.left)/box.width)*crop.w,
        y:crop.y+clamp((event.clientY-box.top)/box.height)*crop.h}
    }
    function rectangle(event){
      const end=point(event)
      const x=Math.floor(Math.min(drag.x,end.x)),y=Math.floor(Math.min(drag.y,end.y))
      return {mode,x,y,w:Math.ceil(Math.max(drag.x,end.x))-x,h:Math.ceil(Math.max(drag.y,end.y))-y}
    }
    canvas.onpointerdown=event=>{
      if(!crop||encoding||drag||event.button!==0)return
      event.preventDefault()
      canvas.setPointerCapture(event.pointerId)
      drag={...point(event),id:event.pointerId}
      refresh()
    }
    canvas.onpointermove=event=>{
      if(drag?.id===event.pointerId)paint(rectangle(event))
    }
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=event=>{
      if(drag?.id!==event.pointerId)return
      if(event.type==='pointerup'){
        const r=rectangle(event)
        if(r.w>=2&&r.h>=2)steps.push(r)
      }
      drag=null
      refresh()
    }
    for(const key of ['crop','mask'])get(key).onclick=()=>{mode=key;refresh()}
    get('undo').onclick=()=>{steps.pop();refresh()}
    get('cancel').onclick=cancel
    dialog.oncancel=event=>{event.preventDefault();cancel()}
    dialog.onkeydown=event=>{
      event.stopPropagation()
      if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'){
        event.preventDefault()
        get('undo').click()
      }
    }
    get('apply').onclick=async()=>{
      encoding=true
      refresh()
      try{
        // Encode the composited pixels. A CSS overlay or crop metadata would
        // still leak the original image to the recognition endpoint.
        const result=steps.length?await encode(canvas,crop.w,crop.h,job.signal):source
        if(!job.signal.aborted)close({image:result,steps})
      }catch{
        if(job.signal.aborted)return
        encoding=false
        refresh()
        hint.textContent=t('invalid')
      }
    }
    original.onload=refresh
    original.onerror=()=>close({error:'invalid'})
    original.src=source
    dialog.showModal()
    refresh()
    return ()=>close()
  }

  function mount({container,editor,lang,onChange}){
    const index=Math.max(0,['zh','en','ja'].indexOf(lang))
    const t=k=>labels[k].split('|')[index]
    const entry=editor.closest('.pl-entry')||container
    const listeners=new AbortController()
    const listen=(el,event,action)=>el.addEventListener(event,action,{signal:listeners.signal})
    let enabled=false,job=null,image='',busy=false,original='',edits=[],stopEditor
    container.hidden=true
    container.innerHTML=
      '<input hidden type="file" id="pl-photo-file" accept="image/*">'+
      '<input hidden type="file" id="pl-photo-camera" accept="image/*" capture="environment">'+
      '<div class="pp-tools">'+
        '<button type="button" class="pl-btn" data-photo="choose">'+icon('image')+
          '<span class="pp-desktop">'+t('upload')+'</span><span class="pp-handheld">'+t('gallery')+'</span></button>'+
        '<button type="button" class="pl-btn pp-handheld" data-photo="camera">'+icon('camera')+t('camera')+'</button>'+
        '<button type="button" class="pl-btn" data-photo="edit" hidden>'+icon('edit')+t('edit')+'</button>'+
        '<span class="pp-hint pl-muted pp-desktop">'+t('hint')+'</span>'+
        '<button type="button" class="pl-btn square quiet" data-photo="remove" hidden aria-label="'+t('remove')+'" title="'+t('remove')+'">'+icon('close')+'</button>'+
      '</div>'+
      '<button type="button" hidden data-photo="zoom" aria-expanded="false">'+
        '<img id="pl-photo-preview" alt="'+t('preview')+'"><span></span></button>'+
      '<p id="pl-photo-status" role="status" aria-live="polite" class="pl-muted"></p>'
    const find=s=>container.querySelector(s)
    const choose=find('[data-photo=choose]'),remove=find('[data-photo=remove]')
    const edit=find('[data-photo=edit]')
    const zoom=find('[data-photo=zoom]'),preview=find('#pl-photo-preview')
    const status=find('#pl-photo-status')
    function enlarge(value){
      const key=value?'shrink':'zoom'
      zoom.setAttribute('aria-expanded',String(value))
      zoom.setAttribute('aria-label',t(key))
      zoom.title=t(key)
      zoom.querySelector('span').innerHTML=icon(key)
    }
    listen(zoom,'click',()=>enlarge(zoom.getAttribute('aria-expanded')!=='true'))
    function update(src='',pending=false,error=''){
      const changed=src!==image||pending!==busy
      image=src
      busy=pending
      choose.querySelector('.pp-desktop').textContent=t(image?'replace':'upload')
      choose.querySelector('.pp-handheld').textContent=t(image?'replace':'gallery')
      find('.pp-hint').hidden=!!image||busy
      remove.hidden=!image&&!busy
      edit.hidden=!image||busy
      zoom.hidden=!image
      if(image){preview.src=image;enlarge(false)}
      else preview.removeAttribute('src')
      status.classList.toggle('pp-error',!!error)
      status.textContent=error?t(error):busy?t('preparing'):image?t(edits.length?'edited':'selected'):''
      if(changed)onChange({image:busy?'':image,busy})
    }
    function discardEdits(){
      stopEditor?.()
      stopEditor=null
      original=''
      edits=[]
    }
    function clear(){
      job?.abort()
      job=null
      discardEdits()
      update()
    }
    listen(edit,'click',()=>{
      if(!enabled||busy||!image)return
      update(image,true)
      stopEditor=editImage(original,edits,t,result=>{
        stopEditor=null
        if(result.steps)edits=result.steps
        update(result.image||image,false,result.error)
        edit.focus()
      })
    })
    async function select(files){
      if(!enabled||!files.length)return
      job?.abort()
      discardEdits()
      if(files.length!==1)return update('',false,'one')
      const task=job=new AbortController()
      update('',true)
      let result,error
      try{result=await prepare(files[0],task.signal)}
      catch(e){error=e.message==='large'?'large':'invalid'}
      if(task.signal.aborted)return
      job=null
      original=result||''
      update(result,false,error)
    }
    for(const [button,input] of [[choose,find('#pl-photo-file')],[find('[data-photo=camera]'),find('#pl-photo-camera')]]){
      listen(button,'click',()=>{if(enabled)input.click()})
      listen(input,'change',()=>{
        const files=Array.from(input.files)
        input.value=''
        select(files)
      })
    }
    listen(remove,'click',()=>{clear();choose.focus()})
    listen(editor,'paste',event=>{
      const files=Array.from(event.clipboardData?.files||[]).filter(f=>f.type.startsWith('image/'))
      if(enabled&&files.length){event.preventDefault();select(files)}
    })
    listen(entry,'dragover',event=>{
      if(!enabled||!event.dataTransfer?.types.includes('Files'))return
      event.preventDefault()
      event.dataTransfer.dropEffect='copy'
      entry.classList.add('pp-dropping')
    })
    listen(entry,'dragleave',event=>{
      if(!entry.contains(event.relatedTarget))entry.classList.remove('pp-dropping')
    })
    listen(entry,'drop',event=>{
      entry.classList.remove('pp-dropping')
      if(!enabled||!event.dataTransfer?.files.length)return
      event.preventDefault()
      select(Array.from(event.dataTransfer.files))
    })
    return {
      clear,
      setEnabled(value){
        if(listeners.signal.aborted||!!value===enabled)return
        enabled=!!value
        container.hidden=!enabled
        if(!enabled){entry.classList.remove('pp-dropping');clear()}
      },
      dispose(){
        enabled=false
        listeners.abort()
        job?.abort()
        discardEdits()
        entry.classList.remove('pp-dropping')
        image=''
        preview.removeAttribute('src')
        container.replaceChildren()
      }
    }
  }
  window.ProofPhoto={mount}
})()

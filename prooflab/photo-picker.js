// One user-selected image. All preparation and previewing happen in the browser.
(function(){
  'use strict'
  const labels={
    upload:'上传图片|Upload image|画像を追加',
    gallery:'从相册选择|Photos|写真を選択',
    camera:'拍照|Camera|撮影',
    replace:'更换图片|Replace|写真を変更',
    remove:'移除图片|Remove image|画像を削除',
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
    if(!w||!h)throw Error('invalid')
    if(w*h>64000000)throw Error('large')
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
      img.removeAttribute('src')
    }
  }

  function mount({container,editor,lang,onChange}){
    const index=Math.max(0,['zh','en','ja'].indexOf(lang))
    const t=k=>labels[k].split('|')[index]
    const entry=editor.closest('.pl-entry')||container
    const listeners=new AbortController()
    const listen=(el,event,action)=>el.addEventListener(event,action,{signal:listeners.signal})
    let enabled=false,job=null,image='',busy=false
    container.hidden=true
    container.innerHTML=
      '<input hidden type="file" id="pl-photo-file" accept="image/*">'+
      '<input hidden type="file" id="pl-photo-camera" accept="image/*" capture="environment">'+
      '<div class="pp-tools">'+
        '<button type="button" class="pl-btn" data-photo="choose">'+icon('image')+
          '<span class="pp-desktop">'+t('upload')+'</span><span class="pp-handheld">'+t('gallery')+'</span></button>'+
        '<button type="button" class="pl-btn pp-handheld" data-photo="camera">'+icon('camera')+t('camera')+'</button>'+
        '<span class="pp-hint pl-muted pp-desktop">'+t('hint')+'</span>'+
        '<button type="button" class="pl-btn square quiet" data-photo="remove" hidden aria-label="'+t('remove')+'" title="'+t('remove')+'">'+icon('close')+'</button>'+
      '</div>'+
      '<button type="button" hidden data-photo="zoom" aria-expanded="false">'+
        '<img id="pl-photo-preview" alt="'+t('preview')+'"><span></span></button>'+
      '<p id="pl-photo-status" role="status" aria-live="polite" class="pl-muted"></p>'
    const find=s=>container.querySelector(s)
    const choose=find('[data-photo=choose]'),remove=find('[data-photo=remove]')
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
      zoom.hidden=!image
      if(image){preview.src=image;enlarge(false)}
      else preview.removeAttribute('src')
      status.classList.toggle('pp-error',!!error)
      status.textContent=error?t(error):busy?t('preparing'):image?t('selected'):''
      if(changed)onChange({image,busy})
    }
    function clear(){
      job?.abort()
      job=null
      update()
    }
    async function select(files){
      if(!enabled||!files.length)return
      job?.abort()
      if(files.length!==1)return update('',false,'one')
      const task=job=new AbortController()
      update('',true)
      let result,error
      try{result=await prepare(files[0],task.signal)}
      catch(e){error=e.message==='large'?'large':'invalid'}
      if(task.signal.aborted)return
      job=null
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
        entry.classList.remove('pp-dropping')
        image=''
        preview.removeAttribute('src')
        container.replaceChildren()
      }
    }
  }
  window.ProofPhoto={mount}
})()

// Account state and sign-in codes only live in the open dialog. The service
// holds the session cookie. Opening ProofLab never uploads browser projects.
(function(){
  'use strict'
  const words={
    account:'账户|Account|アカウント',
    signIn:'登录 ProofLab|Sign in to ProofLab|ProofLab にログイン',
    signed:'已登录|Signed in|ログイン中',
    guest:'以游客身份继续|Continue as guest|ゲストのまま使う',
    close:'关闭|Close|閉じる',
    logout:'退出登录|Sign out|ログアウト',
    checking:'正在检查登录状态…|Checking your session…|ログイン状態を確認中…',
    retry:'重试|Retry|再試行',
    retryCloud:'重新加载云库|Reload library|クラウドを再読み込み',
    intro:'受邀用户可以用邮箱验证码登录，将选中的证明保存到私有云库。|Invited users can sign in by email to save selected proofs to a private cloud library.|招待された方はメール認証でログインし、選んだ証明を自分専用のクラウドに保存できます。',
    privacy:'邮箱用于验证身份。验证及所选云副本由香港服务处理，邮件由阿里云投递。只复制当前证明版本，不复制原始照片或问答笔记。|Your email is used for sign-in. Authentication and selected cloud copies are processed in Hong Kong. Alibaba Cloud delivers the email. Only the current proof version is copied, excluding original photos and Q&A notes.|メールは本人確認に利用します。認証と選択したデータは香港で処理され、メールは Alibaba Cloud が配信します。現在の証明のみをコピーし、元の写真と質問メモは含みません。',
    email:'邮箱|Email address|メールアドレス',
    invite:'邀请码|Invitation code|招待コード',
    first:'仅首次登录需要|First sign-in only|初回のみ',
    send:'发送验证码|Send sign-in code|認証コードを送信',
    code:'6 位验证码（5 分钟内有效）|6-digit code (valid for 5 minutes)|6 桁の認証コード（5 分間有効）',
    check:'请查看邮箱|Check your inbox|受信トレイを確認',
    delivery:'只有已注册的邮箱或持有效邀请码的新用户会收到验证码。若未收到，请检查垃圾邮件或核对邮箱和邀请码。重新发送前请至少等待 60 秒。|Only registered users or newcomers with a valid invitation receive a code. Check your spam folder, email address and invitation code. Wait at least 60 seconds before requesting another code.|登録済みの方、または有効な招待コードを入力した方にのみ届きます。届かない場合は迷惑メールフォルダ、メールアドレス、招待コードをご確認ください。再送する場合は 60 秒以上お待ちください。',
    edit:'修改信息或重新发送|Edit details or resend|入力を変更・再送する',
    verify:'验证并登录|Verify and sign in|認証してログイン',
    shared:'公用设备|Shared device|共用端末',
    sharedInfo:'开启后，刷新或关闭此标签页会清空临时项目。离开前请退出登录。|When enabled, reloading or closing this tab clears temporary projects. Sign out before leaving.|有効にすると、このタブを再読み込みするか閉じると一時データが消えます。離れる前にログアウトしてください。',
    retained:'已退出登录。临时内容仍在，请在离开前关闭此标签页。|Signed out. Temporary projects remain in this tab. Close it before leaving.|ログアウトしました。一時データが残っています。離れる前にこのタブを閉じてください。',
    loading:'正在读取云库…|Loading your library…|クラウドを読み込み中…',
    cloud:'私有云库|Cloud library|クラウド',
    local:'从本机复制|Copy from device|端末からコピー',
    admin:'管理|Admin|管理',
    manual:'云库只保存手动复制的版本。打开后会创建本机副本，后续修改不会自动同步。|Cloud copies are saved manually. Opening one creates a local copy. Later changes won’t sync automatically.|クラウドには手動でコピーした版だけが保存されます。開くと端末にコピーされ、その後の変更は自動同期されません。',
    select:'请选择要复制的项目。只会上传勾选的内容，后续修改不会自动同步。|Select the projects to copy. Only checked projects will be uploaded. Changes won’t sync automatically.|選択したプロジェクトだけをアップロードします。その後の変更は自動同期されません。',
    emptyCloud:'云库中还没有项目。|No cloud copies yet.|クラウドに保存したプロジェクトはありません。',
    emptyLocal:'本机还没有可复制的项目。|No projects to copy from this device.|この端末にコピーできるプロジェクトはありません。',
    open:'打开副本|Open a copy|コピーを開く',
    remove:'删除云端副本|Delete cloud copy|クラウドのコピーを削除',
    confirmRemove:'永久删除这份云端副本？本机项目会保留。|Permanently delete this cloud copy? Local projects will be kept.|クラウドのコピーを完全に削除しますか？端末のプロジェクトは残ります。',
    confirmRevoke:'撤销后，此邀请码将立即失效。|Revoking this invitation will immediately invalidate the code.|取り消すと、この招待コードはすぐに無効になります。',
    cancel:'取消|Cancel|キャンセル',
    upload:'复制到私有云库|Copy to cloud library|クラウドにコピー',
    review:'将项目的当前版本保存到下方账户的私有云库。后续修改不会自动同步。|Save the current version to the account below. Later changes won’t sync automatically.|現在のバージョンを下記アカウントのクラウドにコピーします。その後の変更は自動同期されません。',
    copiedCount:'已复制的项目数|Projects copied|コピー済み',
    deleted:'已删除云端副本。|Cloud copy deleted.|クラウドのコピーを削除しました。',
    refresh:'刷新|Refresh|更新',
    ai:'全站在线 AI|Site-wide online AI|サイト全体のオンライン AI',
    usage:'今日用量|Used today|本日の使用量',
    paused:'已暂停|Paused|一時停止中',
    active:'已开启|Enabled|有効',
    pause:'暂停在线 AI|Pause online AI|オンライン AI を一時停止',
    resume:'恢复在线 AI|Resume online AI|オンライン AI を再開',
    invites:'学生邀请码|Student invitations|学生用の招待コード',
    label:'备注（可选）|Label (optional)|メモ（任意）',
    create:'生成邀请码|Create invitation|招待コードを発行',
    once:'每个邀请码限用一次，7 天内有效。|Each code is valid for 7 days and can be used once.|招待コードは 7 日間有効で、1 回のみ使用できます。',
    oneView:'请立即复制给学生。离开此页后无法再次查看。|Copy this code for your student now. It won’t be shown again.|今すぐコピーして学生に共有してください。この画面を離れると再表示できません。',
    copy:'复制|Copy|コピー',
    copied:'已复制|Copied|コピーしました',
    copyFail:'请选中邀请码，手动复制。|Select the code and copy it manually.|コードを選択して手動でコピーしてください。',
    expires:'有效期至|Expires|有効期限',
    unused:'未使用|Unused|未使用',
    used:'已使用|Used|使用済み',
    revoked:'已撤销|Revoked|取消済み',
    expiredInvite:'已过期|Expired|期限切れ',
    revoke:'撤销|Revoke|取り消す',
    noInvites:'还没有创建邀请码。|No invitations yet.|まだ招待コードはありません。',
    invalid:'请检查输入的内容后重试。|Check your entries and try again.|入力内容をご確認ください。',
    badCode:'验证码有误或已失效，请核对或重新申请。|The code is incorrect or expired. Check it or request a new one.|認証コードが異なるか、期限が切れています。確認するか、再送してください。',
    unavailable:'暂时无法连接账户服务，仍可使用本机功能。|The account service is unavailable. Local tools are still available.|アカウントサービスに接続できません。端末上の機能は引き続き使えます。',
    expired:'验证码或邀请已失效，请重新申请。|The code or invitation expired. Request a new one.|コードまたは招待の期限が切れています。再発行してください。',
    limited:'请求过于频繁，请稍后再试。|Too many requests. Please try again later.|操作が多すぎます。しばらくしてからお試しください。',
    denied:'当前账户无法执行此操作。|This action isn’t available to this account.|このアカウントでは操作できません。',
    conflict:'数据已变化，请刷新后重试。|The data changed. Refresh and try again.|データが変更されました。更新してお試しください。',
    quota:'已达到使用上限。|The usage limit has been reached.|利用上限に達しました。',
    full:'云库最多保存 100 份副本。请删除不需要的副本后重试。|Your cloud library holds up to 100 copies. Delete an unneeded copy and try again.|クラウドには 100 件まで保存できます。不要なコピーを削除してからお試しください。',
    login:'登录已失效，请重新登录。|Your session ended. Please sign in again.|セッションが終了しました。再度ログインしてください。',
    mail:'暂时无法确认验证码是否已发送。请至少等待 60 秒再试。|We couldn’t confirm that the code was sent. Wait at least 60 seconds before trying again.|認証コードの送信を確認できませんでした。60 秒以上待ってからもう一度お試しください。',
    tooLarge:'每份云端副本不能超过 512 KiB。|Each cloud copy must be 512 KiB or smaller.|クラウドのコピーは 1 件につき 512 KiB までです。'
  }

  let config,language,signed=false
  const t=key=>words[key].split('|')[{zh:0,en:1,ja:2}[language]??0]
  const esc=v=>String(v??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]))
  const date=ms=>new Date(ms).toLocaleString(language,{dateStyle:'medium',timeStyle:'short'})
  const icon=name=>name==='account'?
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/></svg>':
    name==='refresh'?'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M20 4v6h-6m6 0a8 8 0 1 0-.5 6"/></svg>':
    window.ProofArt.icon(name)
  const btn=(key,css='',symbol='',attrs='')=>`<button type="button" data-account="${key}" class="pl-btn ${css}" ${attrs}
    title="${esc(t(key))}" aria-label="${esc(t(key))}">${symbol?icon(symbol):''}${css.includes('square')?'':t(key)}</button>`
  const submit=(key,attrs='')=>`<button type="submit" class="pl-btn primary" ${attrs}>${t(key)}</button>`
  const hint=key=>`<p class="pa-hint">${t(key)}</p>`
  const changed=()=>document.dispatchEvent(new Event('prooflab:account'))

  function label(button) {
    const name=t('account')+(signed?' · '+t('signed'):'')
    button.title=name
    button.setAttribute('aria-label',name)
    button.classList.toggle('pa-signed',signed)
    button.innerHTML=icon('account')+`<span>${t('account')}</span>`
  }
  function refreshButtons() {
    document.querySelectorAll('button.pl-account').forEach(label)
  }
  function button() {
    const b=document.createElement('button')
    b.className='pl-btn quiet pl-account'
    b.type='button'
    b.setAttribute('aria-haspopup','dialog')
    label(b)
    b.addEventListener('click',()=>show())
    return b
  }
  function init(options) {
    config=options
    language=options.lang
    document.addEventListener('site:language',event=>{
      language=event.detail
      refreshButtons()
    })
  }

  function show(current=null) {
    if(document.getElementById('pl-account'))return
    const dialog=document.createElement('dialog')
    dialog.className='pl'
    dialog.id='pl-account'
    dialog.setAttribute('aria-labelledby','pa-heading')
    dialog.innerHTML=`<div class="pa-head"><h2 id="pa-heading" tabindex="-1"></h2>${btn('close','quiet square','close')}</div>
      <fieldset class="pa-controls">
        <div class="pa-content"></div>
        <p role="status" class="pa-status"></p>
        <div class="pa-device">
          <label><input type="checkbox" name="shared" aria-describedby="pa-share-note">${t('shared')}</label>
          <p class="pa-hint" id="pa-share-note">${t('sharedInfo')}</p>
        </div>
      </fieldset>
      <button class="pl-btn quiet wide" type="button" data-account="guest">${t('guest')}</button>`
    const find=s=>dialog.querySelector(s)
    const heading=find('h2'),controls=find('.pa-controls'),content=find('.pa-content')
    const status=find('.pa-status'),shared=find('[name=shared]'),guest=find('[data-account=guest]')
    let user=null,email='',invite='',items=[],screen='',pending=false,locked=false,request
    let saved=0
    const setStatus=(message='',error=false)=>{
      status.textContent=message
      status.classList.toggle('pa-error',error)
      if(message)status.scrollIntoView({block:'nearest'})
    }
    function render(view,html) {
      screen=view
      dialog.classList.toggle('pa-wide',Boolean(user))
      heading.innerHTML=icon('account')+t(view==='email'?'signIn':view==='code'?'check':'account')
      guest.hidden=Boolean(user)
      shared.checked=config.shared()
      const tabs=['cloud','local',...(user?.admin===true?['admin']:[])]
      const active=view==='revoke'?'admin':['loading','remove'].includes(view)?'cloud':view
      content.innerHTML=(user?`<div class="pa-between pa-user"><bdi>${esc(user.email)}</bdi>${btn('logout','quiet')}</div>
          ${view==='review'?'':`<div class="pa-tabs" role="group" aria-label="${t('account')}">${tabs.map(key=>
            `<button type="button" data-account="${key}" aria-pressed="${key===active}">${t(key)}</button>`).join('')}</div>`}`:'')+html
      dialog.scrollTop=0
    }
    function emailForm() {
      render('email',`<form class="pa-stack" data-form="send" autocomplete="off">
        <p>${t('intro')}</p>
        <label class="pl-field">${t('email')}<input type="email" name="email" required maxlength="254" autocapitalize="none"
          spellcheck="false" value="${esc(email)}" autocomplete="${config.shared()?'off':'email'}"></label>
        <label class="pl-field"><span>${t('invite')} <small>${t('first')}</small></span>
          <input name="invite" maxlength="64" placeholder="PL-…" value="${esc(invite)}" spellcheck="false" autocapitalize="none" autocomplete="off"></label>
        ${submit('send')}
      </form>`)
    }
    function codeForm() {
      render('code',`<form class="pa-stack" data-form="verify" autocomplete="off">
        <bdi class="pa-address">${esc(email)}</bdi>${hint('delivery')}
        <label class="pl-field">${t('code')}<input name="code" required inputmode="numeric"
          autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" dir="ltr"></label>
        ${submit('verify')}${btn('edit','quiet')}
      </form>`)
    }
    function review() {
      render('review',`<div class="pa-stack">${hint('review')}
        <div class="pa-note"><strong>${esc(current.title)}</strong><bdi>${esc(user.email)}</bdi></div>
        ${btn('upload','primary','import')}${btn('cancel','quiet')}</div>`)
    }
    function project(item) {
      return `<span class="pa-description"><strong>${esc(item.title)}</strong><small>${esc(date(item.updated))}</small></span>`
    }
    function local() {
      items=config.projects()
      render('local',`<form class="pa-stack" data-form="upload">
        ${hint('select')}
        ${items.length?`<div class="pa-list">${items.map((p,i)=>
          `<label class="pa-row"><input type="checkbox" name="project" value="${i}">${project(p)}</label>`).join('')}</div>
          ${submit('upload','disabled')}`:empty('emptyLocal')}
      </form>`)
    }
    const empty=key=>`<p class="pa-empty">${t(key)}</p>`
    async function cloud() {
      const {projects}=await api('list')
      if(!Array.isArray(projects))throw Error('unavailable')
      items=projects
      render('cloud',`<div class="pa-between">${hint('manual')}${btn('refresh','square quiet','refresh')}</div>
        ${items.length?`<div class="pa-list">${items.map((p,i)=>`<div class="pa-row">
          ${project(p)}<div class="pa-buttons">${btn('open','','',`data-index="${i}"`)}
          ${btn('remove','quiet square danger','remove',`data-index="${i}"`)}</div></div>`).join('')}</div>`:empty('emptyCloud')}`)
    }
    function confirmAction(key,index) {
      const item=items[index],remove=key==='remove'
      render(key,`<div class="pa-stack"><strong>${esc(remove?item.title:inviteLabel(item))}</strong>
        <p>${t(remove?'confirmRemove':'confirmRevoke')}</p><div class="pa-buttons">
        ${btn('cancel','quiet')}${btn(key,'danger','',`data-confirm="${index}"`)}</div></div>`)
    }
    const inviteLabel=item=>item.label||'#'+String(item.id).slice(0,8)
    function invitation(item,index) {
      const state=item.used?'used':item.revoked?'revoked':item.expires<=Date.now()?'expiredInvite':'unused'
      return `<div class="pa-row"><div class="pa-description"><strong>${esc(inviteLabel(item))}</strong>
        <small>${t('expires')} ${esc(date(item.expires))}</small></div>
        <span class="pa-state pa-${state}">${t(state)}</span>
        ${state==='unused'?btn('revoke','quiet danger','',`data-index="${index}"`):''}</div>`
    }
    function newCode({invite,expires}) {
      return `<div class="pa-note">
        <div class="pa-between"><input readonly name="newCode" aria-label="${t('invite')}" value="${esc(invite)}">
        ${btn('copy','','copy')}</div><small>${t('expires')} ${esc(date(expires))}</small>
        <p>${t('oneView')}</p></div>`
    }
    async function admin() {
      if(!user?.admin)throw Error('denied')
      const info=await api('admin')
      const {invites,used,limit,paused}=info
      if(!Array.isArray(invites)||typeof paused!=='boolean'||!Number.isFinite(used)||!Number.isFinite(limit))throw Error('unavailable')
      items=invites
      render('admin',`<div class="pa-between"><h3>${t('ai')} <span class="pa-state">${t(paused?'paused':'active')}</span></h3>
        ${btn('refresh','square quiet','refresh')}</div>
        <div class="pa-between pa-usage"><div>${t('usage')} <strong>${used} / ${limit}</strong>
          <progress value="${used}" max="${limit}" aria-label="${t('usage')}"></progress></div>
          ${btn(paused?'resume':'pause')}</div>
        <h3>${t('invites')}</h3>${hint('once')}
        <form class="pa-between" data-form="create" autocomplete="off">
          <input name="label" aria-label="${t('label')}" placeholder="${t('label')}" maxlength="40">
          ${submit('create')}
        </form>
        <div class="pa-generated"></div>
        ${items.length?`<div class="pa-list">${items.map(invitation).join('')}</div>`:empty('noInvites')}`)
    }


    async function api(action,data={}) {
      if(!config.api||!dialog.open)throw Error('unavailable')
      // The server checks this against the session on each request. Another
      // tab can change accounts between two uploads from the same selection.
      if(!['me','send','verify','logout'].includes(action)) {
        if(!user?.email)throw Error('login')
        data={...data,actor:user.email}
      }
      const controller=request=new AbortController()
      const timer=setTimeout(()=>controller.abort(),action==='send'?45000:15000)
      let response,body
      try {
        response=await fetch(config.api+'account/'+action,{
          method:'POST',credentials:'include',redirect:'error',cache:'no-store',signal:controller.signal,
          headers:{'Content-Type':'application/json','X-ProofLab-Client':'1'},body:JSON.stringify(data)
        })
        body=await response.json()
      } catch {throw Error(action==='send'&&controller.signal.aborted?'mail':'unavailable')}
      finally {clearTimeout(timer)}
      if(!dialog.open||!body||typeof body!=='object'||Array.isArray(body))throw Error('unavailable')
      if(!response.ok||body.error||body.ok===false)throw Error(body.error||'unavailable')
      if(['send','logout','pause','revoke','remove'].includes(action)&&body.ok!==true)throw Error('unavailable')
      return body
    }
    function setUser(value) {
      user=value
      signed=Boolean(user)
      refreshButtons()
    }
    async function signedOut() {
      setUser(null)
      items=[]
      current=null
      email=invite=''
      emailForm()
      changed()
      const cleared=await config.clearPrivate()
      if(cleared===false&&config.shared())setStatus(t('retained'),true)
    }
    async function session() {
      render('checking',hint('checking'))
      const info=await api('me')
      if(!info.enabled)throw Error('unavailable')
      if(!info.user) {
        if(signed)return signedOut()
        return emailForm()
      }
      if(!info.user.email)throw Error('unavailable')
      setUser(info.user)
      return landing()
    }
    function landing() {
      email=invite=''
      if(current)return review()
      render('loading',hint('loading'))
      return cloud()
    }
    function updateSelection() {
      const count=content.querySelectorAll('input[name=project]:checked').length
      const upload=find('button[type=submit]')
      if(!upload)return
      upload.disabled=!count
      upload.textContent=t('upload')+(count?' ('+count+')':'')
    }
    async function upload() {
      const selected=screen==='review'?[null]:[...content.querySelectorAll('input[name=project]:checked')]
      if(!selected.length)return
      for(const input of selected) {
        const {title,data}=input?items[input.value]:current
        const result=await api('put',{title,data})
        if(!result.id)throw Error('unavailable')
        ++saved
        if(selected.length>1)setStatus(t('copiedCount')+' · '+saved+' / '+selected.length)
        if(input) {
          input.checked=false
          updateSelection()
        }
      }
      current=null
      render('loading',hint('loading'))
      await cloud()
      setStatus(t('copiedCount')+' · '+saved)
    }
    async function act(action,button) {
      switch(action) {
        case 'retry':return session()
        case 'send': {
          email=find('input[name=email]').value.trim()
          invite=find('input[name=invite]').value.trim()
          await api('send',{email,...(invite?{invite}:{}),language})
          return codeForm()
        }
        case 'verify': {
          const result=await api('verify',{email,code:find('input[name=code]').value.trim()})
          if(!result.user?.email)throw Error('unavailable')
          setUser(result.user)
          changed()
          return landing()
        }
        case 'edit':return emailForm()
        case 'logout':
          await api('logout')
          return signedOut()
        case 'shared':
          try {await config.setShared(shared.checked)}
          finally {shared.checked=config.shared()}
          if(screen==='email')find('input[name=email]').autocomplete=shared.checked?'off':'email'
          return
        case 'retryCloud':
        case 'cloud':return cloud()
        case 'local':return local()
        case 'upload':return upload()
        case 'open': {
          const {data}=await api('get',{id:items[button.dataset.index].id})
          if(!data||typeof data!=='object')throw Error('invalid')
          if(await config.open(data)===false)throw Error('invalid')
          return dialog.close()
        }
        case 'cancel':
          if(screen==='review')return dialog.close()
          return screen==='revoke'?admin():cloud()
        case 'remove':
        case 'revoke': {
          const {index,confirm}=button.dataset
          if(confirm===undefined)return confirmAction(action,index)
          const id=items[confirm].id
          await api(action,{id})
          if(action==='revoke')return admin()
          await cloud()
          return setStatus(t('deleted'))
        }
        case 'refresh':return screen==='admin'?admin():cloud()
        case 'admin':return admin()
        case 'pause':
        case 'resume':
          await api('pause',{paused:action==='pause'})
          changed()
          return admin()
        case 'create': {
          const result=await api('create',{label:find('input[name=label]').value.trim()})
          if(!result.invite||!Number.isFinite(result.expires))throw Error('unavailable')
          // Keep the one-time code visible even if the following list request fails.
          find('.pa-generated').innerHTML=newCode(result)
          await admin()
          find('.pa-generated').innerHTML=newCode(result)
          return
        }
        case 'copy': {
          const code=find('input[name=newCode]')
          try {await navigator.clipboard.writeText(code.value)}
          catch {throw Error('copyFail')}
          button.innerHTML=icon('check')+t('copied')
          return
        }
      }
    }

    async function run(action,button) {
      if(action==='close'||action==='guest') {
        if(!locked)dialog.close()
        return
      }
      if(pending)return
      const previous=screen
      saved=0
      setStatus()
      pending=true
      locked=['verify','logout','shared','create','pause','resume','remove','revoke','upload','open'].includes(action)
      controls.disabled=true
      find('[data-account=close]').disabled=guest.disabled=locked
      dialog.setAttribute('aria-busy','true')
      try {
        await act(action,button)
      } catch(error) {
        if(!dialog.open)return
        const errors=['invalid','expired','limited','denied','conflict','quota','login','mail','tooLarge','copyFail']
        let key=errors.includes(error.message)?error.message:'unavailable'
        if(action==='verify'&&['invalid','expired'].includes(key))key='badCode'
        if(action==='upload'&&key==='quota')key='full'
        if(key==='login'&&user) {
          await signedOut()
          if(status.textContent)return
        }
        if(screen==='checking')render('offline',btn('retry','wide'))
        else if(screen==='loading')render('cloud',btn('retryCloud','wide'))
        const prefix=saved?t('copiedCount')+' · '+saved+' · ':''
        setStatus(prefix+t(key),true)
      } finally {
        controls.disabled=false
        find('[data-account=close]').disabled=guest.disabled=false
        pending=locked=false
        dialog.removeAttribute('aria-busy')
        if(dialog.open) {
          const focus=screen==='code'?find('[name=code]'):screen==='email'?find('[name=email]'):null
          if(action==='copy'&&status.textContent)find('[name=newCode]')?.select()
          else if(action==='verify'&&screen==='code')focus?.select()
          else if(focus)focus.focus({preventScroll:true})
          else if(previous!==screen)heading.focus({preventScroll:true})
          else if(button?.isConnected)button.focus({preventScroll:true})
        }
      }
    }
    dialog.addEventListener('submit',event=>{
      event.preventDefault()
      run(event.target.dataset.form,event.submitter)
    })
    dialog.addEventListener('change',event=>{
      if(event.target===shared)run('shared',shared)
      if(event.target.name==='project')updateSelection()
    })
    dialog.addEventListener('click',event=>{
      const button=event.target.closest('button[data-account]')
      if(button)return run(button.dataset.account,button)
      if(event.target!==dialog||locked)return
      const rect=dialog.getBoundingClientRect()
      if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close()
    })
    dialog.addEventListener('keydown',event=>event.stopPropagation())
    dialog.addEventListener('cancel',event=>{if(locked)event.preventDefault()})
    dialog.addEventListener('close',()=>{
      request?.abort()
      dialog.remove()
    },{once:true})
    document.body.append(dialog)
    dialog.showModal()
    run('retry')
  }
  window.ProofAccount={init,button,save:(data,title)=>show({data,title})}
})()

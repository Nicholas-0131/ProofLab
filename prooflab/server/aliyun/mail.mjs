import {createHmac,randomUUID} from 'node:crypto'

// DirectMail China (Hangzhou), official RPC signing protocol, POST only.
// No long-lived DM credentials. Use the FC execution role for this request.
const quote=s=>encodeURIComponent(s).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase())
export async function deliver({accessKeyId,accessKeySecret,securityToken},sender,email,code,language,transport=fetch){
  const [subject,body]=({
    zh:['ProofLab 登录验证码','你的 ProofLab 验证码为 '+code+'，5 分钟内有效。请在 ProofLab 登录页面输入。请勿转发验证码。如果你没有请求登录，请忽略此邮件。'],
    en:['Your ProofLab sign-in code','Your ProofLab code is '+code+'. It expires in 5 minutes. Enter it on the ProofLab sign-in page only. Never share it. If you did not request this, ignore this message.'],
    ja:['ProofLab ログイン認証コード','ProofLab の認証コードは '+code+' です。有効期限は 5 分です。ログイン画面で入力し、第三者には知らせないでください。心当たりのない場合は破棄してください。']
  })[language]
  const fields={AccessKeyId:accessKeyId,SecurityToken:securityToken,SignatureNonce:randomUUID(),
    Timestamp:new Date().toISOString().slice(0,19)+'Z',SignatureMethod:'HMAC-SHA1',SignatureVersion:'1.0',
    Action:'SingleSendMail',AccountName:sender,AddressType:'1',ReplyToAddress:'false',
    FromAlias:'ProofLab',ToAddress:email,Subject:subject,TextBody:body,Format:'JSON',
    RegionId:'cn-hangzhou',Version:'2015-11-23'}
  const content=Object.keys(fields).sort().map(k=>quote(k)+'='+quote(fields[k])).join('&')
  const signature=createHmac('sha1',accessKeySecret+'&').update('POST&%2F&'+quote(content)).digest('base64')
  const r=await transport('https://dm.aliyuncs.com/',{
    method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),
    headers:{'Content-Type':'application/x-www-form-urlencoded;charset=utf-8'},
    body:content+'&Signature='+quote(signature)
  })
  const result=await r.json()
  if(!r.ok||!result.EnvId||result.Code){
    // Never log a provider message, request, verification code or recipient.
    console.error('DirectMail rejected',r.status,/^[A-Za-z0-9._-]{1,90}$/.test(result.Code||'')?result.Code:'unexpected')
    throw Error('mail')
  }
}

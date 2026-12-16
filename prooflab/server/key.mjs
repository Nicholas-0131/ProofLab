// Windows DPAPI credential for the current account, outside the site's tree.
// Plaintext is never passed to PowerShell on its command line.
import {execFileSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

const folder=process.env.LOCALAPPDATA
const powershell=join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe')
const flags=['-NoLogo','-NoProfile','-Command']
const prefix=[
  "$ErrorActionPreference='Stop'",
  "Import-Module (Join-Path $PSHOME 'Modules\\Microsoft.PowerShell.Security\\Microsoft.PowerShell.Security.psd1')",
  "$folder=Join-Path $env:LOCALAPPDATA 'ProofLab'",
  "$file=Join-Path $folder 'deepseek.dpapi'"
].join('\n')+'\n'
const valid=key=>/^sk-[A-Za-z0-9_-]{16,128}$/.test(key)
export function loadKey(){
  if(process.env.PROOFLAB_OFFLINE==='1')return ''
  const envKey=process.env.DEEPSEEK_API_KEY?.trim()
  if(envKey)return valid(envKey)?envKey:''
  if(process.platform!=='win32'||!folder||!existsSync(join(folder,'ProofLab','deepseek.dpapi')))return ''
  try {
    const command=prefix+[
      "$secret=ConvertTo-SecureString (Get-Content -LiteralPath $file -Raw).Trim()",
      "$ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)",
      "try {[Console]::Out.Write([Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr))}",
      "finally {[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr); $secret.Dispose()}"
    ].join('\n')
    const key=execFileSync(powershell,[...flags,command],{encoding:'utf8',windowsHide:true,timeout:10000,stdio:['ignore','pipe','ignore']}).trim()
    return valid(key)?key:''
  }catch{return ''}
}

function configure(){
  if(!folder||process.platform!=='win32')throw Error()
  const command=prefix+[
    "if(Test-Path -LiteralPath $folder){if((Get-Item -LiteralPath $folder -Force).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Invalid directory'}}",
    "if(Test-Path -LiteralPath $file){if((Get-Item -LiteralPath $file -Force).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Invalid file'}}",
    "$secret=Read-Host 'DeepSeek API key (hidden)' -AsSecureString",
    "$ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)",
    "try {if([Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) -cnotmatch '^sk-[A-Za-z0-9_-]{16,128}$'){throw 'Invalid key format'}}",
    "finally {[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)}",
    "$wrapped=ConvertFrom-SecureString -SecureString $secret",
    "$secret.Dispose()",
    "[void][IO.Directory]::CreateDirectory($folder)",
    "[IO.File]::WriteAllText($file,$wrapped,[Text.Encoding]::ASCII)"
  ].join('\n')
  execFileSync(powershell,[...flags,command],{stdio:'inherit'})
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  if(process.argv[2]==='--set'){
    try{configure();console.log('Saved for this Windows account. Restart ProofLab.cmd.')}
    catch{console.error('The key could not be saved.');process.exitCode=1}
  }else console.log(loadKey()?'DeepSeek configured':'DeepSeek not configured')
}

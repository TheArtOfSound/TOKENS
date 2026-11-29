import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import path from 'node:path';
import { SOURCE_DISCLOSURES } from './consent';
import { verifySnapshot } from './signing';

const root=process.cwd();
const grantPath=path.join(root,'profile','background-local.json');
const statusPath=path.join(root,'.tokens-cache','background-status.json');
const consentPath=path.join(root,'profile','consent.json');
const read=(file:string):any=>{try{return JSON.parse(readFileSync(file,'utf8'));}catch{return null;}};
const hash=(v:string)=>createHash('sha256').update(v).digest('hex');
const id=hash(root).slice(0,16);
const label='com.imagineqira.ledger.'+id;
const task='Qira Ledger Local '+id;
const unit='qira-ledger-'+id;
function write(file:string,data:unknown){
  mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
  const temp=file+'.'+process.pid+'.tmp';
  writeFileSync(temp,JSON.stringify(data,null,2)+'\n',{mode:0o600});
  renameSync(temp,file);
}
export function localScope(){
  const c=read(consentPath),p=read(path.join(root,'profile','profile.json'));
  const keys=SOURCE_DISCLOSURES.filter(d=>d.key!=='imported').map(d=>d.key);
  if(c?.createdBy!=='user'||!p?.displayName||!p?.handle||
     !keys.every(k=>typeof c.sources?.[k]==='boolean')||
     !keys.some(k=>k!=='projectScan'&&c.sources[k]===true)||
     !c.fields||typeof c.fields!=='object')throw Error('Complete explicit source setup before enabling background collection.');
  const overrides=Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(TOKENS_|QIRA_SCAN_ROOTS$|CODEX_HOME$|KIMI_DATA_DIR$|CCUSAGE_BIN$)/.test(k)).sort(([a],[b])=>a.localeCompare(b)));
  return hash(JSON.stringify({profile:p,sources:c.sources,fields:c.fields,overrides}));
}
export function backgroundStatus(){
  const grant=read(grantPath);
  let enabled=false;
  try{enabled=grant?.version===1&&grant.localOnly===true&&grant.scope===localScope();}catch{}
  const last=read(statusPath);
  const cleanupPending=last?.state==='disabled'&&last.schedulerRemoved===false;
  return {enabled,configured:!!grant||cleanupPending,cleanupPending,last};
}
export function revokeLocalGrant(){
  rmSync(grantPath,{force:true});
}
function runtime(){
  const entry=process.env.LEDGER_CLI_ENTRY;
  if(process.env.LEDGER_BUNDLED!=='1'||!entry||!path.isAbsolute(entry)||!existsSync(entry))throw Error('Install Ledger before enabling background measurement.');
  return {exe:process.execPath,entry};
}
function command(bin:string,args:string[]){
  return execFileSync(bin,args,{encoding:'utf8',windowsHide:true,timeout:15000,stdio:['ignore','pipe','pipe']});
}
function bestEffort(bin:string,args:string[]){try{command(bin,args);return true;}catch{return false;}}
const xml=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const ps=(s:string)=>"'"+s.replace(/'/g,"''")+"'";
function powershell(script:string){
  return command('powershell.exe',['-NoLogo','-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(script,'utf16le').toString('base64')]);
}
function installSchedule(){
  const {exe,entry}=runtime();
  if(process.platform==='win32'){
    // The task runs as the current interactive user, not SYSTEM or an administrator.
    // Paths are passed as PowerShell literals and the action is not shell-evaluated.
    const args='"'+entry+'" background-tick';
    const script=[
      '$ErrorActionPreference = "Stop"',
      '$user=[System.Security.Principal.WindowsIdentity]::GetCurrent().Name',
      '$action=New-ScheduledTaskAction -Execute '+ps(exe)+' -Argument '+ps(args)+' -WorkingDirectory '+ps(root),
      '$trigger=New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 30)',
      '$principal=New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited',
      '$settings=New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 15) -StartWhenAvailable',
      'Register-ScheduledTask -TaskName '+ps(task)+' -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null',
      'if (-not (Get-ScheduledTask -TaskName '+ps(task)+')) { throw "Task not registered" }'
    ].join('\n');
    powershell(script);
  }else if(process.platform==='darwin'){
    const uid=process.getuid?.();if(uid===undefined)throw Error('User identity unavailable.');
    const dir=path.join(homedir(),'Library','LaunchAgents'),file=path.join(dir,label+'.plist');
    mkdirSync(dir,{recursive:true});
    const plist='<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict><key>Label</key><string>'+xml(label)+'</string><key>ProgramArguments</key><array>'+[exe,entry,'background-tick'].map(v=>'<string>'+xml(v)+'</string>').join('')+'</array><key>WorkingDirectory</key><string>'+xml(root)+'</string><key>StartInterval</key><integer>1800</integer><key>RunAtLoad</key><true/><key>ProcessType</key><string>Background</string></dict></plist>';
    bestEffort('launchctl',['bootout','gui/'+uid+'/'+label]);
    writeFileSync(file,plist,{mode:0o600});
    command('plutil',['-lint',file]);
    command('launchctl',['bootstrap','gui/'+uid,file]);
    command('launchctl',['print','gui/'+uid+'/'+label]);
  }else if(process.platform==='linux'){
    // systemd quoting: escape control characters, literal percent specifiers,
    // dollar expansion, backslashes and quotes. No shell intermediary.
    const quote=(s:string)=>'"'+s.replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/%/g,'%%').replace(/\$/g,'$$').replace(/\n/g,'\\n').replace(/\r/g,'\\r')+'"';
    // WorkingDirectory is a single path directive, not an ExecStart argument:
    // wrapping it in quotes makes the path non-absolute on systemd.
    if(/[\r\n\x00]/.test(root)||root!==root.trimEnd())throw Error('Unsupported workspace path for systemd.');
    const workingDirectory=root.replace(/%/g,'%%');
    const dir=path.join(process.env.XDG_CONFIG_HOME||path.join(homedir(),'.config'),'systemd','user');
    mkdirSync(dir,{recursive:true});
    writeFileSync(path.join(dir,unit+'.service'),'[Unit]\nDescription=Ledger private local measurement\n[Service]\nType=oneshot\nWorkingDirectory='+workingDirectory+'\nExecStart='+[exe,entry,'background-tick'].map(quote).join(' ')+'\nTimeoutStartSec=15min\n', {mode:0o600});
    writeFileSync(path.join(dir,unit+'.timer'),'[Unit]\nDescription=Ledger private local refresh every 30 minutes\n[Timer]\nOnCalendar=*:0/30\nPersistent=true\nUnit='+unit+'.service\n[Install]\nWantedBy=timers.target\n',{mode:0o600});
    command('systemctl',['--user','daemon-reload']);
    command('systemctl',['--user','enable','--now',unit+'.timer']);
    command('systemctl',['--user','is-active',unit+'.timer']);
  }else throw Error('Background scheduling is not supported on this operating system.');
}
function removeSchedule(){
  if(process.platform==='win32'){
    return bestEffort('schtasks.exe',['/Delete','/TN',task,'/F']);
  }else if(process.platform==='darwin'){
    const uid=process.getuid?.();
    const file=path.join(homedir(),'Library','LaunchAgents',label+'.plist');
    const stopped=uid!==undefined&&bestEffort('launchctl',['bootout','gui/'+uid+'/'+label]);
    rmSync(file,{force:true});return stopped;
  }else if(process.platform==='linux'){
    const dir=path.join(process.env.XDG_CONFIG_HOME||path.join(homedir(),'.config'),'systemd','user');
    const stopped=bestEffort('systemctl',['--user','disable','--now',unit+'.timer']);
    for(const ext of ['.timer','.service'])rmSync(path.join(dir,unit+ext),{force:true});
    bestEffort('systemctl',['--user','daemon-reload']);return stopped;
  }
  return false;
}
export function disableBackground(){
  revokeLocalGrant();
  const removed=removeSchedule();
  write(statusPath,{state:'disabled',schedulerRemoved:removed,at:new Date().toISOString()});
  return {enabled:false,schedulerRemoved:removed};
}
export function enableBackground(consent:unknown){
  if(consent!==true)throw Error('Explicit background measurement permission required.');
  const snapshot=read(path.join(root,'public','data','latest.json'));
  if(!snapshot||snapshot.isSampleData!==false||!verifySnapshot(snapshot).valid)throw Error('Measure a valid local record first.');
  const scope=localScope();
  revokeLocalGrant();
  try{
    installSchedule();
    write(grantPath,{version:1,scope,approvedAt:new Date().toISOString(),intervalMinutes:30,localOnly:true});
    write(statusPath,{state:'scheduled',at:new Date().toISOString()});
    return {enabled:true};
  }catch{
    revokeLocalGrant();
    removeSchedule();
    throw Error('Could not register the operating system background schedule. No persistent collection permission was saved.');
  }
}
export function recordBackgroundResult(state:string){
  write(statusPath,{state,at:new Date().toISOString()});
}
export function backgroundAllowed(){
  const g=read(grantPath);
  try{return g?.version===1&&g.localOnly===true&&g.scope===localScope();}catch{return false;}
}

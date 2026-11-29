import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { randomBytes, createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { homedir } from 'node:os';
import { SOURCE_DISCLOSURES, loadConsent, saveConsentOrThrow, type SourceKey } from './lib/consent';
import { verifySnapshot, loadOrCreateDeviceKey, publicKeyFrom, signStatement } from './lib/signing';
import { renderDesktop } from './desktopView';
import { backgroundStatus,enableBackground,disableBackground } from './lib/background';
import { withCollectionLock } from './lib/collectionLock';
import { RELEASE_TAG,checkUpdate } from './lib/releaseInfo';
import { activityHistory } from './lib/activityHistory';

const ORIGIN='https://ledger.imagineqira.com';
const root=process.cwd();
const profileFile=path.join(root,'profile','profile.json');
const snapshotFile=path.join(root,'public','data','latest.json');
const credentialFile=path.join(root,'.tokens-cache','paired-device.json');
const pendingFile=path.join(root,'.tokens-cache','desktop-pairing.json');
const random=()=>randomBytes(32).toString('hex');
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
const token=random();
let job:{state:'idle'|'running'|'ready'|'error';message:string;code?:string}={state:'idle',message:''};
let mutation=false;
let address='';
let reviewedDigest='';
let reviewedHandle='';
let refreshTimer:ReturnType<typeof setInterval>|null=null;
let refreshNextAt:number|null=null;
let refreshScope='';
let publicRefresh=false;
let syncMessage='Automatic public updates are off.';
const REFRESH_MS=30*60*1000;
function read(file:string): any {try{return JSON.parse(readFileSync(file,'utf8'));}catch{return null;}}
function save(file:string,value:unknown){
  mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
  const tmp=file+'.'+random()+'.tmp';
  writeFileSync(tmp,JSON.stringify(value,null,2)+'\n',{mode:0o600,flag:'wx'});
  renameSync(tmp,file);
}
const home=homedir();
const roots:Partial<Record<SourceKey,string[]>>={
  claude:[process.env.TOKENS_CLAUDE_DIR||path.join(home,'.claude','projects')],
  codex:[process.env.TOKENS_CODEX_DIR||path.join(home,'.codex','sessions')],
  grok:[process.env.TOKENS_GROK_DIR||path.join(home,'.grok','sessions')],
  kimi:process.env.TOKENS_KIMI_DIR?.split(',').map(s=>s.trim()).filter(Boolean)||[path.join(home,'.kimi','sessions'),path.join(home,'.kimi-code','sessions')],
};
const disclosures=SOURCE_DISCLOSURES.filter(s=>s.key!=='imported');
function getState(){
  const {config}=loadConsent();
  const profile=read(profileFile)||{};
  const s=read(snapshotFile);
  const valid=!!s&&s.isSampleData===false&&verifySnapshot(s).valid&&matchesConsent(s,config);
  return {profile:{displayName:profile.displayName||'',handle:profile.handle||''},
    sources:disclosures.map(d=>({key:d.key,name:d.name,reads:d.reads,extracts:d.extracts,discards:d.discards,network:d.networkAccess,
      detected: d.key!=='imported'&&Boolean(roots[d.key]?.some(p=>existsSync(p))),
      enabled: d.key!=='imported'&&config.createdBy==='user'&&config.sources[d.key]===true})),
    release:RELEASE_TAG,platform:process.platform,architecture:process.arch,
    canRefresh:config.createdBy==='user'&&!!profile.displayName&&!!profile.handle&&disclosures.some(d=>d.key!=='imported'&&d.key!=='projectScan'&&config.sources[d.key]===true),
    diagnostics:{record:!existsSync(snapshotFile)?'missing':valid?'valid':'invalid_or_outdated',consent:config.createdBy==='user'?'approved':'not_approved',device:existsSync(credentialFile)?'credential_saved':'not_paired',detected:disclosures.filter(d=>d.key!=='imported'&&roots[d.key]?.some(p=>existsSync(p))).length},
    job, snapshot:valid?{tokens:s.totals?.totalTokens??0,days:s.profile?.activity?.activeDays??null,
      providers:Object.keys(s.providers??{}),generatedAt:s.generatedAt,digest:s.signature.payloadSha256,history:config.fields.daily===true?activityHistory(s):null}:null,
    paired:existsSync(credentialFile), autoRefresh:!!refreshTimer,refreshNextAt,publicRefresh,syncMessage,background:backgroundStatus()};
}
function reply(res:ServerResponse,status:number,data:unknown){
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});
  res.end(JSON.stringify(data));
}
async function body(req:IncomingMessage):Promise<any>{
  const chunks:Buffer[]=[];let size=0;
  for await(const c of req){const b=Buffer.from(c);size+=b.length;if(size>16384)throw new Error('Request too large.');chunks.push(b);}
  return JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}');
}
async function remote(route:string,method='GET',data?:unknown,secret?:string){
  const r=await fetch(ORIGIN+'/api/'+route,{method,redirect:'error',signal:AbortSignal.timeout(15000),
    headers:{accept:'application/json',...(data===undefined?{}:{'content-type':'application/json'}),...(secret?{authorization:'Bearer '+secret}:{})},
    ...(data===undefined?{}:{body:JSON.stringify(data)})});
  const result=await r.json().catch(()=>null);
  if(!r.ok)throw new Error(typeof result?.error?.message==='string'?result.error.message:'Ledger service unavailable ('+r.status+').');
  return result;
}
function matchesConsent(s:any,config:ReturnType<typeof loadConsent>['config']){
  if(config.createdBy!=='user')return false;
  const disabled=disclosures.filter(d=>d.key!=='imported'&&config.sources[d.key]!==true).map(d=>d.key);
  const actual=Array.isArray(s.privacy?.sourcesDisabled)?s.privacy.sourcesDisabled:[];
  return disabled.every(k=>actual.includes(k))&&Object.keys(s.providers||{}).every(k=>!disabled.includes(k as SourceKey));
}
function snapshot(){
  const s=read(snapshotFile);
  if(!s||s.isSampleData!==false||!verifySnapshot(s).valid||!matchesConsent(s,loadConsent().config))throw new Error('Measure a valid signed record under your current source permissions first.');
  return s;
}
function measure(data:any){
  if(job.state==='running')throw new Error('Measurement already running.');
  const name=typeof data.name==='string'?data.name.trim():'';
  const handle=typeof data.handle==='string'?data.handle.trim().toLowerCase():'';
  const selected=Array.isArray(data.sources)?data.sources:[];
  if(!name||name.length>60||name==='Your Name'||!/^[a-z0-9][a-z0-9-]{1,38}$/.test(handle))throw new Error('Enter a name and a 2–39 character handle.');
  if(data.consent!==true||!selected.length||selected.some((k:unknown)=>typeof k!=='string'||!disclosures.some(d=>d.key===k)))throw new Error('Choose sources and explicitly approve local measurement.');
  withCollectionLock(()=>{
  if(backgroundStatus().configured)disableBackground();
  const existing=read(profileFile)||{};
  save(profileFile,{...existing,displayName:name,handle,headline:existing.headline||'AI activity record'});
  const {config}=loadConsent();
  for(const d of disclosures){if(d.key!=='imported')config.sources[d.key]=selected.includes(d.key);}
  config.createdBy='user';
  config.fields.qiraProjects=config.sources.projectScan;
  // This graphical workflow never activates the legacy publication route.
  delete config.directoryListing;
  saveConsentOrThrow(config);
  });
  stopRefresh();
  launchCollection();
}
function approvedScope(){
  const {config}=loadConsent();
  const profile=read(profileFile);
  if(config.createdBy!=='user'||!profile?.displayName||!profile?.handle||!Object.values(config.sources).some(v=>v===true))throw new Error('Approve measurement sources first.');
  return JSON.stringify({profile, sources:config.sources, fields:config.fields});
}
function stopRefresh(){
  if(refreshTimer)clearInterval(refreshTimer);
  refreshTimer=null;refreshNextAt=null;refreshScope='';publicRefresh=false;syncMessage='Automatic public updates are off.';
}
function setRefresh(data:any){
  if(data.enabled===false){stopRefresh();return {enabled:false};}
  if(data.enabled!==true||data.consent!==true)throw new Error('Explicit automatic local refresh consent is required.');
  if(job.state==='running')throw new Error('Wait for measurement to finish.');
  if(backgroundStatus().enabled)throw Error('Stop persistent local measurement before using session refresh.');
  const scope=approvedScope();
  snapshot();
  stopRefresh();
  refreshScope=scope;
  refreshNextAt=Date.now()+REFRESH_MS;
  refreshTimer=setInterval(()=>{
    refreshNextAt=Date.now()+REFRESH_MS;
    if(mutation||job.state==='running'||reviewedDigest)return;
    try{
      if(approvedScope()!==refreshScope){stopRefresh();job={state:'idle',message:'Automatic refresh stopped because local settings changed.'};return;}
      launchCollection();
    }catch{stopRefresh();job={state:'error',message:'Automatic refresh stopped. Reapprove your local settings.'};}
  },REFRESH_MS);
  return {enabled:true};
}
async function enablePublicRefresh(data:any){
  if(data.enabled===false){publicRefresh=false;syncMessage='Automatic public updates are off.';return {enabled:false};}
  if(data.enabled!==true||data.consent!==true||!refreshTimer)throw new Error('Enable local refresh first and explicitly approve public updates on this device.');
  const c=read(credentialFile),s=snapshot();
  if(!c||c.keyId!==s.signature.keyId||! /^[a-f0-9]{64}$/.test(c.secret))throw new Error('Connect this signing device first.');
  const a=await remote('publish/v1/me','GET',undefined,c.secret);
  if(a?.published!==true||a.autoSync!==true)throw new Error('Authorize automatic public updates in your Ledger account first.');
  publicRefresh=true;syncMessage='Scoped public updates enabled for this session.';return {enabled:true};
}
async function syncPublic(){
  if(!publicRefresh||!refreshTimer)return;
  try{
    if(approvedScope()!==refreshScope)throw new Error('Local measurement permissions changed.');
    const s=snapshot(),c=read(credentialFile);
    if(!c||c.keyId!==s.signature.keyId||! /^[a-f0-9]{64}$/.test(c.secret))throw new Error('Device authorization changed.');
    const a=await remote('publish/v1/me','GET',undefined,c.secret);
    if(a?.published!==true||a.autoSync!==true)throw new Error('Public update permission is no longer active.');
    if(a.payloadSha256===s.signature.payloadSha256){syncMessage='Public record already up to date.';return;}
    if(!publicRefresh||approvedScope()!==refreshScope)return;
    const r=await remote('publish/v1/sync','POST',{snapshot:s},c.secret);
    if(r?.status!=='synced'||r.payloadSha256!==s.signature.payloadSha256)throw new Error('Public update was not confirmed.');
    syncMessage='Public record refreshed at '+new Date().toLocaleTimeString()+'.';
  }catch(e){publicRefresh=false;syncMessage='Public updates paused. '+(e instanceof Error?e.message:'Review the new record.');}
}
function launchCollection(){
  reviewedDigest=''; reviewedHandle='';
  const previousDigest=read(snapshotFile)?.signature?.payloadSha256;
  let failureCode='COLLECTION_FAILED';
  const entry=process.env.LEDGER_CLI_ENTRY;
  if(!entry||!path.isAbsolute(entry))throw new Error('Use the packaged Ledger application.');
  job={state:'running',message:'Measuring approved local activity…'};
  const child=spawn(process.execPath,[entry,'collect'],{cwd:root,env:process.env,stdio:['ignore','ignore','pipe'],windowsHide:true});
  // Only recognize fixed error categories. Do not save or return raw stderr,
  // which may contain private paths or provider details.
  child.stderr?.on('data',chunk=>{
    const line=String(chunk);
    if(line.includes('Another Ledger measurement is running'))failureCode='COLLECTOR_BUSY';
    else if(/EACCES|EPERM/.test(line))failureCode='ACCESS_DENIED';
    else if(/ENOSPC/.test(line))failureCode='DISK_FULL';
  });
  child.once('error',()=>{job={state:'error',message:'Could not start the collector. Reopen or reinstall Ledger.',code:'START_FAILED'};});
  child.once('close',async code=>{
    const s=read(snapshotFile);
    if(code===0&&s&&s.isSampleData===false&&verifySnapshot(s).valid&&matchesConsent(s,loadConsent().config)&&s.signature.payloadSha256!==previousDigest){
      if(publicRefresh){job={state:'running',message:'Checking public update permission…'};await syncPublic();}
      job={state:'ready',message:s.totals?.totalTokens>0?'Signed activity record ready.':'No usage was found. Check the selected tools and run a new measurement.',code:s.totals?.totalTokens>0?'READY':'NO_USAGE'};
    }else{job={state:'error',code:code===0?'NO_NEW_RECORD':failureCode,message:code===0?'No new signed record was produced. The displayed record, if any, is from an earlier measurement.':failureCode==='COLLECTOR_BUSY'?'Another measurement is running. Try again when it finishes.':failureCode==='ACCESS_DENIED'?'A file or directory could not be accessed. Check permissions and try again.':failureCode==='DISK_FULL'?'Free local disk space and retry.':'Measurement did not finish. Existing records may still be present.'};}
  });
}
async function startPair(){
  const {privateKeyPem}=loadOrCreateDeviceKey();
  const {base64:publicKey,keyId}=publicKeyFrom(privateKeyPem);
  let p=read(pendingFile);
  const credential=read(credentialFile);
  if(!p||p.keyId!==keyId||p.expiresAt<=Date.now()||credential?.secret===p.secret){
    const secret=random();
    const statement={keyId,nonce:random(),publicKey,secretHash:sha(secret),scope:'ledger_device_pair_v1'};
    const r=await remote('device-pair/start','POST',{...statement,proof:signStatement(statement,privateKeyPem)});
    if(!/^[a-f0-9]{64}$/.test(r?.pairingId)||typeof r.expiresIn!=='number'||r.expiresIn<=0||r.expiresIn>600)throw new Error('Invalid pairing response.');
    p={pairingId:r.pairingId,secret,keyId,expiresAt:Date.now()+r.expiresIn*1000};save(pendingFile,p);
  }
  return {url:ORIGIN+'/account?pair='+p.pairingId,keyId:p.keyId};
}
async function claimPair(){
  const p=read(pendingFile);
  if(!p||p.expiresAt<=Date.now())throw new Error('Start a new device connection.');
  const r=await remote('device-pair/claim','POST',{pairingId:p.pairingId,secret:p.secret});
  if(r?.status==='pending')return {status:'pending'};
  if(r?.status!=='paired'||r.keyId!==p.keyId)throw new Error('Device connection was not confirmed.');
  save(credentialFile,{keyId:p.keyId,secret:p.secret,pairedAt:new Date().toISOString()});
  return {status:'paired'};
}
async function review(){
  const s=snapshot(),c=read(credentialFile);
  if(!c||c.keyId!==s.signature.keyId||! /^[a-f0-9]{64}$/.test(c.secret))throw new Error('Connect the signing device first.');
  const a=await remote('publish/v1/me','GET',undefined,c.secret);
  if(!/^[a-z0-9][a-z0-9-]{1,38}$/.test(a?.handle||''))throw new Error('Account handle unavailable.');
  reviewedDigest=s.signature.payloadSha256; reviewedHandle=a.handle;
  return {snapshot:s,handle:a.handle,digest:reviewedDigest};
}
async function publish(data:any){
  const s=snapshot(),c=read(credentialFile);
  if(!c||c.keyId!==s.signature.keyId||! /^[a-f0-9]{64}$/.test(c.secret))throw new Error('Connect the signing device first.');
  if(data.consent!==true||data.digest!==reviewedDigest||data.handle!==reviewedHandle||s.signature.payloadSha256!==reviewedDigest)throw new Error('Review this exact record again before publishing.');
  const r=await remote('publish/v1/publish','POST',{handle:reviewedHandle,snapshot:s,publicationConsent:true,consentVersion:'managed-public-v1',payloadSha256:reviewedDigest},c.secret);
  if(r?.status!=='published'||r.payloadSha256!==reviewedDigest)throw new Error('Publication was not confirmed.');
  const check=await remote('publish/v1/snapshots/'+reviewedHandle);
  if(!verifySnapshot(check).valid||check.signature?.payloadSha256!==reviewedDigest)throw new Error('Public readback failed. Check your account before retrying.');
  const url=ORIGIN+'/u/'+reviewedHandle;reviewedDigest='';reviewedHandle='';
  return {url};
}

const server=createServer(async(req,res)=>{
  // Never serve remote origins, wildcard hosts, or cross-site API requests.
  const host=req.headers.host;
  if(host!==address.replace('http://','')){reply(res,403,{error:'Invalid host.'});return;}
  const route=req.url||'/';
  if(req.method==='GET'&&route==='/'){
    const nonce=random();
    res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','referrer-policy':'no-referrer','x-frame-options':'DENY','x-content-type-options':'nosniff',
      'content-security-policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"});
    res.end(renderDesktop(nonce));return;
  }
  if(!route.startsWith('/api/')||req.headers.authorization!=='Bearer '+token){reply(res,403,{error:'Open Ledger from its launcher.'});return;}
  if(req.method==='GET'&&route==='/api/state'){try{reply(res,200,getState());}catch{reply(res,500,{error:'Local records unavailable.'});}return;}
  if(req.method!=='POST'||req.headers.origin!==address){reply(res,403,{error:'Invalid origin.'});return;}
  if(mutation){reply(res,409,{error:'Another operation is in progress.'});return;}
  mutation=true;
  try{
    const data=await body(req);
    if(job.state==='running' && route!=='/api/quit' && route!=='/api/refresh' && route!=='/api/public-refresh' && route!=='/api/background')throw new Error('Wait for local measurement to finish.');
    if(route==='/api/measure'){measure(data);reply(res,200,{ok:true});}
    else if(route==='/api/measure-again'){approvedScope();launchCollection();reply(res,200,{ok:true});}
    else if(route==='/api/check-update'){reply(res,200,await checkUpdate());}
    else if(route==='/api/refresh'){reply(res,200,setRefresh(data));}
    else if(route==='/api/background'){
      if(data.enabled===false){reply(res,200,disableBackground());}
      else {
        if(data.enabled!==true||job.state==='running')throw Error('Finish current measurement before enabling background collection.');
        snapshot();
        const result=withCollectionLock(()=>enableBackground(data.consent));
        stopRefresh();reply(res,200,result);
      }
    }
    else if(route==='/api/public-refresh'){if(job.state==='running'&&data.enabled!==false)throw new Error('Wait for measurement to finish.');reply(res,200,await enablePublicRefresh(data));}
    else if(route==='/api/pair/start'){reply(res,200,await startPair());}
    else if(route==='/api/pair/claim'){reply(res,200,await claimPair());}
    else if(route==='/api/review'){reply(res,200,await review());}
    else if(route==='/api/publish'){reply(res,200,await publish(data));}
    else if(route==='/api/quit'){if(job.state==='running')throw new Error('Measurement is running.');stopRefresh();reply(res,200,{ok:true});server.close();}
    else reply(res,404,{error:'Unknown action.'});
  }catch(e){reply(res,400,{error:e instanceof Error?e.message:'Operation failed.'});}
  finally{mutation=false;}
});
server.listen(0,'127.0.0.1',()=>{
  const a=server.address();if(!a||typeof a==='string')throw new Error('Local server unavailable.');
  address='http://127.0.0.1:'+a.port;
  const url=address+'/#'+token;
  console.log('Ledger is running locally. Open '+url);
  // URL consists only of generated loopback address and random hex.
  if(process.env.LEDGER_DESKTOP_NO_OPEN==='1')return;
  const command=process.platform==='win32'?'rundll32.exe':process.platform==='darwin'?'open':'xdg-open';
  const args=process.platform==='win32'?['url.dll,FileProtocolHandler',url]:[url];
  const child=spawn(command,args,{stdio:'ignore',detached:true,windowsHide:true});
  child.on('error',()=>console.log('Open the local URL in your browser manually.'));
  child.unref();
});

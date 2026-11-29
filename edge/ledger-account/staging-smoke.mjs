// STAGING ONLY. Never use this entrypoint with production bindings.
// Invokes the real Worker request handlers with an ephemeral synthetic Oort
// handoff and temporary account, then removes all generated database records.
import worker from './index.mjs';
import {canonical,verifyHostedSnapshot} from './validate-snapshot.mjs';
const ORIGIN='https://ledger.imagineqira.com';
const enc=new TextEncoder();
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const sha=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
const b64url=b=>b64(b).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export default {async fetch(req,env){
 if(new URL(req.url).pathname!=='/synthetic-smoke'||req.method!=='GET')return new Response('Staging smoke only',{status:404});
 const id='synthetic-'+random().slice(0,16),secret=random(),stage={DB:env.DB,OORT_SSO_SECRET:secret};
 const checks=[];let cookie='',device='',keyId='';
 async function call(route,method='GET',data,mode='none'){
   const headers={origin:ORIGIN,...(data===undefined?{}:{'content-type':'application/json'}),...(mode==='browser'?{cookie}:mode==='device'?{authorization:'Bearer '+device}:{})};
   return worker.fetch(new Request(ORIGIN+route,{method,headers,...(data===undefined?{}:{body:JSON.stringify(data)})}),stage);
 }
 async function check(label,response,expected){
   const code=response.status;
   let data=null;try{data=await response.clone().json();}catch{}
   checks.push({label,status:code,passed:code===expected,...(code!==expected?{error:data?.error||'unexpected_status'}:{})});
   if(code!==expected)throw new Error(label+' expected '+expected+', got '+code);
   return data;
 }
 try{
   const h=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
   const handoff={iss:'https://oortstack.com',aud:'ledger',kind:'handoff',sub:id,username:id,email:id+'@example.invalid',displayName:'Synthetic Test',avatarUrl:null,exp:Date.now()+60000};
   const encoded=b64url(enc.encode(JSON.stringify(handoff)));
   const token=encoded+'.'+b64url(await crypto.subtle.sign('HMAC',h,enc.encode(encoded)));
   const login=await call('/api/oort/callback?token='+encodeURIComponent(token)+'&next=%2Faccount');
   await check('synthetic Oort handoff',login,302);
   cookie=login.headers.get('set-cookie')?.split(';')[0]||'';
   await check('authenticated account',await call('/api/account/me','GET',undefined,'browser'),200);
   const keys=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
   const publicKey=b64(await crypto.subtle.exportKey('spki',keys.publicKey));
   keyId=(await sha(publicKey)).slice(0,16);device=random();
   const statement={keyId,nonce:random(),publicKey,secretHash:await sha(device),scope:'ledger_device_pair_v1'};
   const proof=b64(await crypto.subtle.sign('Ed25519',keys.privateKey,enc.encode(canonical(statement))));
   const p=await check('pairing start',await call('/api/device-pair/start','POST',{...statement,proof}),201);
   const pairing={pairingId:p.pairingId,secret:device};
   await check('claim before approval denied',await call('/api/device-pair/claim','POST',pairing),202);
   await check('browser approval',await call('/api/device-pair/approve','POST',{pairingId:p.pairingId,approve:true},'browser'),200);
   await check('device credential claim',await call('/api/device-pair/claim','POST',pairing),200);
   const make=async(n,offset)=>{
     const timestamp=new Date(Date.now()+offset).toISOString();
     const totals={inputTokens:n,outputTokens:0,cacheCreationTokens:0,cacheReadTokens:0,cachedTokens:0,freshTokens:n,totalTokens:n,estimatedCostUsd:null};
     const s={generatedAt:timestamp,timezone:'UTC',source:'local_mac_sanitized_ccusage',collectorVersion:'0.2.0',isSampleData:false,totals,providers:{},daily:[],qiraProjects:[],scanner:{rootsChecked:0,allowlistedProjects:0,foundProjects:0,privacyMode:'allowlist_no_paths'},warnings:[],measurement:{classes:{},exactTotalTokens:n,estimatedOnly:{costUsd:null,costMicroUsd:null},note:'Synthetic staging fixture'},privacy:{rawContentPersisted:false,allowlistPublication:true,eligibleForAggregateSync:true,fieldsPublished:['totals'],fieldsWithheld:[],sourcesDisabled:[]},verification:{schemaVersion:'1.0.0',canonicalSchemaVersion:'2.0.0',snapshotSha256:null,rawLogsPublished:false,gitCommit:null,proves:'Synthetic test'},sourceOfTruth:'event_ledger',providerConfidence:{}};
     const header={algorithm:'ed25519',issuedAt:timestamp,keyId,nonce:random(),payloadSha256:await sha(canonical(s)),scope:'published_snapshot',signatureVersion:'1.0.0'};
     s.signature={...header,publicKey,signature:b64(await crypto.subtle.sign('Ed25519',keys.privateKey,enc.encode(canonical(header)))),canonicalizationSpec:'RFC8785-subset',proves:'Device integrity',doesNotProve:['Identity']};
     if(!await verifyHostedSnapshot(s))throw new Error('Synthetic snapshot failed actual schema/privacy/signature validation');
     return s;
   };
   const first=await make(10,0),second=await make(20,1000);
   const publish={handle:id,snapshot:first,publicationConsent:true,consentVersion:'managed-public-v1',payloadSha256:first.signature.payloadSha256};
   await check('publication without consent rejected',await call('/api/publish/v1/publish','POST',{...publish,publicationConsent:false},'device'),400);
   await check('publish signed snapshot',await call('/api/publish/v1/publish','POST',publish,'device'),200);
   const readback=await check('public snapshot retrieval',await call('/api/publish/v1/snapshots/'+id),200);
   if(readback.signature.payloadSha256!==first.signature.payloadSha256)throw new Error('Public snapshot digest mismatch');
   const dir=await check('directory retrieval',await call('/api/publish/v1/directory'),200);
   if(!dir.members.some(m=>m.handle===id))throw new Error('Directory does not contain synthetic record');
   await check('sync without independent grant denied',await call('/api/publish/v1/sync','POST',{snapshot:second},'device'),409);
   await check('grant public refresh',await call('/api/publish/v1/sync-consent','POST',{enabled:true,consent:true,payloadSha256:first.signature.payloadSha256},'browser'),200);
   await check('automatic scoped update',await call('/api/publish/v1/sync','POST',{snapshot:second},'device'),200);
   const refreshed=await check('updated snapshot retrieval',await call('/api/publish/v1/snapshots/'+id),200);
   if(refreshed.signature.payloadSha256!==second.signature.payloadSha256)throw new Error('Updated snapshot digest mismatch');
   await check('withdraw profile',await call('/api/publish/v1/unpublish','POST',{},'browser'),200);
   await check('withdrawn snapshot absent',await call('/api/publish/v1/snapshots/'+id),404);
   await check('no resurrection through sync',await call('/api/publish/v1/sync','POST',{snapshot:second},'device'),409);
   await check('revoke device',await call('/api/device-pair/revoke','POST',{keyId,confirm:true},'browser'),200);
   await check('revoked credential rejected',await call('/api/publish/v1/me','GET',undefined,'device'),401);
   await check('delete account',await call('/api/account','DELETE',undefined,'browser'),200);
   return Response.json({passed:true,checks},{headers:{'cache-control':'no-store'}});
 }catch(e){return Response.json({passed:false,checks,error:String(e)},{status:500,headers:{'cache-control':'no-store'}});}
 finally{
   await env.DB.batch([
     env.DB.prepare('DELETE FROM ledger_sync_grants WHERE user_id=?').bind(id),
     env.DB.prepare('DELETE FROM ledger_hosted_snapshots WHERE user_id=?').bind(id),
     env.DB.prepare('DELETE FROM ledger_device_pairings WHERE key_id=?').bind(keyId),
     env.DB.prepare('DELETE FROM ledger_paired_devices WHERE user_id=?').bind(id),
     env.DB.prepare('DELETE FROM ledger_accounts WHERE oort_user_id=?').bind(id)
   ]);
 }
}};

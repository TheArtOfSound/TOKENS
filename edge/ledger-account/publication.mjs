import { verifyHostedSnapshot, canonical } from './validate-snapshot.mjs';
const ORIGIN='https://ledger.imagineqira.com';
const LIMIT=512*1024;
const enc=new TextEncoder();
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const json=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}});
const fail=(code,message,status=400)=>json({error:{code,message}},status);
const handleOK=h=>typeof h==='string'&&/^[a-z0-9][a-z0-9-]{1,38}$/.test(h);
async function readBody(req){
  if(!req.body)return null;
  const r=req.body.getReader(),chunks=[];let size=0;
  try{
    for(;;){const {done,value}=await r.read();if(done)break;size+=value.byteLength;if(size>LIMIT+8192){await r.cancel();return null;}chunks.push(value);}
    const bytes=new Uint8Array(size);let off=0;for(const c of chunks){bytes.set(c,off);off+=c.length;}
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  }catch{return null;}finally{r.releaseLock();}
}
async function auth(req,env,resolveSession){
  const header=req.headers.get('authorization')||'';
  if(header){
    const match=/^Bearer ([a-f0-9]{64})$/.exec(header);
    if(!match)return null;
    const device=await env.DB.prepare('SELECT d.*,a.handle FROM ledger_paired_devices d JOIN ledger_accounts a ON a.oort_user_id=d.user_id WHERE d.token_hash=? AND d.expires_at>?').bind(await sha(match[1]),Date.now()).first();
    return device?{user:device.user_id,handle:device.handle,keyId:device.key_id,tokenHash:device.token_hash}:null;
  }
  if(req.method!=='GET'&&req.headers.get('origin')!==ORIGIN)return null;
  const a=await resolveSession(req,env);
  return a?{user:a.oort_user_id,handle:a.handle,keyId:null,tokenHash:null}:null;
}
// The user approves subsequent measurements, not changes to identity, work,
 // project details, source selection, or publication fields. Fail closed on expansion.
export async function scopeDigest(s){
  const {activity,efficiency,...profile}=s.profile||{};
  return sha(canonical({topLevel:Object.keys(s).sort(),privacy:s.privacy,
    profile,activityFields:Object.keys(activity||{}).sort(),efficiencyFields:Object.keys(efficiency||{}).sort(),
    providers:Object.keys(s.providers||{}).sort(),dailyProviders:[...new Set((s.daily||[]).map(d=>d.provider))].sort(),
    qiraProjects:s.qiraProjects||[],imported:s.imported||null,durability:s.durability||null,
    schemaVersion:s.verification?.schemaVersion,collectorVersion:s.collectorVersion,source:s.source}));
}
function member(row){
  const s=JSON.parse(row.snapshot_json),i=s.profile?.identity||{};
  return {handle:row.handle,displayName:i.displayName||row.handle,headline:i.headline||'AI activity record',
    location:i.location||null,availability:i.availability||null,workCategories:i.workCategories||[],links:i.links||[],
    snapshotUrl:'/api/publish/v1/snapshots/'+row.handle,hosting:'ledger',state:'published',
    publishedAt:new Date(row.published_at).toISOString(),keyId:row.key_id};
}
async function isReserved(handle){
  // Preserve every existing legacy registry member. Network failures fail closed.
  const r=await fetch(ORIGIN+'/data/profiles/index.json',{cache:'no-store',redirect:'manual',signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw new Error('Legacy registry unavailable');
  const data=await r.json();
  if(!Array.isArray(data.members))throw new Error('Legacy registry malformed');
  return data.members.some(m=>m.handle===handle);
}
export async function handlePublication(req,env,resolveSession){
  const p=new URL(req.url).pathname,method=req.method;
  if(!p.startsWith('/api/publish/v1/'))return null;
  if(p==='/api/publish/v1/health'&&method==='GET'){
    await env.DB.prepare('SELECT 1 FROM ledger_hosted_snapshots LIMIT 1').all();
    return json({status:'ok',service:'ledger-managed-publication',version:1});
  }
  if(p==='/api/publish/v1/directory'&&method==='GET'){
    const rows=await env.DB.prepare('SELECT s.* FROM ledger_hosted_snapshots s JOIN ledger_accounts a ON a.oort_user_id=s.user_id AND a.handle=s.handle ORDER BY s.published_at DESC LIMIT 200').all();
    return json({updatedAt:new Date().toISOString(),members:rows.results.map(member)});
  }
  const match=/^\/api\/publish\/v1\/snapshots\/([a-z0-9][a-z0-9-]{1,38})$/.exec(p);
  if(match&&method==='GET'){
    const row=await env.DB.prepare('SELECT s.snapshot_json FROM ledger_hosted_snapshots s JOIN ledger_accounts a ON a.oort_user_id=s.user_id AND a.handle=s.handle WHERE s.handle=?').bind(match[1]).first();
    return row?new Response(row.snapshot_json,{headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}}):fail('NOT_FOUND','Profile not published.',404);
  }
  const actor=await auth(req,env,resolveSession);
  if(!actor)return fail('UNAUTHORIZED','Sign in or pair your device first.',401);
  if(p==='/api/publish/v1/me'&&method==='GET'){
    const row=await env.DB.prepare('SELECT handle,digest,published_at FROM ledger_hosted_snapshots WHERE user_id=? AND handle=?').bind(actor.user,actor.handle).first();
    const grant=row?await env.DB.prepare('SELECT key_id,granted_at FROM ledger_sync_grants WHERE user_id=? AND handle=?').bind(actor.user,actor.handle).first():null;
    return json({handle:actor.handle,published:!!row,payloadSha256:row?.digest||null,profileUrl:row?ORIGIN+'/u/'+row.handle:null,autoSync:!!grant&&(!actor.keyId||grant.key_id===actor.keyId)});
  }
  if(p==='/api/publish/v1/sync-consent'&&method==='POST'){
    if(actor.keyId)return fail('BROWSER_REQUIRED','Change public refresh permission in your account.',403);
    const data=await readBody(req);
    if(data?.enabled===false){
      await env.DB.prepare('DELETE FROM ledger_sync_grants WHERE user_id=?').bind(actor.user).run();
      return json({autoSync:false});
    }
    if(data?.enabled!==true||data.consent!==true)return fail('CONSENT_REQUIRED','Explicit automatic public refresh consent is required.');
    const row=await env.DB.prepare('SELECT * FROM ledger_hosted_snapshots WHERE user_id=? AND handle=?').bind(actor.user,actor.handle).first();
    if(!row||row.digest!==data.payloadSha256)return fail('REVIEW_REQUIRED','Reload your current public profile before granting refresh permission.',409);
    const scope=await scopeDigest(JSON.parse(row.snapshot_json));
    const result=await env.DB.prepare('INSERT INTO ledger_sync_grants (user_id,handle,key_id,scope_digest,granted_at) SELECT s.user_id,s.handle,s.key_id,?,? FROM ledger_hosted_snapshots s JOIN ledger_accounts a ON a.oort_user_id=s.user_id AND a.handle=s.handle JOIN ledger_paired_devices d ON d.key_id=s.key_id AND d.user_id=s.user_id WHERE s.user_id=? AND s.handle=? AND s.digest=? AND d.expires_at>? ON CONFLICT(user_id) DO UPDATE SET handle=excluded.handle,key_id=excluded.key_id,scope_digest=excluded.scope_digest,granted_at=excluded.granted_at')
      .bind(scope,Date.now(),actor.user,actor.handle,row.digest,Date.now()).run();
    if(result.meta.changes!==1)return fail('DEVICE_REQUIRED','Connect the current signing device first.',409);
    return json({autoSync:true});
  }
  if(p==='/api/publish/v1/sync'&&method==='POST'){
    if(!actor.keyId)return fail('DEVICE_REQUIRED','A paired collector is required.',403);
    const data=await readBody(req),s=data?.snapshot;
    if(!s||enc.encode(JSON.stringify(s)).length>LIMIT||!await verifyHostedSnapshot(s))return fail('INVALID_SNAPSHOT','A valid sanitized signed record is required.');
    if(s.signature.keyId!==actor.keyId)return fail('KEY_MISMATCH','Different signing device.',403);
    const scope=await scopeDigest(s),now=Date.now();
    const result=await env.DB.prepare('UPDATE ledger_hosted_snapshots SET snapshot_json=?,digest=?,generated_at=?,published_at=? WHERE user_id=? AND handle=? AND key_id=? AND generated_at<? AND EXISTS (SELECT 1 FROM ledger_sync_grants g WHERE g.user_id=ledger_hosted_snapshots.user_id AND g.handle=ledger_hosted_snapshots.handle AND g.key_id=ledger_hosted_snapshots.key_id AND g.scope_digest=?) AND EXISTS (SELECT 1 FROM ledger_paired_devices d JOIN ledger_accounts a ON a.oort_user_id=d.user_id WHERE d.key_id=ledger_hosted_snapshots.key_id AND d.user_id=ledger_hosted_snapshots.user_id AND d.token_hash=? AND d.public_key=? AND d.expires_at>? AND a.handle=ledger_hosted_snapshots.handle)')
      .bind(JSON.stringify(s),s.signature.payloadSha256,Date.parse(s.generatedAt),now,actor.user,actor.handle,actor.keyId,Date.parse(s.generatedAt),scope,actor.tokenHash,s.signature.publicKey,now).run();
    if(result.meta.changes!==1)return fail('SYNC_PAUSED','Refresh permission is missing, the record is unchanged, or its approved scope changed. Review the new record manually.',409);
    return json({status:'synced',payloadSha256:s.signature.payloadSha256,profileUrl:ORIGIN+'/u/'+actor.handle});
  }
  if(p==='/api/publish/v1/unpublish'&&method==='POST'){
    if(actor.keyId)return fail('BROWSER_REQUIRED','Use your account page to withdraw a public record.',403);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM ledger_sync_grants WHERE user_id=?').bind(actor.user),
      env.DB.prepare('DELETE FROM ledger_hosted_snapshots WHERE user_id=?').bind(actor.user)
    ]);
    return json({status:'unpublished'});
  }
  if(p!=='/api/publish/v1/publish'||method!=='POST')return fail('NOT_FOUND','Unknown endpoint.',404);
  const data=await readBody(req);
  if(!data||data.publicationConsent!==true||data.consentVersion!=='managed-public-v1')return fail('CONSENT_REQUIRED','Explicit managed-publication consent is required.');
  if(!handleOK(data.handle)||data.handle!==actor.handle)return fail('HANDLE_MISMATCH','Publish using your owned account handle.',409);
  const s=data.snapshot;
  if(!s||enc.encode(JSON.stringify(s)).length>LIMIT||!await verifyHostedSnapshot(s))return fail('INVALID_SNAPSHOT','Choose a valid signed, sanitized Ledger record.');
  if(data.payloadSha256!==s.signature.payloadSha256)return fail('CONSENT_MISMATCH','Consent must reference the reviewed snapshot.');
  if(actor.keyId&&actor.keyId!==s.signature.keyId)return fail('KEY_MISMATCH','This snapshot belongs to a different device.',403);
  const key=await env.DB.prepare('SELECT key_id FROM ledger_paired_devices WHERE key_id=? AND user_id=? AND public_key=? AND expires_at>?').bind(s.signature.keyId,actor.user,s.signature.publicKey,Date.now()).first();
  if(!key)return fail('DEVICE_REQUIRED','Pair the device that signed this snapshot first.',403);
  if(await isReserved(actor.handle))return fail('LEGACY_HANDLE','This handle belongs to a legacy registry entry; migration is required.',409);
  const now=Date.now(),generated=Date.parse(s.generatedAt);
  // Recheck ownership/key in the atomic write to avoid account/delete races.
  const write=env.DB.prepare(
    'INSERT INTO ledger_hosted_snapshots (user_id,handle,key_id,snapshot_json,digest,generated_at,published_at,consent_version) SELECT a.oort_user_id,a.handle,d.key_id,?,?,?,?,? FROM ledger_accounts a JOIN ledger_paired_devices d ON d.user_id=a.oort_user_id WHERE a.oort_user_id=? AND a.handle=? AND d.key_id=? AND d.public_key=? AND d.expires_at>? AND (? IS NULL OR d.token_hash=?) ON CONFLICT(user_id) DO UPDATE SET handle=excluded.handle,key_id=excluded.key_id,snapshot_json=excluded.snapshot_json,digest=excluded.digest,generated_at=excluded.generated_at,published_at=excluded.published_at,consent_version=excluded.consent_version WHERE excluded.generated_at>ledger_hosted_snapshots.generated_at OR excluded.digest=ledger_hosted_snapshots.digest'
  ).bind(JSON.stringify(s),s.signature.payloadSha256,generated,now,data.consentVersion,actor.user,actor.handle,s.signature.keyId,s.signature.publicKey,now,actor.tokenHash,actor.tokenHash);
  const [result]=await env.DB.batch([write,env.DB.prepare('DELETE FROM ledger_sync_grants WHERE user_id=?').bind(actor.user)]);
  if(result.meta.changes!==1)return fail('STALE_OR_UNAUTHORIZED','Record is older than the public snapshot or device access changed.',409);
  return json({status:'published',handle:actor.handle,profileUrl:ORIGIN+'/u/'+actor.handle,snapshotUrl:ORIGIN+'/api/publish/v1/snapshots/'+actor.handle,payloadSha256:s.signature.payloadSha256,publishedAt:new Date(now).toISOString()});
}

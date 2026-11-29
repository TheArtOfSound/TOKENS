// Integration module for the existing ledger-account Worker.
// Pairing alone grants NO permission to upload or publish a snapshot.
// The host supplies its existing cookie-backed resolveSession implementation.
const enc = new TextEncoder();
const TTL = 10 * 60 * 1000;
const DEVICE_TTL = 30 * 24 * 60 * 60 * 1000;
const ORIGIN = 'https://ledger.imagineqira.com';
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
const sha = async value => hex(await crypto.subtle.digest('SHA-256', enc.encode(value)));
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const json = (body, status=200) => Response.json(body, {status, headers:{'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}});
const invalid = () => json({error:'invalid_pairing_request'},400);
const tokenShape = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const bytes = value => Uint8Array.from(atob(value), char => char.charCodeAt(0));
function canonical(obj) { return '{'+Object.keys(obj).sort().map(key=>JSON.stringify(key)+':'+JSON.stringify(obj[key])).join(',')+'}'; }
async function body(request) {
  // Enforce an actual streaming bound, not only Content-Length.
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks = []; let size = 0;
  try {
    for (;;) {
      const {done,value} = await reader.read(); if(done) break;
      size += value.byteLength;
      if(size>8192){await reader.cancel();return null;}
      chunks.push(value);
    }
    const data=new Uint8Array(size);let offset=0;
    for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.byteLength;}
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));
  } catch {return null;} finally {reader.releaseLock();}
}

export async function verifyPairingProof(input) {
  try {
    const {keyId,publicKey,secretHash,nonce,proof}=input;
    if(typeof keyId!=='string'||!/^[a-f0-9]{16}$/.test(keyId)||typeof publicKey!=='string'||publicKey.length>128||
       typeof proof!=='string'||proof.length>128||!tokenShape(secretHash)||!tokenShape(nonce))return false;
    if((await sha(publicKey)).slice(0,16)!==keyId)return false;
    const key=await crypto.subtle.importKey('spki',bytes(publicKey),{name:'Ed25519'},false,['verify']);
    return await crypto.subtle.verify('Ed25519',key,bytes(proof),enc.encode(canonical({keyId,nonce,publicKey,secretHash,scope:'ledger_device_pair_v1'})));
  } catch {return false;}
}

/** Returns null when the route belongs to another handler. */
export async function handlePairing(request, env, resolveSession) {
  const route=new URL(request.url).pathname;
  if(!route.startsWith('/api/device-pair/'))return null;
  const method=request.method;
  const now=Date.now();
  if(route==='/api/device-pair/start'&&method==='POST'){
    const input=await body(request);
    if(!input||!await verifyPairingProof(input))return invalid();
    // Bound the lifetime of abandoned pairings. The signed nonce is unique.
    await env.DB.prepare('DELETE FROM ledger_device_pairings WHERE expires_at < ?').bind(now).run();
    const existing=await env.DB.prepare('SELECT id FROM ledger_device_pairings WHERE nonce=?').bind(input.nonce).first();
    if(existing)return json({error:'pairing_nonce_used'},409);
    const id=random();
    try{
      await env.DB.prepare('INSERT INTO ledger_device_pairings (id,nonce,key_id,public_key,secret_hash,expires_at) VALUES (?,?,?,?,?,?)')
        .bind(id,input.nonce,input.keyId,input.publicKey,input.secretHash,now+TTL).run();
    }catch{return json({error:'pairing_conflict'},409);}
    return json({pairingId:id,verificationUrl:ORIGIN+'/account?pair='+id,expiresIn:TTL/1000},201);
  }
  if(route==='/api/device-pair/inspect'&&method==='POST'){
    if(request.headers.get('origin')!==ORIGIN)return json({error:'origin_not_allowed'},403);
    const account=await resolveSession(request,env);
    if(!account)return json({error:'sign_in_required'},401);
    const input=await body(request);
    if(!tokenShape(input?.pairingId))return invalid();
    const row=await env.DB.prepare('SELECT key_id,expires_at,approved_user_id FROM ledger_device_pairings WHERE id=? AND expires_at>?').bind(input.pairingId,now).first();
    if(!row||row.approved_user_id)return json({error:'pairing_unavailable'},404);
    return json({keyId:row.key_id,expiresAt:row.expires_at,handle:account.handle});
  }
  if(route==='/api/device-pair/approve'&&method==='POST'){
    if(request.headers.get('origin')!==ORIGIN)return json({error:'origin_not_allowed'},403);
    const account=await resolveSession(request,env);
    if(!account)return json({error:'sign_in_required'},401);
    const input=await body(request);
    if(!tokenShape(input?.pairingId)||input.approve!==true)return invalid();
    const result=await env.DB.prepare('UPDATE ledger_device_pairings SET approved_user_id=?, approved_at=? WHERE id=? AND expires_at>? AND approved_user_id IS NULL')
      .bind(account.oort_user_id,now,input.pairingId,now).run();
    if(result.meta.changes!==1)return json({error:'pairing_unavailable'},409);
    return json({status:'approved',publicationConsent:false});
  }
  if(route==='/api/device-pair/claim'&&method==='POST'){
    const input=await body(request);
    if(!tokenShape(input?.pairingId)||!tokenShape(input?.secret))return invalid();
    const hash=await sha(input.secret);
    const row=await env.DB.prepare('SELECT * FROM ledger_device_pairings WHERE id=? AND secret_hash=? AND expires_at>?').bind(input.pairingId,hash,now).first();
    if(!row)return json({error:'pairing_unavailable'},404);
    if(!row.approved_user_id)return json({status:'pending'},202);
    // Idempotent retry: the client already holds the random secret, so the
    // server need not return or store a plaintext credential.
    const keyOwner=await env.DB.prepare('SELECT user_id,public_key FROM ledger_paired_devices WHERE key_id=?').bind(row.key_id).first();
    if(keyOwner&&(keyOwner.user_id!==row.approved_user_id||keyOwner.public_key!==row.public_key))return json({error:'device_key_conflict'},409);
    const existing=await env.DB.prepare('SELECT token_hash FROM ledger_paired_devices WHERE key_id=? AND user_id=?').bind(row.key_id,row.approved_user_id).first();
    if(existing&&existing.token_hash!==hash)return json({error:'device_already_paired'},409);
    if(!existing){
      try{
        await env.DB.prepare('INSERT INTO ledger_paired_devices (key_id,user_id,public_key,token_hash,created_at,expires_at) VALUES (?,?,?,?,?,?)')
          .bind(row.key_id,row.approved_user_id,row.public_key,hash,now,now+DEVICE_TTL).run();
      }catch{return json({error:'device_key_conflict'},409);}
    }
    return json({status:'paired',keyId:row.key_id,publicationConsent:false});
  }
  return json({error:'not_found'},404);
}

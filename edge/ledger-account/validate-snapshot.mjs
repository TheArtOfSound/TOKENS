import schema from './snapshot-schema.mjs';
import { scanForProhibited } from './secret-scan.mjs';
const enc=new TextEncoder();
const rec=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const sha=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));
const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const SUPPORTED=new Set(['$schema','$id','title','description','type','additionalProperties','required','properties','pattern','maxLength','enum','$ref','propertyNames','items','minimum','const','maxItems','$defs']);
const typeMatches=(v,t)=>t==='null'?v===null:t==='array'?Array.isArray(v):t==='object'?rec(v):t==='integer'?Number.isSafeInteger(v):t==='number'?typeof v==='number'&&Number.isFinite(v):typeof v===t;
// The canonical schema uses this explicitly supported subset. Unknown keywords fail closed.
export function validateSchema(v,s=schema,depth=0){
  if(depth>40||!rec(s)||Object.keys(s).some(k=>!SUPPORTED.has(k)))return false;
  if(s.$ref){const m=/^#\/\$defs\/([a-zA-Z0-9_-]+)$/.exec(s.$ref);return !!m&&!!schema.$defs[m[1]]&&validateSchema(v,schema.$defs[m[1]],depth+1);}
  if(s.type&&!(Array.isArray(s.type)?s.type:[s.type]).some(t=>typeMatches(v,t)))return false;
  if(s.enum&&!s.enum.includes(v))return false;
  if(Object.hasOwn(s,'const')&&v!==s.const)return false;
  if(typeof v==='string'){
    if(s.maxLength!==undefined&&Array.from(v).length>s.maxLength)return false;
    if(s.pattern&&!new RegExp(s.pattern,'u').test(v))return false;
  }
  if(typeof v==='number'&&(!Number.isFinite(v)||(s.minimum!==undefined&&v<s.minimum)))return false;
  if(Array.isArray(v)){
    if(s.maxItems!==undefined&&v.length>s.maxItems)return false;
    if(s.items&&!v.every(x=>validateSchema(x,s.items,depth+1)))return false;
  }
  if(rec(v)){
    if(s.required&&!s.required.every(k=>Object.hasOwn(v,k)))return false;
    for(const [k,x] of Object.entries(v)){
      if(s.propertyNames&&!validateSchema(k,s.propertyNames,depth+1))return false;
      if(s.properties&&Object.hasOwn(s.properties,k)){if(!validateSchema(x,s.properties[k],depth+1))return false;}
      else if(s.additionalProperties===false)return false;
      else if(rec(s.additionalProperties)&&!validateSchema(x,s.additionalProperties,depth+1))return false;
    }
  }
  return true;
}
export function canonical(v){
  if(v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number')return JSON.stringify(v);
  if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
  return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
}
export async function verifyHostedSnapshot(snapshot){
  try{
    if(!validateSchema(snapshot)||snapshot.isSampleData!==false||snapshot.privacy?.allowlistPublication!==true||
      snapshot.privacy?.rawContentPersisted!==false||snapshot.verification?.rawLogsPublished!==false)return false;
    if(scanForProhibited(snapshot).length)return false;
    const {signature:s,...payload}=snapshot;
    if(!s||s.algorithm!=='ed25519'||s.signatureVersion!=='1.0.0'||s.scope!=='published_snapshot'||
      !/^[a-f0-9]{16}$/.test(s.keyId)||!s.publicKey||!s.signature||
      (await sha(s.publicKey)).slice(0,16)!==s.keyId)return false;
    const generated=Date.parse(snapshot.generatedAt),issued=Date.parse(s.issuedAt);
    if(!Number.isFinite(generated)||!Number.isFinite(issued)||generated>Date.now()+300000||issued>Date.now()+300000)return false;
    if(await sha(canonical(payload))!==s.payloadSha256)return false;
    const header={algorithm:s.algorithm,issuedAt:s.issuedAt,keyId:s.keyId,nonce:s.nonce,payloadSha256:s.payloadSha256,scope:s.scope,signatureVersion:s.signatureVersion};
    const key=await crypto.subtle.importKey('spki',bytes(s.publicKey),{name:'Ed25519'},false,['verify']);
    return await crypto.subtle.verify('Ed25519',key,bytes(s.signature),enc.encode(canonical(header)));
  }catch{return false;}
}

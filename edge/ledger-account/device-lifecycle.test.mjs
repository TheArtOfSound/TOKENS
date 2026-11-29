import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { generateKeyPairSync, sign, createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { handlePairing } from './pairing.mjs';
import { handlePublication } from './publication.mjs';

const ORIGIN='https://ledger.imagineqira.com';
const sha=s=>createHash('sha256').update(s).digest('hex');
const random=()=>randomBytes(32).toString('hex');
const canonical=o=>'{'+Object.keys(o).sort().map(k=>JSON.stringify(k)+':'+JSON.stringify(o[k])).join(',')+'}';
test('pair, recover, revoke and reject stale credentials with real SQLite statements',async()=>{
  const sql=new DatabaseSync(':memory:');
  sql.exec('CREATE TABLE ledger_accounts (oort_user_id TEXT PRIMARY KEY,handle TEXT NOT NULL UNIQUE); INSERT INTO ledger_accounts VALUES (\'a\',\'test-a\'),(\'b\',\'test-b\');');
  for(const file of ['001-device-pairing.sql','002-hosted-publication.sql','003-public-sync.sql'])sql.exec(readFileSync(new URL('./migrations/'+file,import.meta.url),'utf8'));
  const DB={
    prepare(q){return {bind(...v){const s=sql.prepare(q);return {run:async()=>({meta:{changes:Number(s.run(...v).changes)}}),first:async()=>s.get(...v)||null,all:async()=>({results:s.all(...v)})};}};},
    async batch(stmts){sql.exec('BEGIN');try{const results=[];for(const s of stmts)results.push(await s.run());sql.exec('COMMIT');return results;}catch(e){sql.exec('ROLLBACK');throw e;}}
  };
  const env={DB};
  const session=user=>async()=>user?{oort_user_id:user,handle:'test-'+user}:null;
  async function pairRoute(route,data,user=null){
    return handlePairing(new Request(ORIGIN+'/api/device-pair/'+route,{method:data===undefined?'GET':'POST',headers:{origin:ORIGIN,'content-type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)})}),env,session(user));
  }
  async function check(secret){
    return handlePublication(new Request(ORIGIN+'/api/publish/v1/me',{headers:{authorization:'Bearer '+secret}}),env,session(null));
  }
  const {privateKey,publicKey:key}=generateKeyPairSync('ed25519');
  const publicKey=key.export({format:'der',type:'spki'}).toString('base64'),keyId=sha(publicKey).slice(0,16);
  async function start(){
    const secret=random(),statement={keyId,nonce:random(),publicKey,secretHash:sha(secret),scope:'ledger_device_pair_v1'};
    const proof=sign(null,Buffer.from(canonical(statement)),privateKey).toString('base64');
    const r=await pairRoute('start',{...statement,proof});assert.equal(r.status,201);
    return {secret,pairingId:(await r.json()).pairingId};
  }
  try{
    const first=await start();
    assert.equal((await pairRoute('claim',first)).status,202);
    assert.equal((await pairRoute('approve',{pairingId:first.pairingId,approve:true})).status,401);
    assert.equal((await pairRoute('approve',{pairingId:first.pairingId,approve:true},'a')).status,200);
    assert.equal((await pairRoute('claim',first)).status,200);
    assert.equal((await pairRoute('claim',first)).status,200);
    assert.equal((await check(first.secret)).status,200);
    const second=await start();
    assert.equal((await pairRoute('approve',{pairingId:second.pairingId,approve:true},'a')).status,200);
    // Model a subsequent approval even when the test clock shares a millisecond.
    sql.prepare('UPDATE ledger_device_pairings SET approved_at=approved_at+1 WHERE id=?').run(second.pairingId);
    assert.equal((await pairRoute('claim',second)).status,200);
    assert.equal((await check(first.secret)).status,401);
    assert.equal((await pairRoute('claim',first)).status,409);
    assert.equal((await check(second.secret)).status,200);
    assert.equal((await pairRoute('revoke',{keyId,confirm:true},'b')).status,200);
    assert.equal((await check(second.secret)).status,200);
    const devices=await (await pairRoute('devices',undefined,'a')).json();
    assert.equal(devices.devices.length,1);assert.equal(devices.devices[0].keyId,keyId);
    assert.equal((await pairRoute('revoke',{keyId,confirm:true},'a')).status,200);
    assert.equal((await check(second.secret)).status,401);
    assert.equal((await pairRoute('claim',second)).status,404);
    assert.deepEqual((await (await pairRoute('devices',undefined,'a')).json()).devices,[]);
  }finally{sql.close();}
});

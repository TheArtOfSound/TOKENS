import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { verifyPairingProof } from './pairing.mjs';

const sha = value => createHash('sha256').update(value).digest('hex');
const random = () => randomBytes(32).toString('hex');
const canonical = value => '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+JSON.stringify(value[key])).join(',')+'}';
function fixture(){
  const {privateKey,publicKey:key}=generateKeyPairSync('ed25519');
  const publicKey=key.export({format:'der',type:'spki'}).toString('base64');
  const statement={keyId:sha(publicKey).slice(0,16),nonce:random(),publicKey,secretHash:sha(random()),scope:'ledger_device_pair_v1'};
  return {...statement,proof:sign(null,Buffer.from(canonical(statement)),privateKey).toString('base64')};
}
test('valid key possession proof',async()=>assert.equal(await verifyPairingProof(fixture()),true));
test('altered nonce, secret binding and key fingerprint fail',async()=>{
  const good=fixture();
  for(const bad of [{...good,nonce:random()},{...good,secretHash:sha(random())},{...good,keyId:'0'.repeat(16)},{...good,proof:fixture().proof}]){
    assert.equal(await verifyPairingProof(bad),false);
  }
});
test('missing and malformed inputs fail closed',async()=>{
  for(const bad of [null,{}, {keyId:'bogus'}, {...fixture(),publicKey:'invalid'}])assert.equal(await verifyPairingProof(bad),false);
});

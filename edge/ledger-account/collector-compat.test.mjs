import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifyHostedSnapshot} from './validate-snapshot.mjs';
test('edge accepts the existing real collector-produced signed public snapshot',async()=>{
  const snapshot=JSON.parse(readFileSync(new URL('../../public/data/latest.json',import.meta.url),'utf8'));
  assert.equal(snapshot.isSampleData,false);
  assert.equal(await verifyHostedSnapshot(snapshot),true);
});

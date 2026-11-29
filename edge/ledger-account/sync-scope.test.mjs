import test from 'node:test';
import assert from 'node:assert/strict';
import { scopeDigest } from './publication.mjs';
const original={
  collectorVersion:'0.2.0',source:'local_mac_sanitized_ccusage',
  generatedAt:'2026-01-01T00:00:00.000Z',totals:{totalTokens:10},
  providers:{codex:{totalTokens:10}},daily:[{provider:'codex',date:'2026-01-01',totalTokens:10}],
  profile:{identity:{displayName:'Synthetic User',links:[]},work:{artifacts:[]},activity:{activeDays:1},efficiency:{cachedSharePct:0}},
  privacy:{fieldsPublished:['totals','providers','daily'],sourcesDisabled:['claude']},
  qiraProjects:[],verification:{schemaVersion:'1.0.0'},signature:{}
};
test('routine measurement changes preserve approved scope',async()=>{
  const next=structuredClone(original);next.generatedAt='2026-01-02T00:00:00.000Z';next.totals.totalTokens=20;next.daily.push({provider:'codex',date:'2026-01-02',totalTokens:10});next.profile.activity.activeDays=2;
  assert.equal(await scopeDigest(next),await scopeDigest(original));
});
test('new source, new publication fields, identity and project changes require review',async()=>{
  const baseline=await scopeDigest(original);
  for(const change of [
    s=>s.providers.claude={totalTokens:1},
    s=>s.daily.push({provider:'claude'}),
    s=>s.privacy.fieldsPublished.push('profileWork'),
    s=>s.privacy.sourcesDisabled=[],
    s=>s.profile.identity.displayName='Different User',
    s=>s.profile.work.artifacts.push({title:'New artifact'}),
    s=>s.qiraProjects.push({name:'New project'}),
    s=>s.telemetry={},
    s=>s.collectorVersion='0.3.0'
  ]){const s=structuredClone(original);change(s);assert.notEqual(await scopeDigest(s),baseline);}
});

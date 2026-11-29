import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { verifyHostedSnapshot } from '../edge/ledger-account/validate-snapshot.mjs';
const root=mkdtempSync(path.join(tmpdir(),'ledger-collector-fixture-'));
const packageRoot=path.resolve('dist-portable','ledger-'+process.platform+'-'+process.arch);
const entry=path.join(packageRoot,'app','ledger.js');
const runtime=path.join(packageRoot,'runtime',process.platform==='win32'?'node.exe':'node');
try{
  const logs=path.join(root,'synthetic-logs');
  mkdirSync(logs,{recursive:true});mkdirSync(path.join(root,'profile'),{recursive:true});
  writeFileSync(path.join(logs,'session.jsonl'),JSON.stringify({timestamp:new Date().toISOString(),sessionId:'fixture-session',message:{id:'fixture-call',model:'claude-sonnet-4',usage:{input_tokens:100,output_tokens:20,cache_read_input_tokens:30},content:'PRIVATE_FIXTURE_MUST_NOT_PUBLISH'}})+'\n');
  const sources=Object.fromEntries(['claude','codex','kimi','gemini','grok','opencode','amp','droid','codebuff','hermes','pi','goose','kilo','copilot','qwen','openclaw','projectScan'].map(k=>[k,k==='claude']));
  // Use the collector source inventory, then deny every
  // source except the explicitly created synthetic Claude file.
  const env={...process.env,LEDGER_BUNDLED:'1',LEDGER_CLI_ENTRY:entry,LEDGER_WORKSPACE:root,TOKENS_CACHE_DIR:path.join(root,'.tokens-cache'),TOKENS_CLAUDE_DIR:logs,TOKENS_CODEX_DIR:path.join(root,'empty'),TOKENS_GROK_DIR:path.join(root,'empty'),TOKENS_KIMI_DIR:path.join(root,'empty'),TOKENS_KEY_STORAGE:'file',TOKENS_SKIP_PROJECT_SCAN:'1',CCUSAGE_BIN:path.join(root,'not-installed')};
  writeFileSync(path.join(root,'profile','profile.json'),JSON.stringify({displayName:'Synthetic Collector',handle:'synthetic-collector',headline:'AI activity record',workCategories:[],links:[]}));
  writeFileSync(path.join(root,'profile','consent.json'),JSON.stringify({version:3,createdBy:'user',sources,fields:{totals:true,providers:true,daily:true,estimatedCost:true,models:true,qiraProjects:false,profileIdentity:true,profileActivity:true,profileWork:false},updatedAt:new Date().toISOString()}));
  execFileSync(runtime,[entry,'collect'],{cwd:root,env,stdio:'inherit',timeout:120000});
  const raw=readFileSync(path.join(root,'public','data','latest.json'),'utf8'),snapshot=JSON.parse(raw);
  assert.equal(snapshot.measurement.exactTotalTokens,150);
  assert.ok(!raw.includes('PRIVATE_FIXTURE_MUST_NOT_PUBLISH'));
  assert.equal(await verifyHostedSnapshot(snapshot),true,'Edge must accept fresh collector-produced evidence');
  console.log('Fresh collector-produced fixture accepted by hosted validation; raw content excluded.');
  // Collect two providers, then disable one without deleting historical data.
  const codex=path.join(root,'synthetic-codex');mkdirSync(codex,{recursive:true});
  writeFileSync(path.join(codex,'session.jsonl'),[
    {timestamp:new Date().toISOString(),type:'turn_context',payload:{model:'gpt-5-codex'}},
    {timestamp:new Date().toISOString(),type:'event_msg',payload:{type:'token_count',info:{last_token_usage:{input_tokens:200,cached_input_tokens:50,output_tokens:40}}}}
  ].map(x=>JSON.stringify(x)).join('\n')+'\n');
  const consentPath=path.join(root,'profile','consent.json');
  const config=JSON.parse(readFileSync(consentPath,'utf8'));
  config.sources.codex=true;writeFileSync(consentPath,JSON.stringify(config));
  const nextEnv={...env,TOKENS_CODEX_DIR:codex};
  execFileSync(runtime,[entry,'collect'],{cwd:root,env:nextEnv,stdio:'inherit',timeout:120000});
  const both=JSON.parse(readFileSync(path.join(root,'public','data','latest.json'),'utf8'));
  assert.equal(both.measurement.exactTotalTokens,390);
  config.sources.claude=false;writeFileSync(consentPath,JSON.stringify(config));
  execFileSync(runtime,[entry,'collect'],{cwd:root,env:nextEnv,stdio:'inherit',timeout:120000});
  const scoped=JSON.parse(readFileSync(path.join(root,'public','data','latest.json'),'utf8'));
  assert.equal(scoped.measurement.exactTotalTokens,240);
  assert.deepEqual(Object.keys(scoped.providers),['codex']);
  assert.ok(scoped.daily.every(d=>d.provider==='codex'));
  assert.ok(scoped.telemetry?.hierarchy.every(d=>d.provider==='codex'));
  assert.ok(scoped.privacy.sourcesDisabled.includes('claude'));
  assert.equal(await verifyHostedSnapshot(scoped),true);
  console.log('Disabled historical source excluded from daily, totals, and telemetry.');
  // Test a new process launched by an OS scheduler, without registering a real
  // scheduled task on the CI host. The grant is a synthetic test fixture.
  const statusPath=path.join(root,'.tokens-cache','background-status.json');
  const grantPath=path.join(root,'profile','background-local.json');
  const tick=()=>execFileSync(runtime,[entry,'background-tick'],{cwd:root,env:nextEnv,stdio:'inherit',timeout:120000});
  tick();
  assert.equal(existsSync(statusPath),false,'No permission means no scheduled measurement');
  const profile=JSON.parse(readFileSync(path.join(root,'profile','profile.json'),'utf8'));
  const saved=JSON.parse(readFileSync(consentPath,'utf8'));
  const overrides=Object.fromEntries(Object.entries(nextEnv).filter(([k])=>/^(TOKENS_|QIRA_SCAN_ROOTS$|CODEX_HOME$|KIMI_DATA_DIR$|CCUSAGE_BIN$)/.test(k)).sort(([a],[b])=>a.localeCompare(b)));
  const scope=createHash('sha256').update(JSON.stringify({profile,sources:saved.sources,fields:saved.fields,overrides})).digest('hex');
  writeFileSync(grantPath,JSON.stringify({version:1,scope,localOnly:true}));
  tick();
  assert.equal(JSON.parse(readFileSync(statusPath,'utf8')).state,'completed');
  const lock=new DatabaseSync(path.join(root,'.tokens-cache','collection-lock.sqlite'));
  lock.exec('BEGIN IMMEDIATE');
  try{
    tick();
    assert.equal(JSON.parse(readFileSync(statusPath,'utf8')).state,'paused');
    assert.throws(()=>execFileSync(runtime,[entry,'collect'],{cwd:root,env:nextEnv,stdio:'pipe',timeout:120000}));
  }finally{lock.exec('ROLLBACK');lock.close();}
  tick();
  assert.equal(JSON.parse(readFileSync(statusPath,'utf8')).state,'completed');
  const before=readFileSync(statusPath,'utf8');
  saved.sources.codex=false;writeFileSync(consentPath,JSON.stringify(saved));
  tick();
  assert.equal(readFileSync(statusPath,'utf8'),before,'Source withdrawal invalidates background permission');
  rmSync(grantPath);
  tick();
  assert.equal(readFileSync(statusPath,'utf8'),before,'Revocation prevents future scheduled runs');
  console.log('Persistent local grant, restart, lock contention, source withdrawal, and revocation verified.');
}finally{rmSync(root,{recursive:true,force:true});}

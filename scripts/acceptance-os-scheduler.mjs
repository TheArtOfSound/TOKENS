// Run only on disposable CI runners. Real per-user schedule registration, launch,
// and removal. Synthetic source overrides deliberately differ from the scheduler
// environment, so its tick must not read any non-fixture provider data.
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { createHash } from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
if(process.env.CI!=='true'||process.env.GITHUB_ACTIONS!=='true')throw Error('Use disposable GitHub-hosted CI only.');
const root=realpathSync(mkdtempSync(path.join(tmpdir(),'ledger-scheduler-acceptance-')));
const dir=path.resolve('dist-portable','ledger-'+process.platform+'-'+process.arch);
const entry=path.join(dir,'app','ledger.js'),runtime=path.join(dir,'runtime',process.platform==='win32'?'node.exe':'node');
const logs=path.join(root,'logs');
const env={...process.env,LEDGER_BUNDLED:'1',LEDGER_CLI_ENTRY:entry,LEDGER_WORKSPACE:root,LEDGER_DESKTOP_NO_OPEN:'1',TOKENS_CACHE_DIR:path.join(root,'.tokens-cache'),TOKENS_CLAUDE_DIR:logs,TOKENS_CODEX_DIR:path.join(root,'empty'),TOKENS_GROK_DIR:path.join(root,'empty'),TOKENS_KIMI_DIR:path.join(root,'empty'),TOKENS_KEY_STORAGE:'file',TOKENS_SKIP_PROJECT_SCAN:'1',CCUSAGE_BIN:path.join(root,'not-installed')};
const id=createHash('sha256').update(root).digest('hex').slice(0,16);
const task='Qira Ledger Local '+id, label='com.imagineqira.ledger.'+id,unit='qira-ledger-'+id;
const gui='gui/'+process.getuid?.()+'/'+label;
const cmd=(file,args)=>execFileSync(file,args,{encoding:'utf8',timeout:25000,windowsHide:true,stdio:['ignore','pipe','pipe']});
const ps=s=>cmd('powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(s,'utf16le').toString('base64')]);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let child,base,auth,registered=false;
async function request(route,data){
  const r=await fetch(base+'/api/'+route,{method:data===undefined?'GET':'POST',headers:{...auth,...(data===undefined?{}:{origin:base,'content-type':'application/json'})},...(data===undefined?{}:{body:JSON.stringify(data)})});
  const body=await r.json();
  if(!r.ok)throw Error(route+' returned '+r.status+': '+JSON.stringify(body));
  return body;
}
function query(){
  if(process.platform==='win32')return ps('$ErrorActionPreference="Stop"; Get-ScheduledTask -TaskName "'+task+'" | Select-Object -ExpandProperty State');
  if(process.platform==='darwin')return cmd('launchctl',['print',gui]);
  return cmd('systemctl',['--user','is-active',unit+'.timer']);
}
try {
  // Report a missing user session as a failure, not a successful simulated test.
  if(process.platform==='linux')cmd('systemctl',['--user','show-environment']);
  if(process.platform==='darwin')cmd('launchctl',['print','gui/'+process.getuid()]);
  mkdirSync(logs,{recursive:true});mkdirSync(path.join(root,'profile'),{recursive:true});
  writeFileSync(path.join(logs,'session.jsonl'),JSON.stringify({timestamp:new Date().toISOString(),sessionId:'scheduler-fixture',message:{id:'scheduler-fixture',model:'claude-sonnet-4',usage:{input_tokens:100,output_tokens:20}}})+'\n');
  const sources=Object.fromEntries(['claude','codex','kimi','gemini','grok','opencode','amp','droid','codebuff','hermes','pi','goose','kilo','copilot','qwen','openclaw','projectScan'].map(k=>[k,k==='claude']));
  writeFileSync(path.join(root,'profile','profile.json'),JSON.stringify({displayName:'Synthetic Scheduler',handle:'synthetic-scheduler',headline:'AI activity record',links:[]}));
  writeFileSync(path.join(root,'profile','consent.json'),JSON.stringify({version:3,createdBy:'user',sources,fields:{totals:true,providers:true,daily:true,estimatedCost:true,models:true,qiraProjects:false,profileIdentity:true,profileActivity:true,profileWork:false}}));
  execFileSync(runtime,[entry,'collect'],{cwd:root,env,stdio:'inherit',timeout:120000});
  const file=path.join(root,'public','data','latest.json');
  const before=readFileSync(file,'utf8');
  child=spawn(runtime,[entry,'desktop'],{cwd:root,env,stdio:['ignore','pipe','pipe']});
  let output='';
  const url=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Desktop start timeout')),15000);
    child.once('error',e=>{clearTimeout(timer);reject(e)});
    child.once('exit',code=>{clearTimeout(timer);reject(Error('Desktop exited '+code))});
    child.stdout.on('data',b=>{output+=String(b);const m=output.match(/http:\/\/127\.0\.0\.1:\d+\/#[a-f0-9]{64}/);if(m){clearTimeout(timer);resolve(new URL(m[0]));}});
    child.stderr.on('data',b=>process.stderr.write(b));
  });
  base=url.origin;auth={authorization:'Bearer '+url.hash.slice(1)};
  const state=await request('state');
  assert.ok(state.snapshot);assert.equal(state.background.enabled,false);
  const enabled=await request('background',{enabled:true,consent:true});
  registered=true;
  assert.equal(enabled.enabled,true);
  assert.equal((await request('state')).background.enabled,true);
  assert.ok(query().trim().length>0);
  console.log('Real OS scheduler registered: '+process.platform+' '+process.arch);
  if(process.platform==='win32'){
    const begin=Date.now()-3000;
    cmd('schtasks.exe',['/Run','/TN',task]);
    let ran=false;
    for(let i=0;i<30;i++){
      const raw=ps('$ErrorActionPreference="Stop"; $t=Get-ScheduledTask -TaskName "'+task+'"; $i=Get-ScheduledTaskInfo -TaskName "'+task+'"; @{state=[string]$t.State;last=[DateTimeOffset]::new($i.LastRunTime).ToUnixTimeMilliseconds();result=$i.LastTaskResult} | ConvertTo-Json -Compress');
      const info=JSON.parse(raw);
      if(info.last>=begin&&info.state!=='Running'&&info.result===0){ran=true;break;}
      await sleep(1000);
    }
    assert.ok(ran,'Task Scheduler did not report a completed successful launch');
  }else if(process.platform==='darwin'){
    cmd('launchctl',['kickstart','-k',gui]);
    let ran=false;
    for(let i=0;i<20;i++){
      const info=query();
      if(/last exit code = 0\b/.test(info)){ran=true;break;}
      await sleep(1000);
    }
    assert.ok(ran,'launchd did not report a successful exit');
  }else{
    cmd('systemctl',['--user','start',unit+'.service']);
    const result=cmd('systemctl',['--user','show',unit+'.service','-p','Result','-p','ExecMainStatus']);
    assert.match(result,/Result=success/);assert.match(result,/ExecMainStatus=0/);
  }
  console.log('OS scheduler launched the packaged collector; exit verified.');
  assert.equal(readFileSync(file,'utf8'),before,'Scheduled run must not read unrelated logs or rewrite the test record');
  const stopped=await request('background',{enabled:false});
  assert.equal(stopped.enabled,false);assert.equal(stopped.schedulerRemoved,true);
  registered=false;
  assert.equal(existsSync(path.join(root,'profile','background-local.json')),false);
  assert.throws(query,'OS schedule must be removed');
  assert.equal((await request('state')).background.enabled,false);
  await request('quit',{});
  console.log('Real OS schedule removal and local grant revocation verified.');
}finally{
  if(registered||existsSync(path.join(root,'profile','background-local.json'))){
    try{execFileSync(runtime,[entry,'background-off'],{cwd:root,env,stdio:'inherit',timeout:30000});}catch(e){console.error('Cleanup command failed:',e.message);}
  }
  if(child){child.kill();await new Promise(r=>{if(child.exitCode!==null||child.signalCode!==null)r();else child.once('exit',r);});}
  rmSync(root,{recursive:true,force:true});
}

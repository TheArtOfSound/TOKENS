import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const parent=path.resolve('dist-portable');
const folder=process.env.LEDGER_PACKAGE_ROOT||path.join(parent,readdirSync(parent).find(n=>n==='ledger-'+process.platform+'-'+process.arch));
const root=mkdtempSync(path.join(tmpdir(),'ledger-gui-smoke-'));
const runtime=path.join(folder,'runtime',process.platform==='win32'?'node.exe':'node');
const entry=path.join(folder,'app','ledger.js');
const child=spawn(runtime,[entry,'desktop'],{env:{...process.env,LEDGER_BUNDLED:'1',LEDGER_CLI_ENTRY:entry,LEDGER_WORKSPACE:root,LEDGER_DESKTOP_NO_OPEN:'1'},stdio:['ignore','pipe','pipe']});
let output='';
try {
  const url=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Desktop startup timed out')),15000);
    child.once('error',e=>{clearTimeout(timer);reject(e)});
    child.once('exit',code=>{clearTimeout(timer);reject(new Error('Desktop exited '+code))});
    child.stdout.on('data',b=>{output+=String(b);const match=output.match(/http:\/\/127\.0\.0\.1:\d+\/#([a-f0-9]{64})/);if(match){clearTimeout(timer);resolve(new URL(match[0]));}});
    child.stderr.on('data',b=>{process.stderr.write(b);});
  });
  const base=url.origin, auth={authorization:'Bearer '+url.hash.slice(1)};
  const page=await fetch(base);
  assert.equal(page.status,200);
  assert.match(page.headers.get('content-security-policy'),/frame-ancestors 'none'/);
  assert.match(await page.text(),/Measure my activity/);
  assert.equal((await fetch(base+'/api/state')).status,403);
  const state=await fetch(base+'/api/state',{headers:auth});
  assert.equal(state.status,200);
  const data=await state.json();
  assert.equal(data.snapshot,null);
  assert.equal(data.autoRefresh,false);
  const refreshDenied=await fetch(base+'/api/refresh',{method:'POST',headers:{...auth,origin:base,'content-type':'application/json'},body:JSON.stringify({enabled:true,consent:false})});
  assert.equal(refreshDenied.status,400);
  const refreshWithoutSources=await fetch(base+'/api/refresh',{method:'POST',headers:{...auth,origin:base,'content-type':'application/json'},body:JSON.stringify({enabled:true,consent:true})});
  assert.equal(refreshWithoutSources.status,400);
  assert.ok(data.sources.every(s=>!s.enabled));
  const invalid=await fetch(base+'/api/measure',{method:'POST',headers:{...auth,origin:'https://example.invalid','content-type':'application/json'},body:'{}'});
  assert.equal(invalid.status,403);
  const denied=await fetch(base+'/api/measure',{method:'POST',headers:{...auth,origin:base,'content-type':'application/json'},body:JSON.stringify({name:'Synthetic Test',handle:'synthetic',sources:['codex'],consent:false})});
  assert.equal(denied.status,400);
  assert.equal(existsSync(path.join(root,'public','data','latest.json')),false);
  const closed=await fetch(base+'/api/quit',{method:'POST',headers:{...auth,origin:base,'content-type':'application/json'},body:'{}'});
  assert.equal(closed.status,200);
  console.log('Desktop startup, local authentication, cross-origin rejection, and explicit measurement consent verified.');
} finally {
  child.kill();
  await new Promise(r=>{if(child.exitCode!==null||child.signalCode!==null)r();else child.once('exit',r);});
  rmSync(root,{recursive:true,force:true});
}

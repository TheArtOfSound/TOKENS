// Acceptance of the actual publicly distributed Debian packages, not rebuilt copies.
// Run ONLY on an ephemeral GitHub Actions Linux runner.
import { chromium } from 'playwright';
import { spawn,execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { once } from 'node:events';
if(process.env.GITHUB_ACTIONS!=='true'||process.platform!=='linux'||process.arch!=='x64')throw Error('Requires disposable Linux x64 Actions runner');
const packages=process.argv.slice(2).map(p=>path.resolve(p));
assert.equal(packages.length,2);
const root=mkdtempSync(path.join(tmpdir(),'ledger-published-upgrade-')), logs=path.join(root,'synthetic-logs');
const snapshot=path.join(root,'public','data','latest.json'),consent=path.join(root,'profile','consent.json'),profile=path.join(root,'profile','profile.json');
const env={...process.env,LEDGER_WORKSPACE:root,LEDGER_DESKTOP_NO_OPEN:'1',TOKENS_CACHE_DIR:path.join(root,'.tokens-cache'),TOKENS_CLAUDE_DIR:logs,TOKENS_CODEX_DIR:path.join(root,'empty'),TOKENS_GROK_DIR:path.join(root,'empty'),TOKENS_KIMI_DIR:path.join(root,'empty'),TOKENS_KEY_STORAGE:'file',TOKENS_SKIP_PROJECT_SCAN:'1',CCUSAGE_BIN:path.join(root,'not-installed'),TOKENS_CCUSAGE_ONLINE:'0'};
let browser,child,context;
const errors=[],external=[];
function install(file,version){
  execFileSync('sudo',['dpkg','-i',file],{stdio:'inherit'});
  assert.equal(execFileSync('dpkg-query',['-W','-f=${Version}','ledger-qira'],{encoding:'utf8'}).trim(),'0.2.0~beta'+version);
  assert.ok(existsSync('/usr/share/applications/ledger.desktop'));
}
async function launch(){
  child=spawn('/opt/ledger/ledger',[],{cwd:root,env,stdio:['ignore','pipe','pipe']});
  const url=await new Promise((resolve,reject)=>{
    let out='';const timer=setTimeout(()=>reject(Error('Launcher timeout')),15000);
    child.once('error',e=>{clearTimeout(timer);reject(e)});
    child.once('exit',code=>{clearTimeout(timer);reject(Error('Launcher exited '+code))});
    child.stdout.on('data',b=>{out+=String(b);const match=out.match(/http:\/\/127\.0\.0\.1:\d+\/#[a-f0-9]{64}/);if(match){clearTimeout(timer);resolve(new URL(match[0]));}});
    child.stderr.on('data',b=>process.stderr.write(b));
  });
  context=await browser.newContext({viewport:{width:1440,height:900}});
  await context.route('**/*',route=>{if(new URL(route.request().url()).origin!==url.origin){external.push(route.request().url());return route.abort();}return route.continue();});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(url.href);return page;
}
async function close(page){
  const exited=once(child,'exit');
  await page.locator('#quit').click();
  await page.getByText('Ledger session closed.',{exact:false}).waitFor();
  await exited;
  await context.close();context=null;child=null;
}
try{
  mkdirSync(logs,{recursive:true});
  writeFileSync(path.join(logs,'session.jsonl'),JSON.stringify({timestamp:new Date().toISOString(),sessionId:'upgrade-fixture',message:{id:'fixture-call',model:'claude-sonnet-4',usage:{input_tokens:100,output_tokens:20,cache_read_input_tokens:30},content:'PRIVATE_UPGRADE_FIXTURE'}})+'\n');
  browser=await chromium.launch({headless:true});
  install(packages[0],7);
  const start=Date.now();
  let page=await launch();
  await page.locator('#setup').waitFor({state:'visible'});
  await page.locator('#name').fill('Upgrade Fixture');
  for(const checkbox of await page.locator('.source-check').all()){
    const key=await checkbox.getAttribute('value');
    if(key==='claude'){await checkbox.check();}
    else if(await checkbox.isChecked()){await checkbox.uncheck();}
  }
  await page.locator('#allow').check();
  await page.locator('#measure').click();
  await page.locator('#overview').waitFor({state:'visible',timeout:120000});
  assert.equal(await page.locator('#tokens').innerText(),'150');
  console.log('Synthetic launch-to-record milliseconds: '+(Date.now()-start)+' (not a human enrollment time)');
  const files=[snapshot,consent,profile],before=files.map(f=>readFileSync(f,'utf8'));
  const old=JSON.parse(before[0]);
  assert.ok(!before[0].includes('PRIVATE_UPGRADE_FIXTURE'));
  await close(page);
  install(packages[1],8);
  assert.deepEqual(files.map(f=>readFileSync(f,'utf8')),before);
  page=await launch();
  await page.locator('#overview').waitFor({state:'visible'});
  assert.equal(await page.locator('#tokens').innerText(),'150');
  assert.equal(await page.locator('#history-total').innerText(),'150');
  await page.locator('nav [data-page="setup"]').click();
  assert.equal(await page.locator('#name').inputValue(),'Upgrade Fixture');
  assert.equal(await page.locator('.source-check[value="claude"]').isChecked(),true);
  for(const checkbox of await page.locator('.source-check').all())if(await checkbox.getAttribute('value')!=='claude')assert.equal(await checkbox.isChecked(),false);
  await page.locator('nav [data-page="settings"]').click();
  assert.match(await page.locator('#release-label').innerText(),/v0\.2\.0-portable\.8/);
  assert.equal(await page.locator('#background-consent').isChecked(),false);
  await page.locator('nav [data-page="overview"]').click();
  await page.locator('#measure-again').click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Signed activity record ready'),{},{timeout:120000});
  const fresh=JSON.parse(readFileSync(snapshot,'utf8'));
  assert.equal(fresh.signature.keyId,old.signature.keyId);
  assert.equal(fresh.totals.totalTokens,150);
  assert.equal(await page.locator('#history-total').innerText(),'150');
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  await close(page);
  execFileSync('sudo',['dpkg','-r','ledger-qira'],{stdio:'inherit'});
  assert.ok(existsSync(snapshot)&&existsSync(consent)&&existsSync(profile));
  console.log('Published Beta 7 -> Beta 8 native Debian upgrade, existing workspace, source consent, signing identity, restart, refresh and uninstall retention passed.');
}finally{
  if(browser)await browser.close();
  if(child){child.kill();if(child.exitCode===null&&child.signalCode===null)await once(child,'exit');}
  rmSync(root,{recursive:true,force:true});
}

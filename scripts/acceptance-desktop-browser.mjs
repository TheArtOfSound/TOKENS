// Browser acceptance for the actual packaged local desktop application.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdtempSync, realpathSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=realpathSync(mkdtempSync(path.join(tmpdir(),'ledger-browser-acceptance-')));
const logs=path.join(root,'synthetic-logs');
const dir=path.resolve('dist-portable','ledger-'+process.platform+'-'+process.arch);
const entry=path.join(dir,'app','ledger.js'),runtime=path.join(dir,'runtime',process.platform==='win32'?'node.exe':'node');
const env={...process.env,LEDGER_BUNDLED:'1',LEDGER_CLI_ENTRY:entry,LEDGER_WORKSPACE:root,LEDGER_DESKTOP_NO_OPEN:'1',TOKENS_CACHE_DIR:path.join(root,'.tokens-cache'),TOKENS_CLAUDE_DIR:logs,TOKENS_CODEX_DIR:path.join(root,'empty'),TOKENS_GROK_DIR:path.join(root,'empty'),TOKENS_KIMI_DIR:path.join(root,'empty'),TOKENS_KEY_STORAGE:'file',TOKENS_SKIP_PROJECT_SCAN:'1',CCUSAGE_BIN:path.join(root,'not-installed')};
let child,browser;
try{
  mkdirSync(logs,{recursive:true});
  writeFileSync(path.join(logs,'session.jsonl'),JSON.stringify({timestamp:new Date().toISOString(),sessionId:'fixture',message:{id:'fixture-call',model:'claude-sonnet-4',usage:{input_tokens:100,output_tokens:20,cache_read_input_tokens:30},content:'PRIVATE_FIXTURE_MUST_NOT_PUBLISH'}})+'\n');
  child=spawn(runtime,[entry,'desktop'],{cwd:root,env,stdio:['ignore','pipe','pipe']});
  const url=await new Promise((resolve,reject)=>{
    let out='';const timer=setTimeout(()=>reject(Error('Desktop startup timeout')),15000);
    child.once('error',e=>{clearTimeout(timer);reject(e)});
    child.once('exit',code=>{clearTimeout(timer);reject(Error('Desktop exited '+code))});
    child.stdout.on('data',b=>{out+=String(b);const m=out.match(/http:\/\/127\.0\.0\.1:\d+\/#[a-f0-9]{64}/);if(m){clearTimeout(timer);resolve(new URL(m[0]));}});
    child.stderr.on('data',b=>process.stderr.write(b));
  });
  browser=await chromium.launch({headless:true});
  const context=await browser.newContext({viewport:{width:390,height:844}});
  const external=[],errors=[];
  await context.route('**/*',route=>{
    if(new URL(route.request().url()).origin!==url.origin){external.push(route.request().url());return route.abort();}
    return route.continue();
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url.href);
  await page.locator('#setup').waitFor({state:'visible'});
  assert.equal(await page.locator('#overview').isVisible(),false);
  assert.equal(await page.locator('#allow').isChecked(),false);
  assert.equal(await page.locator('.source-check[value="projectScan"]').isChecked(),false);
  await page.locator('#name').fill('Synthetic Browser');
  assert.equal(await page.locator('#handle').inputValue(),'synthetic-browser');
  for(const checkbox of await page.locator('.source-check').all()){
    const key=await checkbox.getAttribute('value');
    if(key==='claude'){await checkbox.check();}
    else if(await checkbox.isChecked()){await checkbox.uncheck();}
  }
  await page.locator('#measure').click();
  await page.locator('#error').waitFor({state:'visible'});
  assert.match(await page.locator('#error').innerText(),/explicitly approve/);
  assert.equal(existsSync(path.join(root,'public','data','latest.json')),false);
  await page.locator('#allow').check();
  await page.locator('#measure').click();
  await page.locator('#overview').waitFor({state:'visible',timeout:120000});
  await page.locator('#activity').waitFor({state:'visible'});
  assert.equal(await page.locator('#tokens').innerText(),'150');
  assert.equal(await page.locator('#tool-count').innerText(),'1');
  assert.equal(await page.locator('#history-total').innerText(),'150');
  assert.equal(await page.locator('#history-table tr').count(),30);
  assert.equal(await page.locator('#provider-breakdown .provider-row').count(),1);
  await page.locator('#history-range').selectOption('7');
  assert.equal(await page.locator('#history-table tr').count(),7);
  assert.equal(await page.locator('#history-total').innerText(),'150');
  await page.locator('#history-range').selectOption('90');
  assert.equal(await page.locator('#history-table tr').count(),90);
  assert.equal(await page.locator('#history-total').innerText(),'150');
  await page.locator('#history-range').selectOption('30');
  const raw=readFileSync(path.join(root,'public','data','latest.json'),'utf8');
  assert.ok(!raw.includes('PRIVATE_FIXTURE_MUST_NOT_PUBLISH'));
  assert.equal(await page.locator('#setup').isVisible(),false);
  assert.equal(await page.locator('#sharing').isVisible(),false);
  assert.equal(await page.locator('#settings').isVisible(),false);
  mkdirSync('desktop-browser-evidence',{recursive:true});
  for(const width of [390,768,1440]){
    await page.setViewportSize({width,height:900});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    await page.screenshot({path:'desktop-browser-evidence/activity-'+width+'.png',fullPage:true});
  }
  await page.locator('nav [data-page="sharing"]').click();
  await page.locator('#connect').waitFor({state:'visible'});
  assert.equal(await page.locator('#public').isVisible(),false);
  await page.locator('nav [data-page="settings"]').click();
  await page.locator('#background').waitFor({state:'visible'});
  assert.equal(await page.locator('#background-consent').isChecked(),false);
  await page.locator('nav [data-page="setup"]').click();
  assert.equal(await page.locator('#handle').inputValue(),'synthetic-browser');
  await page.reload();
  await page.locator('#overview').waitFor({state:'visible'});
  await page.locator('#measure-again').click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Signed activity record ready'),{},{timeout:120000});
  assert.equal(await page.locator('#tokens').innerText(),'150');
  assert.equal(await page.locator('#error').innerText(),'');
  assert.deepEqual(errors,[]);
  assert.deepEqual(external,[]);
  await page.locator('#quit').click();
  await page.getByText('Ledger session closed.',{exact:false}).waitFor();
  await page.waitForTimeout(200);
  assert.deepEqual(errors,[]);
  console.log('Browser acceptance: first run, consent denial, real fixture measurement, navigation, reload, refresh and no external browser requests passed.');
}finally{
  if(browser)await browser.close();
  if(child){child.kill();await new Promise(r=>{if(child.exitCode!==null||child.signalCode!==null)r();else child.once('exit',r);});}
  rmSync(root,{recursive:true,force:true});
}

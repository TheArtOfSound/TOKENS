import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { verifyHostedSnapshot } from '../edge/ledger-account/validate-snapshot.mjs';
const root=mkdtempSync(path.join(tmpdir(),'ledger-browser-'));
const folder=path.resolve('dist-portable','ledger-'+process.platform+'-'+process.arch);
const runtime=path.join(folder,'runtime',process.platform==='win32'?'node.exe':'node');
const entry=path.join(folder,'app','ledger.js');
const logs=path.join(root,'synthetic-logs');
mkdirSync(logs,{recursive:true});
mkdirSync('browser-evidence',{recursive:true});
writeFileSync(path.join(logs,'fixture.jsonl'),JSON.stringify({timestamp:new Date().toISOString(),sessionId:'synthetic-session',message:{id:'synthetic-call',model:'claude-sonnet-4',usage:{input_tokens:100,output_tokens:20,cache_read_input_tokens:30},content:'PRIVATE_BROWSER_FIXTURE'}})+'\n');
const env={...process.env,LEDGER_BUNDLED:'1',LEDGER_CLI_ENTRY:entry,LEDGER_WORKSPACE:root,LEDGER_DESKTOP_NO_OPEN:'1',TOKENS_CACHE_DIR:path.join(root,'.tokens-cache'),TOKENS_CLAUDE_DIR:logs,TOKENS_CODEX_DIR:path.join(root,'empty'),TOKENS_GROK_DIR:path.join(root,'empty'),TOKENS_KIMI_DIR:path.join(root,'empty'),TOKENS_KEY_STORAGE:'file',TOKENS_SKIP_PROJECT_SCAN:'1',CCUSAGE_BIN:path.join(root,'not-installed')};
const child=spawn(runtime,[entry,'desktop'],{env,cwd:root,stdio:['ignore','pipe','pipe']});
let output='',browser;
try{
 const url=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(new Error('Desktop startup timeout')),15000);
  child.once('error',e=>{clearTimeout(timer);reject(e)});
  child.once('exit',code=>{clearTimeout(timer);reject(new Error('Desktop exited '+code))});
  child.stdout.on('data',b=>{output+=String(b);const m=output.match(/http:\/\/127\.0\.0\.1:\d+\/#([a-f0-9]{64})/);if(m){clearTimeout(timer);resolve(m[0]);}});
 });
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const target=new URL(route.request().url());
  if(target.origin!==new URL(url).origin){requests.push(target.origin);await route.abort();}else await route.continue();
 });
 await page.goto(url);
 const claude=page.locator('#sources input[value="claude"]');
 await claude.waitFor();
 await page.reload();
 await claude.waitFor();
 assert.equal(await claude.isChecked(),true);
 assert.equal(await page.locator('#allow').isChecked(),false);
 await page.locator('#name').fill('Synthetic Browser');
 await page.locator('#handle').fill('synthetic-browser');
 await page.screenshot({path:'browser-evidence/01-first-run-desktop.png',fullPage:true});
 await page.locator('#measure').click();
 await page.locator('#error').filter({hasText:'explicitly approve'}).waitFor();
 await page.locator('#allow').check();
 await page.locator('#measure').click();
 await page.locator('#activity').waitFor({timeout:120000});
 await page.locator('#tokens').filter({hasText:'150'}).waitFor();
 const raw=readFileSync(path.join(root,'public/data/latest.json'),'utf8');
 assert.ok(!raw.includes('PRIVATE_BROWSER_FIXTURE'));
 assert.equal(await verifyHostedSnapshot(JSON.parse(raw)),true);
 await page.screenshot({path:'browser-evidence/02-private-dashboard-desktop.png',fullPage:true});
 for(const width of [390,768,1440]){
  await page.setViewportSize({width,height:900});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true,'Horizontal overflow at '+width);
  await page.screenshot({path:'browser-evidence/03-dashboard-'+width+'.png',fullPage:true});
 }
 assert.deepEqual(errors,[]);
 assert.deepEqual(requests,[],'Private setup must not initiate remote browser requests');
 await page.locator('#quit').click();
 await page.getByText('Ledger session closed.').waitFor();
 console.log('Browser first-run consent, real measurement, signed dashboard, responsive widths, and no remote browser requests verified.');
}finally{
 if(browser)await browser.close();
 child.kill();
 await new Promise(r=>{if(child.exitCode!==null||child.signalCode!==null)r();else child.once('exit',r);});
 rmSync(root,{recursive:true,force:true});
}

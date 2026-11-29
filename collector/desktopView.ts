/** Local-only graphical collector UI; no remote assets or telemetry. */
export function renderDesktop(nonce:string):string {
return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ledger — your activity</title><style nonce="'+nonce+'">'+CSS+'</style></head><body>'+HTML+'<script nonce="'+nonce+'">'+JS+'</script></body></html>';
}


const CSS = `

:root{color-scheme:light;--bg:#f6f8f4;--paper:#fff;--line:#dce4db;--ink:#17251e;--muted:#52655a;--accent:#27543a;--soft:#e8f0e5;--error:#9a301e}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.6 system-ui,sans-serif}header,main,footer{width:min(940px,calc(100% - 40px));margin:auto}header{display:flex;align-items:center;justify-content:space-between;padding:24px 0 18px;gap:12px}.brand{font-size:27px;font-weight:800;letter-spacing:-.065em}.local{font-size:12px;color:var(--muted);border:1px solid var(--line);padding:5px 10px;border-radius:20px}.local:before{content:'';display:inline-block;width:7px;height:7px;background:#52824b;border-radius:50%;margin-right:7px}.eyebrow{font-size:11px;letter-spacing:.11em;text-transform:uppercase;color:var(--muted);font-weight:750}h1{font-size:clamp(30px,5vw,44px);line-height:1.1;letter-spacing:-.05em;margin:12px 0}h2{font-size:21px;letter-spacing:-.03em;margin:0 0 10px}h3{font-size:16px;margin:18px 0 8px}p{color:var(--muted);margin:8px 0 16px}nav{display:flex;gap:4px;border-bottom:1px solid var(--line);margin-bottom:28px;overflow-x:auto}nav button{background:none;color:var(--muted);border-radius:0;border-bottom:2px solid transparent;padding:12px 17px;white-space:nowrap}nav button[aria-current=page]{color:var(--accent);border-color:var(--accent)}main{min-height:64vh;padding:0 0 28px}.intro{margin:0 0 22px}.card{border:1px solid var(--line);background:var(--paper);border-radius:12px;padding:clamp(18px,4vw,28px);margin:14px 0}.fields{display:grid;grid-template-columns:1fr 1fr;gap:14px}.field{display:grid;gap:6px;font-weight:600}input:not([type=checkbox]){width:100%;border:1px solid #afbeb0;background:white;color:var(--ink);padding:12px;border-radius:7px;font:inherit}button,a.action{font:inherit;font-weight:650;color:white;background:var(--accent);border:1px solid transparent;border-radius:7px;padding:11px 16px;cursor:pointer;text-decoration:none;display:inline-block;min-height:44px}button.secondary{background:transparent;color:var(--ink);border-color:#b9c9b9}button:disabled{opacity:.5;cursor:not-allowed}button:focus-visible,a:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid #387146;outline-offset:4px}.source{border-top:1px solid var(--line);padding:12px 0}.source label{display:flex;align-items:center;gap:12px;cursor:pointer}.source small{color:var(--muted);margin-left:auto}input[type=checkbox]{accent-color:var(--accent);width:19px;height:19px;flex-shrink:0}details{margin:12px 0;color:var(--muted)}.source details{margin:8px 0 0 32px;font-size:13px}summary{cursor:pointer;font-weight:600}.consent{display:flex;align-items:flex-start;gap:10px;margin:18px 0}.metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;background:var(--line);border:1px solid var(--line);border-radius:12px;overflow:hidden;margin:20px 0}.metric{background:white;padding:20px;min-width:0}.metric strong{display:block;font-size:clamp(25px,4vw,38px);letter-spacing:-.045em;overflow-wrap:anywhere}.muted{color:var(--muted)}.actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.activity-head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}.activity-head p{margin:0}.status{font-size:14px;color:var(--accent);min-height:24px}.status:empty{display:none}#error{color:var(--error);white-space:pre-wrap}#error:not(:empty){background:#fff1ec;padding:12px;border-radius:8px}pre{max-height:280px;overflow:auto;padding:15px;background:#eff3ee;white-space:pre-wrap;overflow-wrap:anywhere}code{overflow-wrap:anywhere}a{color:var(--accent)}[hidden]{display:none!important}footer{display:flex;justify-content:space-between;gap:16px;align-items:center;border-top:1px solid var(--line);padding:18px 0 28px;font-size:13px}.note{font-size:13px;color:var(--muted)}.share-summary{background:var(--soft);padding:14px;border-radius:8px;white-space:pre-wrap;overflow-wrap:anywhere}.settings-item{padding:18px 0;border-top:1px solid var(--line)}.settings-item:first-of-type{border-top:0}.settings-item h2{font-size:18px}
.range-label{font-size:13px;display:flex;align-items:center;gap:8px;color:var(--muted)}select{font:inherit;color:var(--ink);background:var(--paper);border:1px solid #afbeb0;border-radius:7px;padding:9px}.history-total{display:flex;flex-wrap:wrap;align-items:baseline;gap:12px;margin:18px 0 10px}.history-total strong{font-size:28px;letter-spacing:-.04em}#history-chart{display:block;width:100%;height:136px;background:#f6f8f4;border-radius:6px}.history-dates{display:flex;justify-content:space-between;font-size:12px;color:var(--muted);margin-top:6px}.table-scroll{overflow:auto;max-height:260px}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}th,td{text-align:left;padding:8px;border-bottom:1px solid var(--line)}td:last-child,th:last-child{text-align:right}.provider-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 12px;padding:12px 0;border-top:1px solid var(--line)}.provider-row span{overflow-wrap:anywhere}.provider-row meter{grid-column:span 2;width:100%;height:10px;accent-color:#27543a}.provider-row strong{font-variant-numeric:tabular-nums}.provider-row small{grid-column:span 2;color:var(--muted)}@media(max-width:560px){header,main,footer{width:calc(100% - 28px)}header{padding-top:16px}.fields{grid-template-columns:1fr}.metrics{grid-template-columns:1fr 1fr}.metric:last-child{grid-column:span 2}.metric{padding:14px}.activity-head{flex-direction:column}.source small{font-size:11px}nav button{padding:10px 12px}footer{align-items:flex-start}.card{padding:18px}.actions button{flex:1 1 auto}}
`;
const HTML = `

<header><div class="brand">Ledger.</div><span class="local">Private on this device</span></header>
<main>
<nav id="navigation" aria-label="Ledger sections" hidden><button data-page="overview" aria-current="page">Activity</button><button data-page="setup">Sources</button><button data-page="sharing">Share</button><button data-page="settings">Settings</button></nav>
<p id="status" class="status" role="status" aria-live="polite"></p><p id="error" role="alert"></p>
<section id="loading"><h1>Opening Ledger…</h1><p>Checking your local workspace.</p></section>
<section id="setup" data-screen="setup" hidden><div class="intro"><div class="eyebrow">Get started</div><h1 id="setup-title">Choose your AI tools.</h1><p>Ledger reads only the sources you approve. You can change them later.</p></div>
<div class="card"><h2>Your record</h2><div class="fields"><label class="field">Display name or nickname<input id="name" maxlength="60" autocomplete="off" placeholder="Your name"></label><label class="field">Profile handle<input id="handle" maxlength="39" autocomplete="off" placeholder="your-name"></label></div><p class="note">This is a local record. You do not need an account to measure.</p></div>
<div class="card"><h2>Choose sources</h2><p id="source-summary" role="status"></p><div id="sources"></div><details id="extra-sources"><summary>Other integrations</summary><p>Some integrations require ccusage. Project scanning is optional.</p><div id="optional-sources"></div></details>
<label class="consent"><input type="checkbox" id="allow"><span>I authorize local measurement of the selected sources. This does not authorize publication.</span></label><div class="actions"><button id="measure">Measure my activity</button></div><p class="note">Changing saved sources stops any existing background schedule. You can enable it again in Settings.</p></div></section>
<section id="overview" data-screen="overview" hidden><div class="activity-head"><div><div class="eyebrow">Your private record</div><h1>Your AI activity.</h1><p id="measured"></p></div><button id="measure-again" hidden>Refresh activity</button></div>
<div id="activity" hidden><div class="metrics"><div class="metric"><span class="muted">Active days</span><strong id="days"></strong></div><div class="metric"><span class="muted">AI tools</span><strong id="tool-count"></strong></div><div class="metric"><span class="muted">Reported tokens incl. cache</span><strong id="tokens"></strong></div></div><div class="card" id="history-card"><div class="activity-head"><div><h2>Activity over time</h2><p class="note">Reported tokens including cache · UTC dates</p></div><label class="range-label">Period <select id="history-range"><option value="7">7 days</option><option value="30" selected>30 days</option><option value="90">90 days</option></select></label></div><p id="history-empty" hidden>No daily measurements are available in this period. This does not mean you had no activity.</p><div id="history-content" hidden><div class="history-total"><strong id="history-total"></strong><span id="history-days" class="muted"></span></div><svg id="history-chart" viewBox="0 0 600 136" role="img" aria-label="Daily reported token activity" preserveAspectRatio="none"></svg><div class="history-dates"><span id="history-start"></span><span id="history-end"></span></div><details><summary>Daily figures</summary><div class="table-scroll"><table><thead><tr><th>Date (UTC)</th><th>Reported tokens</th></tr></thead><tbody id="history-table"></tbody></table></div></details></div></div><div class="card"><h2>Your tools</h2><p id="providers"></p><div id="provider-breakdown"></div><p class="note">Tool figures reflect the selected period, where daily measurements are available. Signature verified locally. Token volume does not establish expertise, productivity or identity.</p></div></div>
<div id="empty-activity" class="card" hidden><h2>No current activity record</h2><p>Refresh your approved sources or change your source settings.</p><button data-page="setup" class="secondary">Choose sources</button></div>
<div class="card"><h2>Keep your record up to date</h2><p id="overview-background">Background measurement is off.</p><button data-page="settings" class="secondary">Manage automatic measurement</button></div>
<div class="card"><h2>Share only if you want</h2><p>Your record stays private unless you publish it yourself.</p><button data-page="sharing" class="secondary">Public profile options</button></div></section>
<section id="sharing" data-screen="sharing" hidden><div class="intro"><div class="eyebrow">Optional</div><h1>Share your activity.</h1><p>Connect an account and review exactly what will become public. You can keep using Ledger without doing this.</p></div><div id="share-unavailable" class="card" hidden><p>Measure your activity first to enable sharing.</p><button data-page="setup" class="secondary">Choose sources</button></div>
<div class="card" id="connect" hidden><h2>Connect your Qira account</h2><p>Connecting this computer does not upload your activity.</p><button id="pair" class="secondary">Connect account</button><div id="pair-info" hidden><p>Compare your device key <code id="key"></code> with the browser approval screen.</p><div class="actions"><a id="pair-link" class="action" target="_blank" rel="noopener noreferrer">Open account approval</a><button id="claim" class="secondary">Check approval</button></div></div><p id="pair-status" role="status"></p></div>
<div class="card" id="public" hidden><h2>Publish a profile</h2><p>A public record can be searchable and archived by third parties.</p><button id="review" class="secondary">Review public record</button><div id="review-info" hidden><p id="public-handle"></p><div id="review-summary" class="share-summary"></div><details open><summary>Exact record to be published</summary><pre id="payload" tabindex="0"></pre></details><label class="consent"><input id="publish-consent" type="checkbox"><span>I reviewed this exact snapshot and consent to its public publication.</span></label><button id="publish">Publish my profile</button></div><p id="publication" role="status"></p><a id="profile-link" hidden target="_blank" rel="noopener noreferrer">Open public profile</a><p><a href="https://ledger.imagineqira.com/account/" target="_blank" rel="noopener noreferrer">Manage or withdraw your public profile</a></p>
<details id="sync-controls" hidden><summary>Automatic public updates</summary><p><a href="https://ledger.imagineqira.com/account/" target="_blank" rel="noopener noreferrer">Manage public update permission</a>. Changed scope requires review.</p><label class="consent"><input type="checkbox" id="sync-consent"><span>Allow this session to update my existing public profile automatically.</span></label><button id="enable-sync" class="secondary">Enable public updates</button> <button id="stop-sync" class="secondary" hidden>Stop public updates</button><p id="sync-status" role="status"></p></details></div></section>
<section id="settings" data-screen="settings" hidden><div class="intro"><h1>Settings</h1><p>Manage measurement and the application. Nothing is published automatically by these local settings.</p></div>
<div class="card" id="background" hidden><h2>Background measurement</h2><p>Refresh approved sources every 30 minutes, even after closing Ledger or signing in again. No automatic uploads. Stop before moving or uninstalling Ledger.</p><label class="consent"><input type="checkbox" id="background-consent"><span>I authorize persistent local measurement under my current source settings.</span></label><button id="enable-background" class="secondary">Enable background measurement</button> <button id="stop-background" class="secondary" hidden>Stop background measurement</button><p id="background-status" role="status"></p></div>
<div class="card" id="session-refresh" hidden><details><summary>Refresh only while Ledger is open</summary><label class="consent"><input type="checkbox" id="refresh-consent"><span>Allow refresh every 30 minutes while this application runs. Public updates require separate permission.</span></label><button id="enable-refresh" class="secondary">Enable local refresh</button> <button id="stop-refresh" class="secondary" hidden>Stop local refresh</button><p id="refresh-status" role="status"></p></details></div>
<div class="card" id="support"><h2>Application</h2><p id="release-label"></p><button id="check-update" class="secondary">Check for updates</button><p id="update-status" role="status"></p><a id="update-link" href="https://ledger.imagineqira.com/join/" target="_blank" rel="noopener noreferrer" hidden>Open official download page</a><details><summary>Local diagnostics</summary><p>These status codes contain no file paths, names, credentials, conversation content or usage totals. Nothing is sent automatically.</p><pre id="diagnostics"></pre></details></div></section>
</main><footer><span class="muted">Ledger by Qira</span><button id="quit" class="secondary">Close Ledger</button></footer>
`;
const JS = `
'use strict';
const token=location.hash.slice(1)||sessionStorage.getItem('ledger-local-session')||'';
if(/^[a-f0-9]{64}$/.test(token)){sessionStorage.setItem('ledger-local-session',token);history.replaceState(null,'',location.pathname);}
const el=id=>document.getElementById(id);
let reviewed=null,timer=null,initialized=false,currentPage=null,lastState=null,pending=new Set(),goToOverview=false,polling=false,closed=false;
function showPage(page){if(!['overview','setup','sharing','settings'].includes(page))return;currentPage=page;document.querySelectorAll('[data-screen]').forEach(s=>s.hidden=s.dataset.screen!==page);document.querySelectorAll('nav [data-page]').forEach(b=>{if(b.dataset.page===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});}
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>showPage(b.dataset.page)));
async function api(route,data){
  const r=await fetch('/api/'+route,{method:data===undefined?'GET':'POST',headers:{authorization:'Bearer '+token,...(data===undefined?{}:{'content-type':'application/json'})},...(data===undefined?{}:{body:JSON.stringify(data)})});
  const j=await r.json();if(!r.ok)throw new Error(j.error||'Operation failed.');return j;
}
function showError(err){el('error').textContent=err.message||String(err);}
function text(id,value){el(id).textContent=value;}
function bind(id,fn){el(id).addEventListener('click',async()=>{if(pending.has(id))return;el('error').textContent='';pending.add(id);el(id).disabled=true;try{await fn();}catch(e){showError(e);}finally{pending.delete(id);if(!closed){el(id).disabled=false;if(lastState)paintButtons(lastState);}}});}
function paintButtons(s){const busy=s.job.state==='running';for(const id of ['measure','measure-again','review','publish','pair','claim','enable-refresh','enable-background','enable-sync','quit'])el(id).disabled=busy||pending.has(id);for(const id of ['stop-refresh','stop-background','stop-sync','check-update'])el(id).disabled=pending.has(id);}
let historyKey='';
function renderHistory(snapshot){
  const h=snapshot?.history,range=Number(el('history-range').value);
  const key=(snapshot?.digest||'none')+':'+range;
  if(historyKey===key)return;historyKey=key;
  const chart=el('history-chart'),table=el('history-table'),breakdown=el('provider-breakdown');
  chart.replaceChildren();table.replaceChildren();breakdown.replaceChildren();
  const end=h?Date.parse(h.end+'T00:00:00Z'):NaN;
  const dates=Number.isFinite(end)?Array.from({length:range},(_,i)=>new Date(end-(range-1-i)*86400000).toISOString().slice(0,10)):[];
  const byDay=new Map(),byTool=new Map();
  for(const row of h?.rows||[]){if(!dates.includes(row.date))continue;byDay.set(row.date,(byDay.get(row.date)||0)+row.tokens);byTool.set(row.provider,(byTool.get(row.provider)||0)+row.tokens);}
  const available=byDay.size>0;
  el('history-empty').hidden=available;el('history-content').hidden=!available;
  if(!available)return;
  const total=[...byDay.values()].reduce((a,b)=>a+b,0),max=Math.max(1,...byDay.values());
  text('history-total',total.toLocaleString());text('history-days',byDay.size+' days with recorded data');
  text('history-start',dates[0]);text('history-end',dates.at(-1));
  chart.setAttribute('aria-label',range+'-day activity chart, '+total.toLocaleString()+' reported tokens; '+byDay.size+' days with recorded data. Exact figures in the table below.');
  const ns='http://www.w3.org/2000/svg',width=600/range;
  dates.forEach((date,i)=>{
    const v=byDay.get(date),rect=document.createElementNS(ns,'rect'),title=document.createElementNS(ns,'title');
    const height=v===undefined?2:Math.max(2,120*v/max);
    rect.setAttribute('x',String(i*width+1));rect.setAttribute('width',String(Math.max(1,width-2)));rect.setAttribute('y',String(130-height));rect.setAttribute('height',String(height));rect.setAttribute('rx','1');rect.setAttribute('fill',v===undefined?'#c9d5c8':'#437452');
    title.textContent=date+': '+(v===undefined?'No recorded data':v.toLocaleString());rect.append(title);chart.append(rect);
    const tr=document.createElement('tr'),day=document.createElement('th'),value=document.createElement('td');day.scope='row';day.textContent=date;value.textContent=v===undefined?'Not recorded':v.toLocaleString();tr.append(day,value);table.append(tr);
  });
  [...byTool.entries()].sort((a,b)=>b[1]-a[1]).forEach(([provider,value])=>{
    const row=document.createElement('div'),label=document.createElement('span'),count=document.createElement('strong'),meter=document.createElement('meter'),note=document.createElement('small');
    row.className='provider-row';label.textContent=h.names[provider]||provider;count.textContent=value.toLocaleString();meter.max=Math.max(1,total);meter.value=value;meter.setAttribute('aria-label',label.textContent+' share of reported tokens');note.textContent=total>0?(value/total*100).toFixed(1)+'% of recorded tokens':'No tokens reported';row.append(label,count,meter,note);breakdown.append(row);
  });
}
el('history-range').addEventListener('change',()=>renderHistory(lastState?.snapshot));
function populate(s){
  lastState=s;
  el('loading').hidden=true;el('navigation').hidden=false;
  if(!currentPage)showPage(s.snapshot||s.canRefresh?'overview':'setup');
  if(goToOverview&&s.job.state==='ready'&&s.snapshot){goToOverview=false;showPage('overview');}
  if(s.job.state==='error')goToOverview=false;
  if(reviewed&&reviewed.digest!==s.snapshot?.digest){reviewed=null;el('review-info').hidden=true;el('publish-consent').checked=false;text('publication','Your record changed. Review the new record before publishing.');}
  if(!initialized){
    el('name').value=s.profile.displayName;el('handle').value=s.profile.handle;customHandle=!!s.profile.handle;
    let detected=0; const fresh=!s.canRefresh;
    for(const source of [...s.sources].sort((a,b)=>Number(b.detected)-Number(a.detected))){
      if(source.detected)detected++;
      const item=document.createElement('div');item.className='source';
      const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.value=source.key;check.checked=source.enabled||(fresh&&source.detected&&source.key!=='projectScan');check.className='source-check';
      const title=document.createElement('span');title.textContent=source.name;
      const mark=document.createElement('small');mark.textContent=source.detected?'Detected':'Optional';label.append(check,title,mark);
      const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='What Ledger reads';const p=document.createElement('p');p.textContent=source.reads+' | Extracts: '+source.extracts.join(', ')+' | Discards: '+source.discards.join(', ')+' | Network: '+source.network;
      details.append(summary,p);item.append(label,details);el(source.detected||source.enabled?'sources':'optional-sources').append(item);
    }
    text('source-summary',detected?detected+' supported local source'+(detected===1?'':'s')+' detected. Review the selection below.':'No native source folders detected. Expand other integrations to choose a supported tool.');
    if(!detected&&!s.sources.some(x=>x.enabled))el('extra-sources').open=true;
    initialized=true;
  }
  text('status',s.job.message);paintButtons(s);
  el('measure-again').hidden=!s.canRefresh;
  text('setup-title',s.canRefresh?'Manage your sources.':'Choose your AI tools.');
  text('release-label',s.release+' · '+s.platform+' '+s.architecture);
  text('diagnostics',JSON.stringify({release:s.release,platform:s.platform,architecture:s.architecture,...s.diagnostics,measurement:s.job.code||s.job.state,background:s.background.enabled?'authorized':'off'},null,2));
  el('activity').hidden=!s.snapshot;el('empty-activity').hidden=!!s.snapshot;el('share-unavailable').hidden=!!s.snapshot;el('connect').hidden=!s.snapshot;el('public').hidden=!s.snapshot||!s.paired;el('session-refresh').hidden=!s.snapshot&&!s.autoRefresh;
  text('overview-background',s.background.enabled?'Background measurement is authorized.':s.background.configured?'Background measurement needs your attention.':'Background measurement is off.');
  if(s.snapshot){text('tokens',Number(s.snapshot.tokens).toLocaleString());text('days',s.snapshot.days??'—');text('tool-count',s.snapshot.providers.length);text('providers',s.snapshot.providers.join(' · ')||'No sources reported');text('measured',(s.job.state==='error'?'Previous record · ':s.job.state==='running'?'Previous record while measuring · ':'Measured ')+new Date(s.snapshot.generatedAt).toLocaleString());}
  renderHistory(s.snapshot);
  if(!s.snapshot)text('measured','No current signed record.');
  el('background').hidden=!s.snapshot&&!s.background.configured;
  el('enable-background').hidden=s.background.enabled||!s.snapshot;
  el('stop-background').hidden=!s.background.configured;
  text('background-status',(s.background.enabled?'Permission active · OS schedule configured':s.background.cleanupPending?'Permission revoked · schedule cleanup not confirmed':s.background.configured?'Paused: current settings differ from approval.':'Persistent measurement is off.')+(s.background.last?' · Last state: '+s.background.last.state+' at '+new Date(s.background.last.at).toLocaleString():''));
  el('sync-controls').hidden=!s.autoRefresh||!s.paired;
  el('enable-sync').hidden=s.publicRefresh;el('stop-sync').hidden=!s.publicRefresh;text('sync-status',s.syncMessage);
  el('enable-refresh').hidden=s.autoRefresh;el('stop-refresh').hidden=!s.autoRefresh;
  text('refresh-status',s.autoRefresh?'Local refresh enabled · next check '+new Date(s.refreshNextAt).toLocaleTimeString():'Automatic local refresh is off.');
  if(s.paired){el('pair').textContent='Reconnect device';text('pair-status','Device credential saved. Review your record to check account access.');}
}
async function refresh(){if(polling||closed)return;polling=true;try{const s=await api('state');if(!closed)populate(s);}finally{polling=false;}}
let customHandle=false;el('handle').addEventListener('input',()=>{customHandle=true;});
el('name').addEventListener('input',()=>{if(!customHandle)el('handle').value=el('name').value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,39);});
bind('measure',async()=>{reviewed=null;el('review-info').hidden=true;await api('measure',{name:el('name').value,handle:el('handle').value,sources:[...document.querySelectorAll('.source-check:checked')].map(x=>x.value),consent:el('allow').checked});goToOverview=true;await refresh();});
bind('measure-again',async()=>{reviewed=null;el('review-info').hidden=true;await api('measure-again',{});await refresh();});
bind('check-update',async()=>{text('update-status','Checking public release metadata…');el('update-link').hidden=true;try{const r=await api('check-update',{});text('update-status',r.status==='available'?'Update available: '+r.latest:r.status==='current'?'No newer matching release found.':'No verified matching package found.');el('update-link').href=r.status==='available'&&typeof r.releaseUrl==='string'&&r.releaseUrl.startsWith('https://github.com/TheArtOfSound/TOKENS/releases/tag/v0.2.0-portable.')?r.releaseUrl:'https://ledger.imagineqira.com/join/';el('update-link').hidden=r.status==='current';}catch(e){text('update-status','Could not check for updates.');el('update-link').hidden=false;throw e;}});
bind('enable-sync',async()=>{await api('public-refresh',{enabled:true,consent:el('sync-consent').checked});await refresh();});
bind('stop-sync',async()=>{await api('public-refresh',{enabled:false});el('sync-consent').checked=false;await refresh();});
bind('enable-background',async()=>{await api('background',{enabled:true,consent:el('background-consent').checked});await refresh();});
bind('stop-background',async()=>{const r=await api('background',{enabled:false});el('background-consent').checked=false;await refresh();if(!r.schedulerRemoved)text('background-status','Permission revoked. OS schedule removal could not be confirmed; subsequent runs are denied.');});
bind('enable-refresh',async()=>{await api('refresh',{enabled:true,consent:el('refresh-consent').checked});await refresh();});
bind('stop-refresh',async()=>{await api('refresh',{enabled:false});el('refresh-consent').checked=false;await refresh();});
bind('pair',async()=>{const p=await api('pair/start',{});el('key').textContent=p.keyId;el('pair-link').href=p.url;el('pair-info').hidden=false;});
bind('claim',async()=>{const p=await api('pair/claim',{});text('pair-status',p.status==='paired'?'Device connected.':'Approval pending.');await refresh();});
bind('review',async()=>{reviewed=await api('review',{});text('public-handle','Public handle: @'+reviewed.handle);const s=reviewed.snapshot;const fields=Array.isArray(s.privacy?.fieldsPublished)?s.privacy.fieldsPublished.join(', '):'See exact record';text('review-summary','Name: '+(s.profile?.identity?.displayName||'Not included')+'\\nTools: '+Object.keys(s.providers||{}).join(', ')+'\\nReported tokens: '+Number(s.totals?.totalTokens||0).toLocaleString()+'\\nPublished fields: '+fields);text('payload',JSON.stringify(reviewed.snapshot,null,2));el('publish-consent').checked=false;el('review-info').hidden=false;});
bind('publish',async()=>{if(!reviewed||!el('publish-consent').checked)throw new Error('Review and explicitly approve the snapshot.');const r=await api('publish',{handle:reviewed.handle,digest:reviewed.digest,consent:true});text('publication','Published and verified.');el('profile-link').href=r.url;el('profile-link').hidden=false;el('review-info').hidden=true;reviewed=null;});
bind('quit',async()=>{await api('quit',{});closed=true;clearInterval(timer);sessionStorage.removeItem('ledger-local-session');el('quit').hidden=true;document.querySelector('main').textContent='Ledger session closed. Your records remain on this device. Any separately authorized background measurement continues until you disable it.';});
if(!/^[a-f0-9]{64}$/.test(token))showError(new Error('Open Ledger from its launcher to start a private session.'));else {refresh().catch(showError);timer=setInterval(()=>refresh().catch(()=>{}),2000);}
`;

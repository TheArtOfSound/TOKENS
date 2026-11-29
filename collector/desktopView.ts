/** Local-only graphical collector UI; no remote assets or telemetry. */
export function renderDesktop(nonce:string):string {
return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ledger — your activity</title><style nonce="'+nonce+'">'+CSS+'</style></head><body>'+HTML+'<script nonce="'+nonce+'">'+JS+'</script></body></html>';
}


const CSS = `
:root{color-scheme:dark;--bg:#111614;--panel:#1a211e;--line:#34413a;--ink:#e8eee8;--muted:#a6b6ab;--accent:#c4e997}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 system-ui,sans-serif}header,main,footer{max-width:900px;margin:auto;padding:24px}header{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--line)}.brand{font-size:25px;font-weight:700;letter-spacing:-.06em}.eyebrow{font-size:11px;letter-spacing:.15em;text-transform:uppercase;color:var(--muted)}h1{font-size:clamp(30px,5vw,54px);line-height:1.05;letter-spacing:-.055em;margin:16px 0}h2{font-size:21px;letter-spacing:-.03em;margin:0 0 12px}p{color:var(--muted)}section{padding:24px 0;border-bottom:1px solid var(--line)}.fields,.metrics{display:grid;grid-template-columns:1fr 1fr;gap:16px}.field{display:grid;gap:6px}input:not([type=checkbox]){width:100%;border:1px solid var(--line);background:var(--panel);color:var(--ink);padding:12px;border-radius:6px;font:inherit}button,a.action{font:inherit;font-weight:650;color:#172015;background:var(--accent);border:0;border-radius:6px;padding:12px 18px;cursor:pointer;text-decoration:none;display:inline-block}button.secondary{background:transparent;color:var(--ink);border:1px solid var(--line)}button:disabled{opacity:.45;cursor:not-allowed}button:focus-visible,a:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:4px}.source{border-top:1px solid var(--line);padding:12px 0}.source label{display:flex;align-items:center;gap:12px}.source small{color:var(--muted);margin-left:auto}input[type=checkbox]{accent-color:var(--accent);width:18px;height:18px;flex-shrink:0}details{margin:8px 0 0 30px;color:var(--muted)}summary{cursor:pointer}.consent{display:flex;align-items:flex-start;gap:10px;margin:18px 0}.metric{background:var(--panel);padding:18px;border-radius:6px}.metric strong{display:block;font-size:clamp(23px,4vw,36px);letter-spacing:-.045em;overflow-wrap:anywhere}.muted{color:var(--muted)}#status{min-height:26px;color:var(--accent)}#error{color:#ffc5af;white-space:pre-wrap}pre{max-height:280px;overflow:auto;padding:15px;background:var(--panel);white-space:pre-wrap;overflow-wrap:anywhere}code{overflow-wrap:anywhere}a{color:var(--accent)}[hidden]{display:none!important}footer{display:flex;justify-content:space-between;gap:16px;align-items:center}@media(max-width:560px){header,main,footer{padding:18px}.fields,.metrics{grid-template-columns:1fr}section{padding:20px 0}.source small{font-size:11px}}
`;
const HTML = `
<header><div class="brand">Ledger<span class="muted">.</span></div><span class="eyebrow">Local workspace</span></header>
<main>
<div class="eyebrow">Your work, your record</div><h1>See the work behind your AI usage.</h1><p>Measure activity on this device. Review the record before choosing whether to make it public.</p>
<section id="setup"><h2>01 / Set up your record</h2><div class="fields"><label class="field">Display name or pseudonym<input id="name" maxlength="60" autocomplete="off"></label><label class="field">Handle<input id="handle" maxlength="39" autocomplete="off"></label></div><h3>Activity sources</h3><p>Detected folders are shown below. No log contents are read until you approve measurement.</p><p id="source-summary" role="status"></p><div id="sources"></div><details id="extra-sources"><summary>Other integrations and optional project scan</summary><p>Some integrations require ccusage. Select only tools you use. Project scanning is optional and not needed for token measurement.</p><div id="optional-sources"></div></details><label class="consent"><input type="checkbox" id="allow"><span>I authorize local measurement of the selected sources. This does not authorize publication.</span></label><button id="measure">Measure my activity</button> <button id="measure-again" class="secondary" hidden>Refresh saved sources</button><p id="status" role="status"></p></section>
<section id="activity" hidden><div class="eyebrow">Private · on this device</div><h2>02 / Your activity</h2><div class="metrics"><div class="metric"><span class="muted">Reported tokens incl. cache</span><strong id="tokens"></strong></div><div class="metric"><span class="muted">Active days</span><strong id="days"></strong></div></div><p id="providers"></p><p id="measured"></p><p>Signature verified locally. Token volume does not establish expertise, productivity or identity.</p><label class="consent"><input type="checkbox" id="refresh-consent"><span>Allow Ledger to refresh these approved local sources every 30 minutes while this application runs. Public updates require separate permission.</span></label><button id="enable-refresh" class="secondary">Enable local refresh</button> <button id="stop-refresh" class="secondary" hidden>Stop local refresh</button><p id="refresh-status" role="status"></p></section><section id="background" hidden><h2>Keep measuring on this computer</h2><p>Optional: use your operating system’s user-level scheduler to refresh approved local sources every 30 minutes, including after Ledger closes or you sign in again. No automatic uploads. Stop this separately before moving or uninstalling Ledger.</p><label class="consent"><input id="background-consent" type="checkbox"><span>I authorize persistent local measurement under my current source settings.</span></label><button id="enable-background" class="secondary">Enable background measurement</button> <button id="stop-background" class="secondary" hidden>Stop background measurement</button><p id="background-status" role="status"></p></section>
<section id="connect" hidden><h2>03 / Optional account connection</h2><p>Connect a Qira account to publish later. Pairing alone does not upload your activity.</p><button id="pair" class="secondary">Connect device</button><div id="pair-info" hidden><p>Compare your device key <code id="key"></code> with the browser approval screen.</p><a id="pair-link" class="action" target="_blank" rel="noopener noreferrer">Open account approval</a> <button id="claim" class="secondary">Check approval</button></div><p id="pair-status" role="status"></p></section>
<section id="public" hidden><h2>04 / Optional public profile</h2><p>Only publish if you want this record publicly searchable. Third parties may archive copies.</p><button id="review" class="secondary">Review exact public record</button><div id="review-info" hidden><p id="public-handle"></p><pre id="payload" tabindex="0"></pre><label class="consent"><input id="publish-consent" type="checkbox"><span>I reviewed this exact snapshot and consent to its public publication.</span></label><button id="publish">Publish my profile</button></div><p id="publication" role="status"></p><div id="sync-controls" hidden><h3>Optional public refresh</h3><p><a href="https://ledger.imagineqira.com/account" target="_blank" rel="noopener noreferrer">Manage public update permission in your account</a>. The current approved public record can receive future measurements; changed scope requires review.</p><label class="consent"><input type="checkbox" id="sync-consent"><span>Allow this session to update my existing public profile automatically.</span></label><button id="enable-sync" class="secondary">Enable public updates</button> <button id="stop-sync" class="secondary" hidden>Stop public updates</button><p id="sync-status" role="status"></p></div><a id="profile-link" hidden target="_blank" rel="noopener noreferrer">Open public profile</a></section>
<section id="support"><h2>Application and recovery</h2><p id="release-label"></p><button id="check-update" class="secondary">Check for updates</button><p id="update-status" role="status"></p><a id="update-link" href="https://ledger.imagineqira.com/join/" target="_blank" rel="noopener noreferrer" hidden>Open official download page</a><details><summary>Local diagnostics</summary><p>These status codes contain no file paths, names, credentials, conversation content or usage totals. Nothing is sent automatically.</p><pre id="diagnostics"></pre></details></section><p id="error" role="alert"></p>
</main><footer><span class="muted">Ledger by Qira · Private by default</span><button id="quit" class="secondary">Close local session</button></footer>
`;
const JS = `
'use strict';
const token=location.hash.slice(1)||sessionStorage.getItem('ledger-local-session')||'';
if(/^[a-f0-9]{64}$/.test(token)){sessionStorage.setItem('ledger-local-session',token);history.replaceState(null,'',location.pathname);}
const el=id=>document.getElementById(id);
let reviewed=null, timer=null, initialized=false;
async function api(route,data){
  const r=await fetch('/api/'+route,{method:data===undefined?'GET':'POST',headers:{authorization:'Bearer '+token,...(data===undefined?{}:{'content-type':'application/json'})},...(data===undefined?{}:{body:JSON.stringify(data)})});
  const j=await r.json();if(!r.ok)throw new Error(j.error||'Operation failed.');return j;
}
function showError(err){el('error').textContent=err.message||String(err);}
function text(id,value){el(id).textContent=value;}
function bind(id,fn){el(id).addEventListener('click',async()=>{el('error').textContent='';el(id).disabled=true;try{await fn();}catch(e){showError(e);}finally{el(id).disabled=false;}});}
function populate(s){
  if(!initialized){
    el('name').value=s.profile.displayName;el('handle').value=s.profile.handle;
    let detected=0; const fresh=!s.profile.handle;
    for(const source of [...s.sources].sort((a,b)=>Number(b.detected)-Number(a.detected))){
      if(source.detected)detected++;
      const item=document.createElement('div');item.className='source';
      const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.value=source.key;check.checked=source.enabled||(fresh&&source.detected);check.className='source-check';
      const title=document.createElement('span');title.textContent=source.name;
      const mark=document.createElement('small');mark.textContent=source.detected?'Detected':'Optional';label.append(check,title,mark);
      const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='What Ledger reads';const p=document.createElement('p');p.textContent=source.reads+' | Extracts: '+source.extracts.join(', ')+' | Discards: '+source.discards.join(', ')+' | Network: '+source.network;
      details.append(summary,p);item.append(label,details);el(source.detected||source.enabled?'sources':'optional-sources').append(item);
    }
    text('source-summary',detected?detected+' supported local source'+(detected===1?'':'s')+' detected. Review the selection below.':'No native source folders detected. Expand other integrations to choose a supported tool.');
    if(!detected&&!s.sources.some(x=>x.enabled))el('extra-sources').open=true;
    initialized=true;
  }
  text('status',s.job.message);el('measure').disabled=s.job.state==='running';
  el('measure-again').hidden=!s.canRefresh;el('measure-again').disabled=s.job.state==='running';
  text('release-label',s.release+' · '+s.platform+' '+s.architecture);
  text('diagnostics',JSON.stringify({release:s.release,platform:s.platform,architecture:s.architecture,...s.diagnostics,measurement:s.job.code||s.job.state,background:s.background.enabled?'authorized':'off'},null,2));
  el('activity').hidden=!s.snapshot;el('connect').hidden=!s.snapshot;el('public').hidden=!s.snapshot||!s.paired;
  if(s.snapshot){text('tokens',Number(s.snapshot.tokens).toLocaleString());text('days',s.snapshot.days??'—');text('providers',s.snapshot.providers.join(' · ')||'No sources reported');text('measured',(s.job.state==='error'?'Previous record · ':s.job.state==='running'?'Previous record while measuring · ':'Measured ')+new Date(s.snapshot.generatedAt).toLocaleString());}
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
async function refresh(){populate(await api('state'));}
let customHandle=false;el('handle').addEventListener('input',()=>{customHandle=true;});
el('name').addEventListener('input',()=>{if(!customHandle)el('handle').value=el('name').value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,39);});
bind('measure',async()=>{reviewed=null;el('review-info').hidden=true;await api('measure',{name:el('name').value,handle:el('handle').value,sources:[...document.querySelectorAll('.source-check:checked')].map(x=>x.value),consent:el('allow').checked});await refresh();});
bind('measure-again',async()=>{reviewed=null;el('review-info').hidden=true;await api('measure-again',{});await refresh();});
bind('check-update',async()=>{text('update-status','Checking public release metadata…');el('update-link').hidden=true;try{const r=await api('check-update',{});text('update-status',r.status==='available'?'Update available: '+r.latest:r.status==='current'?'No newer matching release found.':'No verified matching package found.');el('update-link').hidden=r.status==='current';}catch(e){text('update-status','Could not check for updates.');el('update-link').hidden=false;throw e;}});
bind('enable-sync',async()=>{await api('public-refresh',{enabled:true,consent:el('sync-consent').checked});await refresh();});
bind('stop-sync',async()=>{await api('public-refresh',{enabled:false});el('sync-consent').checked=false;await refresh();});
bind('enable-background',async()=>{await api('background',{enabled:true,consent:el('background-consent').checked});await refresh();});
bind('stop-background',async()=>{const r=await api('background',{enabled:false});el('background-consent').checked=false;await refresh();if(!r.schedulerRemoved)text('background-status','Permission revoked. OS schedule removal could not be confirmed; subsequent runs are denied.');});
bind('enable-refresh',async()=>{await api('refresh',{enabled:true,consent:el('refresh-consent').checked});await refresh();});
bind('stop-refresh',async()=>{await api('refresh',{enabled:false});el('refresh-consent').checked=false;await refresh();});
bind('pair',async()=>{const p=await api('pair/start',{});el('key').textContent=p.keyId;el('pair-link').href=p.url;el('pair-info').hidden=false;});
bind('claim',async()=>{const p=await api('pair/claim',{});text('pair-status',p.status==='paired'?'Device connected.':'Approval pending.');await refresh();});
bind('review',async()=>{reviewed=await api('review',{});text('public-handle','Public handle: @'+reviewed.handle);text('payload',JSON.stringify(reviewed.snapshot,null,2));el('publish-consent').checked=false;el('review-info').hidden=false;});
bind('publish',async()=>{if(!reviewed||!el('publish-consent').checked)throw new Error('Review and explicitly approve the snapshot.');const r=await api('publish',{handle:reviewed.handle,digest:reviewed.digest,consent:true});text('publication','Published and verified.');el('profile-link').href=r.url;el('profile-link').hidden=false;el('review-info').hidden=true;reviewed=null;});
bind('quit',async()=>{await api('quit',{});clearInterval(timer);sessionStorage.removeItem('ledger-local-session');document.querySelector('main').textContent='Ledger session closed. Your records remain on this device. Any separately authorized background measurement continues until you disable it.';});
if(!/^[a-f0-9]{64}$/.test(token))showError(new Error('Open Ledger from its launcher to start a private session.'));else {refresh().catch(showError);timer=setInterval(()=>refresh().catch(()=>{}),2000);}
`;

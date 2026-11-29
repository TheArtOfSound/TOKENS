import { useEffect, useState } from 'react';
import { LocalSnapshotPreview } from './LocalSnapshotPreview';
import { href } from '../lib/router';

const RELEASE='https://github.com/TheArtOfSound/TOKENS/releases';
const TAG='v0.2.0-portable.2';
const PACKAGES=[
  {id:'windows',name:'Windows',arch:'64-bit Intel / AMD',asset:'ledger-win32-x64.zip',instructions:'Extract the ZIP, open Ledger.cmd, and follow the local graphical setup.'},
  {id:'mac',name:'macOS',arch:'Apple Silicon (M-series)',asset:'ledger-darwin-arm64.tar.gz',instructions:'Extract the archive and run ./ledger from its folder. The graphical interface opens in your browser.'},
  {id:'linux',name:'Linux',arch:'64-bit Intel / AMD',asset:'ledger-linux-x64.tar.gz',instructions:'Extract the archive and run ./ledger from its folder. The graphical interface opens in your browser.'}
] as const;
type OS=typeof PACKAGES[number]['id'];
type Asset={name:string;browser_download_url:string;size:number};
function detect():OS|null{
  if(typeof navigator==='undefined')return null;
  const p=navigator.platform.toLowerCase(),ua=navigator.userAgent.toLowerCase();
  if(/android|iphone|ipad|mobile/.test(ua))return null;
  return p.includes('win')?'windows':p.includes('mac')?'mac':p.includes('linux')?'linux':null;
}
export function Join(){
  const [os,setOS]=useState<OS|null>(detect);
  const [assets,setAssets]=useState<Asset[]|null>(null);
  const [error,setError]=useState(false);
  const [managed,setManaged]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    fetch('https://api.github.com/repos/TheArtOfSound/TOKENS/releases/tags/'+TAG,{signal:controller.signal})
      .then(async r=>{if(!r.ok)throw Error('Release unavailable');return r.json();})
      .then(d=>{if(!controller.signal.aborted)setAssets(Array.isArray(d.assets)?d.assets:[]);})
      .catch(()=>{if(!controller.signal.aborted)setError(true);});
    fetch('/api/publish/v1/health',{signal:controller.signal,cache:'no-store'})
      .then(async r=>r.ok?r.json():null)
      .then(d=>{if(!controller.signal.aborted)setManaged(d?.service==='ledger-managed-publication'&&d.version===1);})
      .catch(()=>{});
    return()=>controller.abort();
  },[]);
  const selected=PACKAGES.find(p=>p.id===os);
  const asset=(name:string)=>assets?.find(a=>a.name===name&&a.browser_download_url===RELEASE+'/download/'+TAG+'/'+name&&a.size>0);
  const download=selected?asset(selected.asset):null;
  const checksum=selected?asset(selected.asset+'.sha256'):null;
  return <section className="join" id="join">
    <header className="join-head">
      <p className="join-time">Ledger portable beta · Local-first activity records</p>
      <h1>Start with your own activity.</h1>
      <p className="lede">Download Ledger, choose which AI tools to measure, and see your signed activity record privately. Connect your Qira account only if you want to publish.</p>
    </header>
    <div className="jcard jcard-pad wizard-step">
      <h2>1. Get Ledger</h2>
      <p>No separate Git, Node.js or npm installation is needed for the portable package. Choose your operating system.</p>
      <div className="os-tabs" role="group" aria-label="Operating system">
        {PACKAGES.map(p=><button key={p.id} type="button" aria-pressed={os===p.id} className={'os-tab '+(os===p.id?'is-active':'')} onClick={()=>setOS(p.id)}>{p.name}</button>)}
      </div>
      {selected?<><h3>{selected.name} · {selected.arch}</h3><p>{selected.instructions}</p>
        {download&&checksum?<><a className="btn btn-primary" href={download.browser_download_url}>Download Ledger for {selected.name}</a><p className="muted">{(download.size/1024/1024).toFixed(1)} MB · Portable beta · Unsigned</p>{checksum?<a href={checksum.browser_download_url}>SHA-256 checksum</a>:null}</>:<p role="status">{error?'The download could not be verified here. Check the public releases page.':assets?'No matching package is published yet.':'Checking available downloads…'}</p>}
      </>:<p>On a phone or tablet, choose a package for the computer that runs your AI tools. Mobile browsers cannot read desktop provider logs.</p>}
      <p><a href={RELEASE} target="_blank" rel="noopener noreferrer">All public releases and checksums</a></p>
      <p className="muted">These are unsigned portable beta packages, not signed or notarized installers. Do not bypass operating system security warnings. Intel Mac, Windows ARM and Linux ARM are not included in this initial release.</p>
    </div>
    <div className="jcard jcard-pad wizard-step">
      <h2>2. Measure privately</h2>
      <ol className="wizard-steps-list"><li>Open the local Ledger application.</li><li>Enter a display name and handle.</li><li>Choose and approve the sources you want Ledger to read.</li><li>Review your signed activity record in the graphical dashboard.</li></ol>
      <p>Optional integrations may still need their own provider tools. Nothing becomes public because you installed or scanned.</p>
    </div>
    <div className="jcard jcard-pad wizard-step">
      <h2>3. Connect and publish — optional</h2>
      <p>{managed?'Managed publication is available. Connect your signing device to your Qira account, review the exact sanitized record, then explicitly publish. No GitHub account is required.':'Managed publishing is not confirmed available on this deployment. Keep measuring locally; do not send private records to an unverified service.'}</p>
      <a className="btn btn-ghost" href={href({name:'account'})}>Manage Ledger account</a>
      <p className="muted">Public records can be indexed or archived by third parties. You can withdraw Ledger-hosted records through your account. Device pairing and automatic updates require separate consent.</p>
    </div>
    <details className="jcard jcard-pad"><summary>Already have a signed snapshot?</summary><LocalSnapshotPreview /></details>
    <details className="jcard jcard-pad"><summary>Developer and existing Git-based installations</summary>
      <p>Git and Node.js 22.5+ are required for this alternative. Review the <a href="https://github.com/TheArtOfSound/TOKENS">source repository</a> before running any script.</p>
      <p><a href="/install.ps1">Windows installation script</a> · <a href="/install.sh">macOS/Linux installation script</a></p>
      <p>Existing clones: update with <code>git pull --ff-only</code>, install with <code>npm ci</code>, then run <code>npm run join</code>.</p>
      <p>Legacy GitHub-hosted records remain supported separately: use <code>npm run unlist</code> to withdraw a legacy listing. Historical git commits and copies may remain.</p>
    </details>
    <section className="join-honest"><h3>What Ledger establishes</h3><p>A valid signature establishes record integrity and signing-key control. Token volume is an activity signal, not evidence of expertise, legal identity, productivity or authorship.</p><a href={href({name:'verify'})}>How verification works</a></section>
  </section>;
}

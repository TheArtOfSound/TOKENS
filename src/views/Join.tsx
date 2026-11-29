import { useEffect, useState } from 'react';
import { LocalSnapshotPreview } from './LocalSnapshotPreview';
import { href } from '../lib/router';

const RELEASE='https://github.com/TheArtOfSound/TOKENS/releases';
const TAG='v0.2.0-portable.6';
const FALLBACK_TAG='v0.2.0-portable.3';
const PACKAGES=[
  {id:'windows',name:'Windows',architectures:[
    {id:'x64',label:'Intel / AMD (64-bit)',portable:'ledger-win32-x64.zip',native:'ledger-win32-x64-setup.exe'},
    {id:'arm64',label:'ARM64 (Snapdragon)',portable:'ledger-win32-arm64.zip',native:'ledger-win32-arm64-setup.exe'}],
    instructions:'Open the setup file, install Ledger for your user account, then launch Ledger from the Start menu.',
    fallback:'Extract the ZIP, open Ledger.cmd, and follow the graphical setup.'},
  {id:'mac',name:'macOS',architectures:[
    {id:'arm64',label:'Apple Silicon (M-series)',portable:'ledger-darwin-arm64.tar.gz',native:'ledger-darwin-arm64.dmg'},
    {id:'x64',label:'Intel Mac',portable:'ledger-darwin-x64.tar.gz',native:'ledger-darwin-x64.dmg'}],
    instructions:'Open the disk image, drag Ledger to Applications, and open Ledger from Finder.',
    fallback:'Extract the archive and run ./ledger from its folder.'},
  {id:'linux',name:'Linux',architectures:[
    {id:'x64',label:'Intel / AMD (64-bit)',portable:'ledger-linux-x64.tar.gz',native:'ledger-linux-x64.deb'},
    {id:'arm64',label:'ARM64',portable:'ledger-linux-arm64.tar.gz',native:'ledger-linux-arm64.deb'}],
    instructions:'For Debian or Ubuntu, open the package in your software installer. Then open Ledger from your app menu. For other distributions, use the portable archive.',
    fallback:'Extract the archive and run ./ledger from its folder.'}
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
  const [arch,setArch]=useState<'x64'|'arm64'>(()=>detect()==='mac'?'arm64':'x64');
  const [assets,setAssets]=useState<Asset[]|null>(null);
  const [releaseTag,setReleaseTag]=useState(TAG);
  const [error,setError]=useState(false);
  const [managed,setManaged]=useState<'checking'|'available'|'unavailable'>('checking');
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    setError(false);
    async function loadRelease(){
      for(const tag of [TAG,'v0.2.0-portable.5','v0.2.0-portable.4',FALLBACK_TAG]){
        try{
          const r=await fetch('https://api.github.com/repos/TheArtOfSound/TOKENS/releases/tags/'+tag,{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(6000)])});
          if(!r.ok)continue;
          const d=await r.json();
          if(!controller.signal.aborted&&Array.isArray(d.assets)&&!d.draft){setReleaseTag(tag);setAssets(d.assets);return;}
        }catch{if(controller.signal.aborted)return;}
      }
      if(!controller.signal.aborted)setError(true);
    }
    void loadRelease();
    fetch('/api/publish/v1/health',{signal:controller.signal,cache:'no-store'})
      .then(async r=>r.ok?r.json():null)
      .then(d=>{if(!controller.signal.aborted)setManaged(d?.service==='ledger-managed-publication'&&d.version===1?'available':'unavailable');})
      .catch(()=>{if(!controller.signal.aborted)setManaged('unavailable');});
    return()=>controller.abort();
  },[attempt]);
  const selected=PACKAGES.find(p=>p.id===os);
  const variant=selected?.architectures.find(p=>p.id===arch);
  const asset=(name:string)=>assets?.find(a=>a.name===name&&a.browser_download_url===RELEASE+'/download/'+releaseTag+'/'+name&&a.size>0);
  const native=variant?asset(variant.native):null;
  const nativeChecksum=variant?asset(variant.native+'.sha256'):null;
  const portable=variant?asset(variant.portable):null;
  const portableChecksum=variant?asset(variant.portable+'.sha256'):null;
  const hasNative=!!native&&!!nativeChecksum;
  const download=hasNative?native:portable;
  const checksum=hasNative?nativeChecksum:portableChecksum;
  return <section className="join" id="join">
    <header className="join-head">
      <p className="join-time">Ledger desktop beta · Local-first activity records</p>
      <h1>Download Ledger.</h1>
      <p className="lede">Download Ledger, choose which AI tools to measure, and see your signed activity record privately. Connect your Qira account only if you want to publish.</p>
    </header>
    <div className="jcard jcard-pad wizard-step">
      <h2>1. Get Ledger</h2>
      <p>Free desktop software. No separate Git, Node.js or npm installation. Select the computer that runs your AI tools.</p>
      <div className="os-tabs" role="group" aria-label="Operating system">
        {PACKAGES.map(p=><button key={p.id} type="button" aria-pressed={os===p.id} className={'os-tab '+(os===p.id?'is-active':'')} onClick={()=>{setOS(p.id);setArch(p.id==='mac'?'arm64':'x64');}}>{p.name}</button>)}
      </div>
      {selected&&variant?<><h3>{selected.name}</h3>
        <label>Processor <select value={arch} onChange={e=>setArch(e.target.value==='arm64'?'arm64':'x64')}>
          {selected.architectures.map(p=><option value={p.id} key={p.id}>{p.label}</option>)}
        </select></label>
        <details><summary>Not sure which processor?</summary><p>Windows: Settings → System → About → System type. macOS: Apple menu → About This Mac (Chip or Processor). Linux: run <code>uname -m</code>; x86_64 means Intel/AMD, aarch64 means ARM64.</p></details>
        <p>{hasNative?selected.instructions:selected.fallback}</p>
        {download&&checksum?<><a className="btn btn-primary" href={download.browser_download_url}>Download Ledger for {selected.name}</a>
          <p className="muted">{(download.size/1024/1024).toFixed(1)} MB · {hasNative?'Desktop beta':'Portable beta'} · {releaseTag}</p>
          <a href={checksum.browser_download_url}>SHA-256 checksum</a>
          {hasNative&&portable&&portableChecksum?<p><a href={portable.browser_download_url}>Portable alternative</a> · <a href={portableChecksum.browser_download_url}>Checksum</a></p>:null}
        </>:<p role="status">{error?'The download could not be verified here. Check the public releases page.':assets?'No matching package is published yet for this processor.':'Checking available downloads…'}</p>}
      </>:<p>On a phone or tablet, choose a package for the computer that runs your AI tools. Mobile browsers cannot read desktop provider logs.</p>}
      <p><a href={RELEASE} target="_blank" rel="noopener noreferrer">All public releases and checksums</a>{error?<><span> · </span><button type="button" className="btn btn-ghost" onClick={()=>setAttempt(v=>v+1)}>Retry download lookup</button></>:null}</p>
      <p className="muted">Windows packages are unsigned; macOS packages have ad-hoc integrity signing only, not Developer ID signing or notarization. Do not bypass operating system security warnings. Linux native packages target Debian/Ubuntu; portable alternatives may work elsewhere. Only released, checksummed downloads are offered.</p>
    </div>
    <div className="jcard jcard-pad wizard-step">
      <h2>2. Measure privately</h2>
      <ol className="wizard-steps-list"><li>Open the local Ledger application. It displays a private dashboard in your browser.</li><li>Enter a display name and handle.</li><li>Choose and approve the sources you want Ledger to read.</li><li>Review your signed activity record in the graphical dashboard.</li></ol>
      <p>Optional integrations may still need their own provider tools. Nothing becomes public because you installed or scanned.</p>
    </div>
    <div className="jcard jcard-pad wizard-step">
      <h2>3. Connect and publish — optional</h2>
      <p>{managed==='available'?'Managed publication is available. Connect your signing device to your Qira account, review the exact sanitized record, then explicitly publish. No GitHub account is required.':managed==='checking'?'Checking the optional publishing service. You can measure privately without connecting an account.':'Managed publishing is not confirmed available on this deployment. Keep measuring locally; do not send private records to an unverified service.'}</p>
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

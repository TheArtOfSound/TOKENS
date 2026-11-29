import { useEffect, useState } from 'react';
import { LocalSnapshotPreview } from './LocalSnapshotPreview';
import { href } from '../lib/router';
import { DESKTOP_TAG,DESKTOP_RELEASE,DESKTOP_ASSETS } from '../lib/desktopDownloads';

const RELEASE=DESKTOP_RELEASE;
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
function detect():OS|null{
  if(typeof navigator==='undefined')return null;
  const p=navigator.platform.toLowerCase(),ua=navigator.userAgent.toLowerCase();
  if(/android|iphone|ipad|mobile/.test(ua))return null;
  return p.includes('win')?'windows':p.includes('mac')?'mac':p.includes('linux')?'linux':null;
}
export function Join(){
  const [os,setOS]=useState<OS|null>(detect);
  const [arch,setArch]=useState<'x64'|'arm64'>(()=>detect()==='mac'?'arm64':'x64');
  const [managed,setManaged]=useState<'checking'|'available'|'unavailable'>('checking');
  useEffect(()=>{
    const controller=new AbortController();
    fetch('/api/publish/v1/health',{signal:controller.signal,cache:'no-store'})
      .then(async r=>r.ok?r.json():null)
      .then(d=>{if(!controller.signal.aborted)setManaged(d?.service==='ledger-managed-publication'&&d.version===1?'available':'unavailable');})
      .catch(()=>{if(!controller.signal.aborted)setManaged('unavailable');});
    return()=>controller.abort();
  },[]);
  const selected=PACKAGES.find(p=>p.id===os);
  const variant=selected?.architectures.find(p=>p.id===arch);
  const asset=(name:string)=>DESKTOP_ASSETS.find(a=>a.name===name);
  const native=variant?asset(variant.native):null;
  const nativeChecksum=variant?asset(variant.native+'.sha256'):null;
  const portable=variant?asset(variant.portable):null;
  const portableChecksum=variant?asset(variant.portable+'.sha256'):null;
  const hasNative=!!native&&!!nativeChecksum;
  const download=hasNative?native:portable;
  const checksum=hasNative?nativeChecksum:portableChecksum;
  return <section className="join customer-download" id="join">
    <header className="join-head">
      <p className="join-time">Ledger desktop beta · Local-first activity records</p>
      <h1>Download Ledger.</h1>
      <p className="lede">Free for your computer. No account needed to see your activity.</p>
    </header>
    <div className="jcard jcard-pad wizard-step">
      <h2>Choose your computer</h2>
      <p>Choose the computer where you use your AI tools.</p>
      <div className="os-tabs" role="group" aria-label="Operating system">
        {PACKAGES.map(p=><button key={p.id} type="button" aria-pressed={os===p.id} className={'os-tab '+(os===p.id?'is-active':'')} onClick={()=>{setOS(p.id);setArch(p.id==='mac'?'arm64':'x64');}}>{p.name}</button>)}
      </div>
      {selected&&variant?<><h3>{selected.name}</h3>
        <label>Processor <select value={arch} onChange={e=>setArch(e.target.value==='arm64'?'arm64':'x64')}>
          {selected.architectures.map(p=><option value={p.id} key={p.id}>{p.label}</option>)}
        </select></label>
        <details><summary>Not sure which processor?</summary><p>Windows: Settings → System → About → System type. macOS: Apple menu → About This Mac (Chip or Processor). Linux: run <code>uname -m</code>; x86_64 means Intel/AMD, aarch64 means ARM64.</p></details>
        
        {download&&checksum?<><a className="btn btn-primary" href={download.browser_download_url}>Download Ledger for {selected.name}</a>
          <p className="muted">{(download.size/1024/1024).toFixed(1)} MB · {hasNative?'Desktop beta':'Portable beta'} · Beta {DESKTOP_TAG.split('.').at(-1)}</p>
          <p className="customer-install-hint">{hasNative?selected.instructions:selected.fallback}</p><details><summary>Other download options and checksums</summary><a href={checksum.browser_download_url}>SHA-256 checksum</a>
          {hasNative&&portable&&portableChecksum?<p><a href={portable.browser_download_url}>Portable alternative</a> · <a href={portableChecksum.browser_download_url}>Checksum</a></p>:null}</details>
        </>:<p role="status">No matching package is available. Choose another processor or view public releases.</p>}
      </>:<p>On a phone or tablet, choose a package for the computer that runs your AI tools. Mobile browsers cannot read desktop provider logs.</p>}
      <p className="muted"><a href={RELEASE} target="_blank" rel="noopener noreferrer">All releases and checksums</a></p>
      <p className="customer-beta-note">Beta software: Windows installers are unsigned; Mac apps are not notarized. Do not bypass operating-system security warnings. Linux installers target Debian and Ubuntu.</p>
    </div>
    <div className="jcard jcard-pad wizard-step">
      <h2>After you install</h2>
      <ol className="wizard-steps-list"><li>Open the local Ledger application. It displays a private dashboard in your browser.</li><li>Enter a display name and handle.</li><li>Choose and approve the sources you want Ledger to read.</li><li>Review your signed activity record in the graphical dashboard.</li></ol>
      <p>Optional integrations may still need their own provider tools. Nothing becomes public because you installed or scanned.</p>
    </div>
    <div className="jcard jcard-pad wizard-step">
      <h2>Want a public profile?</h2>
      <p>{managed==='available'?'Connect your Qira account from the desktop app, review your record, then choose Publish. No GitHub account required.':managed==='checking'?'Checking the optional publishing service. You can measure privately without connecting an account.':'Managed publishing is not confirmed available on this deployment. Keep measuring locally; do not send private records to an unverified service.'}</p>
      <a className="customer-text-link" href={href({name:'account'})}>Already connected? Open your account →</a>
      <p className="muted">Public records can be indexed or archived by third parties. You can withdraw Ledger-hosted records through your account. Device pairing and automatic updates require separate consent.</p>
    </div>
    <section className="jcard jcard-pad customer-help" id="getting-help" aria-labelledby="help-title">
      <h2 id="help-title">Need help getting started?</h2>
      <details><summary>Which AI tools can I measure?</summary><p>Ledger can detect local activity folders for Claude Code, Codex, Grok and Kimi. Other integrations may require additional provider tools. Ordinary browser-based chat history is not automatically available to Ledger.</p></details>
      <details><summary>I installed Ledger, but nothing opened.</summary><p>Open Ledger from your Start menu, Applications folder or Linux app menu. It opens a private dashboard in your default browser. Keep the local application running while using that dashboard. If your operating system blocks an unsigned beta package, do not bypass the warning.</p></details>
      <details><summary>Why is my activity empty?</summary><p>In Ledger, open Sources, select the tools you have used on this computer and approve local measurement. Refresh activity. A missing record can mean that a tool is unsupported, its logs are unavailable, or the current source permission excludes it.</p></details>
      <details><summary>What do the activity numbers mean?</summary><p>Reported token totals include cached tokens. They are not a bill, a productivity score or a measure of skill. Recorded days depend on the available logs.</p></details>
      <details><summary>Do I need to sign in or publish?</summary><p>No. You can measure and review your activity without an account. Use Share only if you want a public profile. Review the exact record before publishing.</p></details>
      <details><summary>Can I stop automatic measurement?</summary><p>Yes. Open Settings in the desktop app and stop background measurement and session refresh if enabled. Stop background measurement before moving or uninstalling Ledger.</p></details>
      <details><summary>How do I remove a public profile?</summary><p>Sign in to your <a href={href({name:'account'})}>Ledger account</a> and withdraw your managed public record. Copies held by other parties may remain. For older GitHub-hosted records, see the developer installation instructions below.</p></details>
      <p className="muted">Still stuck? <a href="https://github.com/TheArtOfSound/TOKENS/issues" target="_blank" rel="noopener noreferrer">Report a software issue</a>. Do not include provider logs, credentials or private activity records.</p>
    </section>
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

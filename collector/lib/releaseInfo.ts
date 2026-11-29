// The distributed build and release workflow must agree on this immutable tag.
export const RELEASE_TAG='v0.2.0-portable.8';
const ROOT='https://github.com/TheArtOfSound/TOKENS/releases';
const API='https://api.github.com/repos/TheArtOfSound/TOKENS/releases';
export function parseBeta(tag:unknown):number|null{
  if(typeof tag!=='string')return null;
  const match=/^v0\.2\.0-portable\.([1-9][0-9]{0,5})$/.exec(tag);
  return match?Number(match[1]):null;
}
export function selectUpdate(releases:unknown,platform:string,arch:string){
  if(!Array.isArray(releases))throw Error('Release metadata unavailable.');
  const current=parseBeta(RELEASE_TAG)!;
  const name=platform==='win32'?'ledger-win32-'+arch+'-setup.exe':platform==='darwin'?'ledger-darwin-'+arch+'.dmg':platform==='linux'?'ledger-linux-'+arch+'.deb':'';
  if(!name||!['x64','arm64'].includes(arch))return {status:'unsupported',installed:RELEASE_TAG};
  const candidate=releases.filter(r=>r&&r.draft===false&&parseBeta(r.tag_name)!==null).sort((a,b)=>parseBeta(b.tag_name)!-parseBeta(a.tag_name)!).find(r=>{
    const assets=Array.isArray(r.assets)?r.assets:[];
    return [name,name+'.sha256'].every(n=>assets.some((a:any)=>a.name===n&&Number.isSafeInteger(a.size)&&a.size>0&&a.browser_download_url===ROOT+'/download/'+r.tag_name+'/'+n));
  });
  if(!candidate)return {status:'unavailable',installed:RELEASE_TAG};
  if(parseBeta(candidate.tag_name)!<=current)return {status:'current',installed:RELEASE_TAG};
  return {status:'available',installed:RELEASE_TAG,latest:candidate.tag_name,page:'https://ledger.imagineqira.com/join/',releaseUrl:ROOT+'/tag/'+candidate.tag_name};
}
export async function checkUpdate(){
  // Explicit button only. No activity data, account cookies, or device credentials
  // are sent. Never download or execute software inside this endpoint.
  const r=await fetch(API+'?per_page=20',{headers:{accept:'application/vnd.github+json'},redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error('Update service unavailable. Try the official download page.');
  const raw=await r.text();
  if(raw.length>2_000_000)throw Error('Release metadata too large.');
  return selectUpdate(JSON.parse(raw),process.platform,process.arch);
}

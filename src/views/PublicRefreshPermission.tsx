import { useEffect,useState } from 'react';
type State={published:boolean;autoSync:boolean;payloadSha256:string|null;profileUrl:string|null};
export function PublicRefreshPermission(){
  const [state,setState]=useState<State|null>(null);
  const [agree,setAgree]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function load(){
    const r=await fetch('/api/publish/v1/me',{credentials:'same-origin',cache:'no-store'});
    if(!r.ok)throw new Error('Public refresh status is unavailable.');
    setState(await r.json());
  }
  useEffect(()=>{load().catch(e=>setError(e.message));},[]);
  async function change(enabled:boolean){
    if(enabled&&!agree)return;
    setBusy(true);setError('');
    try{
      const r=await fetch('/api/publish/v1/sync-consent',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({enabled,consent:enabled&&agree,payloadSha256:state?.payloadSha256})});
      const data=await r.json().catch(()=>null);
      if(!r.ok||data?.autoSync!==enabled)throw new Error(data?.error?.message||'Could not confirm permission.');
      setAgree(false);await load();
    }catch(e){setError(e instanceof Error?e.message:'Could not change permission.');}finally{setBusy(false);}
  }
  if(!state?.published)return null;
  return <section className="account-boundary"><h2>Automatic public updates</h2>
    <p>Allow the connected signing device to update this existing public record with future usage measurements, dates and model information. Changes to your identity, work, projects, source set or publication fields require a new review.</p>
    {state.profileUrl?<p><a href={state.profileUrl} target="_blank" rel="noopener noreferrer">Review current public record</a></p>:null}
    {state.autoSync?<><p role="status">Public updates authorized.</p><button type="button" className="btn btn-ghost" disabled={busy} onClick={()=>void change(false)}>Revoke automatic public updates</button></>:<>
      <label><input type="checkbox" checked={agree} onChange={e=>setAgree(e.target.checked)}/> I authorize subsequent public activity updates within this record’s approved scope.</label>
      <button type="button" className="btn btn-primary" disabled={busy||!agree} onClick={()=>void change(true)}>Authorize public updates</button>
    </>}
    {error?<p className="join-error" role="alert">{error}</p>:null}
    <p>Revoking updates does not remove the existing public record. Withdraw the profile separately.</p>
  </section>;
}

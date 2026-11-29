import { useEffect, useState } from 'react';

type Details = { keyId: string; handle: string; expiresAt: number };
export function DevicePairing({ pairingId }: { pairingId: string }) {
  const [details,setDetails]=useState<Details|null>(null);
  const [error,setError]=useState('');
  const [approved,setApproved]=useState(false);
  const [busy,setBusy]=useState(false);
  async function send(action:string, approve=false, signal?:AbortSignal){
    const r=await fetch('/api/device-pair/'+action,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({pairingId,approve}),signal});
    const data=await r.json().catch(()=>null);
    if(!r.ok)throw new Error('Device pairing is unavailable or expired. Start again on your device.');
    return data;
  }
  useEffect(()=>{
    const controller=new AbortController();
    setDetails(null);setError('');setApproved(false);
    send('inspect',false,controller.signal).then(data=>{
      if(!controller.signal.aborted)setDetails(data);
    },err=>{if(!controller.signal.aborted)setError(err.message);});
    return()=>controller.abort();
  },[pairingId]);
  async function confirm(){
    setBusy(true);setError('');
    try{const data=await send('approve',true);if(data?.status!=='approved')throw new Error('Approval was not confirmed.');setApproved(true);}
    catch(err){setError(err instanceof Error?err.message:'Approval failed.');}
    finally{setBusy(false);}
  }
  return <section className="jcard jcard-pad" aria-label="Connect a device">
    <h2>Connect your Ledger device</h2>
    {error?<p className="join-error" role="alert">{error}</p>:null}
    {approved?<p role="status">Device approved. Return to your collector to finish. Nothing has been uploaded or published.</p>:details?<>
      <p>Account: <strong>@{details.handle}</strong></p>
      <p>Device key: <code>{details.keyId}</code></p>
      <p>Compare this key with the one on your own device. Approve only if you initiated the pairing yourself.</p>
      <p>Connecting this device does not grant permission to upload activity or appear in the public directory.</p>
      <button className="btn btn-primary" type="button" disabled={busy||Date.now()>=details.expiresAt} onClick={()=>void confirm()}>{busy?'Approving…':'Approve this device'}</button>
      <a className="btn btn-ghost" href="/account">Cancel</a>
    </>:!error?<p role="status">Checking device request…</p>:null}
  </section>;
}

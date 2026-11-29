import { useEffect, useState } from 'react';
type Device={keyId:string;connectedAt:number;expiresAt:number;active:boolean};
export function DeviceManager(){
  const [devices,setDevices]=useState<Device[]|null>(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState('');
  async function load(){
    const response=await fetch('/api/device-pair/devices',{credentials:'same-origin',cache:'no-store'});
    if(!response.ok)throw new Error('Device management is currently unavailable.');
    const data=await response.json();
    if(!Array.isArray(data.devices))throw new Error('Could not verify device list.');
    setDevices(data.devices);
  }
  useEffect(()=>{load().catch(e=>setError(e.message));},[]);
  async function revoke(keyId:string){
    if(!window.confirm('Disconnect this device? Its existing public snapshot stays visible until you withdraw it.'))return;
    setBusy(keyId);setError('');
    try{
      const response=await fetch('/api/device-pair/revoke',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({keyId,confirm:true})});
      const data=await response.json().catch(()=>null);
      if(!response.ok||data?.status!=='revoked')throw new Error('Could not confirm disconnection.');
      await load();
    }catch(e){setError(e instanceof Error?e.message:'Disconnection failed.');}finally{setBusy('');}
  }
  return <section className="account-boundary">
    <h2>Connected devices</h2>
    <p>Only approved signing devices may submit activity. Disconnecting a device revokes its access, not the existing public record.</p>
    {error?<p className="join-error" role="alert">{error}</p>:null}
    {devices===null&&!error?<p role="status">Loading devices…</p>:devices?.length===0?<p>No devices connected.</p>:null}
    {devices?.map(d=><div key={d.keyId} className="account-status-line">
      <div><strong>Device <code>{d.keyId}</code></strong><p>{d.active?'Connected':'Expired'} · Approved {new Date(d.connectedAt).toLocaleDateString()} · Expires {new Date(d.expiresAt).toLocaleDateString()}</p></div>
      <button className="btn btn-ghost" type="button" disabled={!!busy} onClick={()=>void revoke(d.keyId)}>{busy===d.keyId?'Disconnecting…':'Disconnect'}</button>
    </div>)}
  </section>;
}

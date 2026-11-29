/** Summarize only fields present in a verified, currently permitted local record. */
export function activityHistory(snapshot:any){
  const stamp=Date.parse(snapshot?.generatedAt||'');
  if(!Number.isFinite(stamp)||!Array.isArray(snapshot?.daily))return null;
  const end=new Date(stamp).toISOString().slice(0,10);
  const endMs=Date.parse(end+'T00:00:00Z');
  const start=new Date(endMs-89*86400000).toISOString().slice(0,10);
  const rows:Array<{date:string;provider:string;tokens:number}>=[];
  const names:Record<string,string>=Object.create(null);
  for(const [key,value] of Object.entries(snapshot.providers||{})){
    const label=(value as any)?.displayName;
    names[key]=typeof label==='string'&&label.trim()?label.slice(0,80):key;
  }
  for(const row of snapshot.daily){
    if(!row||typeof row.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(row.date)||row.date<start||row.date>end||
       typeof row.provider!=='string'||!Object.hasOwn(names,row.provider)||!Number.isSafeInteger(row.totalTokens)||row.totalTokens<0)continue;
    const ms=Date.parse(row.date+'T00:00:00Z');
    if(!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==row.date)continue;
    rows.push({date:row.date,provider:row.provider,tokens:row.totalTokens});
  }
  return {end,rows,names};
}

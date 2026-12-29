// APEX private, read-only Intervals.icu bridge. No raw provider payloads or keys are returned.
const url = Deno.env.get('SUPABASE_URL')!;
const admin = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const anon = Deno.env.get('SUPABASE_ANON_KEY') || JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}').default;
const origin = 'https://matthewgperez1-rgb.github.io';
const cors = {'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin','Cache-Control':'no-store'};
const output = (body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json'}});
const encoder=new TextEncoder(), decoder=new TextDecoder();
const b64=(a:Uint8Array)=>btoa(String.fromCharCode(...a));
const un64=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function cipher(){return crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',encoder.encode('apex-intervals-v1:'+admin)),{name:'AES-GCM'},false,['encrypt','decrypt']);}
async function seal(key:string,user:string){const iv=crypto.getRandomValues(new Uint8Array(12)), blob=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(user)},await cipher(),encoder.encode(key));return 'v1.'+b64(iv)+'.'+b64(new Uint8Array(blob));}
async function unseal(value:string,user:string){const [v,iv,blob]=value.split('.');if(v!=='v1')throw Error('Reconnect Intervals.icu');return decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(iv),additionalData:encoder.encode(user)},await cipher(),un64(blob)));}
const safeText=(x:unknown)=>typeof x==='string'?x.slice(0,160):'';
const num=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)?x:null;
const day=(x:unknown)=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}/.test(x)?x.slice(0,10):'';
function shift(d:string,n:number){return new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);}
const nowDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
async function provider(key:string,path:string,query=''){
 const response=await fetch('https://intervals.icu/api/v1/athlete/0'+path+query,{headers:{Authorization:'Basic '+btoa('API_KEY:'+key),Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Error('Intervals.icu returned HTTP '+response.status);
 return response.json();
}
async function section(key:string,path:string,query:string,map:(row:any)=>any){
 try{const raw=await provider(key,path,query);if(!Array.isArray(raw))throw Error('Unexpected response');return {status:'ok',rows:raw.slice(0,400).map(map).filter(Boolean)};}
 catch{return {status:'unavailable',rows:[]};}
}
async function snapshot(key:string,localDay:string){
 const d=day(localDay)||nowDay(), range='?oldest='+shift(d,-29)+'&newest='+d, upcoming='?oldest='+d+'&newest='+shift(d,14)+'&category=WORKOUT';
 const [activities,calendar,wellness]=await Promise.all([
 section(key,'/activities',range,a=>{
  // Strava-derived activity details are not imported. Respect upstream access restrictions.
  if(!/^i\d+$/.test(String(a?.id))||String(a.source||'').toUpperCase().includes('STRAVA')||!day(a.start_date_local))return null;
  const name=safeText(a.name), type=safeText(a.type);
  if(!name&&!type)return null;
  return {id:String(a.id),date:day(a.start_date_local),name,type,source:safeText(a.source),elapsedSeconds:num(a.elapsed_time),movingSeconds:num(a.moving_time),averageHR:num(a.average_heartrate),load:num(a.icu_training_load),distanceM:num(a.icu_distance??a.distance)};
 }),
 section(key,'/events',upcoming,e=>e?.category==='WORKOUT'&&day(e.start_date_local)?{id:String(e.id),date:day(e.start_date_local),name:safeText(e.name),type:safeText(e.type)}:null),
 section(key,'/wellness',range,w=>day(w?.id)?{date:day(w.id),restingHR:num(w.restingHR),hrv:num(w.hrv),hrvSDNN:num(w.hrvSDNN),sleepSeconds:num(w.sleepSecs),weightKg:num(w.weight)}:null)
 ]);
 if([activities,calendar,wellness].every(x=>x.status!=='ok'))throw Error('Intervals.icu did not make these data available. Check permissions or try again.');
 return {activities,calendar,wellness,from:shift(d,-29),through:d,calendarThrough:shift(d,14)};
}
async function db(user:string,method='GET',body?:unknown,expected?:string){
 const endpoint=url+'/rest/v1/apex_intervals_connection'+(method==='POST'?'?on_conflict=user_id':'?user_id=eq.'+encodeURIComponent(user)+(method==='PATCH'?'&synced_at=eq.'+encodeURIComponent(expected||'')+'&select=synced_at':'&select=encrypted_key,snapshot,synced_at'));
 const r=await fetch(endpoint,{method,headers:{apikey:admin,Authorization:'Bearer '+admin,'Content-Type':'application/json',Prefer:method==='POST'?'resolution=merge-duplicates,return=minimal':method==='PATCH'?'return=representation':'return=minimal'},...(body?{body:JSON.stringify(body)}:{})});
 if(!r.ok)throw Error('APEX integration storage unavailable.');
 return method==='GET'||method==='PATCH'?(await r.json())[0]:null;
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return output({error:'Method not allowed'},405);
 if(req.headers.get('origin')&&req.headers.get('origin')!==origin)return output({error:'Origin not allowed'},403);
 if(!url||!admin||!anon)return output({error:'Integration configuration unavailable.'},503);
 const auth=req.headers.get('authorization')||'';
 if(!auth.startsWith('Bearer '))return output({error:'Sign in to APEX first.'},401);
 let user:string;
 try{const r=await fetch(url+'/auth/v1/user',{headers:{apikey:anon,Authorization:auth}});if(!r.ok)return output({error:'Sign in to APEX first.'},401);user=(await r.json()).id;if(!/^[0-9a-f-]{36}$/i.test(user))return output({error:'Sign in to APEX first.'},401);}
 catch{return output({error:'Could not verify APEX session.'},503);}
 try{
  if(Number(req.headers.get('content-length')||0)>4096)return output({error:'Request too large'},413);
  const raw=await req.text();if(raw.length>4096)return output({error:'Request too large'},413);
  const body=JSON.parse(raw), action=body?.action;
  if(!['status','connect','sync','disconnect'].includes(action))return output({error:'Invalid action'},400);
  const existing=await db(user);
  if(action==='disconnect'){if(existing)await db(user,'DELETE');return output({connected:false});}
  if(action==='status'||(action==='sync'&&!existing))return output(existing?{connected:true,snapshot:existing.snapshot,syncedAt:existing.synced_at}:{connected:false});
  if(action==='sync'&&Date.now()-Date.parse(existing.synced_at)<60000)return output({connected:true,snapshot:existing.snapshot,syncedAt:existing.synced_at});
  let key:string;
  if(action==='connect'){
   key=String(body.key||'').trim();
   if(!/^[!-~]{10,256}$/.test(key))return output({error:'Enter a valid Intervals.icu API key.'},400);
   try{await provider(key,'');}catch{return output({error:'Intervals.icu could not authorize this key. Check Developer Settings and try again.'},400);}
  }else{try{key=await unseal(existing.encrypted_key,user);}catch{return output({error:'Reconnect Intervals.icu to restore access.'},409);}}
  // Never transmit an API key or credential to another host, or log it.
  const snap=await snapshot(key,body.date), syncedAt=new Date().toISOString();
  const encrypted_key=action==='connect'?await seal(key,user):existing.encrypted_key;
  if(action==='connect')await db(user,'POST',{user_id:user,encrypted_key,snapshot:snap,synced_at:syncedAt});
  else if(!await db(user,'PATCH',{snapshot:snap,synced_at:syncedAt},existing.synced_at))return output({error:'Connection changed on another device. Refresh again.'},409);
  return output({connected:true,snapshot:snap,syncedAt});
 }catch{return output({error:'Could not refresh Intervals.icu. Existing APEX records are unchanged.'},502);}
});

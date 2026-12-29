import {fresh,normalize,canonical,recordKey,KEY} from './store.mjs';
import {parseRows,key as readingsKey} from './review.mjs';

export const FORMAT='apex-cloud-v1';
const OWNER='apex-cloud-owner-v1', BASE='apex-cloud-base-v1', RECOVERY='apex-cloud-recovery-v1';
const LISTS=['lifts','runs','cardio','mobility','measurements','customExercises','conflicts'];
const equal=(a,b)=>a===undefined||b===undefined?a===b:canonical(a)===canonical(b);
const clone=x=>x===undefined?undefined:structuredClone(x);
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const pick=(x,k)=>Object.hasOwn(x,k)?x[k]:undefined;
const keys=(...maps)=>[...new Set(maps.flatMap(x=>Object.keys(x)))];
const index=(kind,arr)=>Object.fromEntries(arr.map(r=>[kind==='conflicts'?r.key+':'+canonical(r.incoming):recordKey(kind,r),r]));
export function pack(training,readingMap={}){
 const t=normalize(JSON.parse(JSON.stringify(training)));t.updated=null;
 if(!obj(readingMap))throw Error('Invalid daily readings.');
 const rows=Object.values(readingMap);
 const readings=rows.length?parseRows({format:readingsKey,rows}):{};
 return {format:FORMAT,training:t,readings};
}
export function unpack(payload){
 if(!obj(payload)||payload.format!==FORMAT)throw Error('Unsupported cloud backup format.');
 return pack(payload.training,payload.readings);
}
export function mergeCloud(base,local,remote,preference=null){
 const b=unpack(base),l=unpack(local),r=unpack(remote),conflicts=[];
 function decide(b,l,r,path){
  if(equal(l,r))return clone(l);
  if(equal(b,l))return clone(r);
  if(equal(b,r))return clone(l);
  conflicts.push({path,local:clone(l),remote:clone(r)});
  return clone(preference==='cloud'?r:l);
 }
 function map(b,l,r,path,fn=decide){
  return Object.fromEntries(keys(b,l,r).flatMap(k=>{
   const v=fn(pick(b,k),pick(l,k),pick(r,k),path+'/'+k);
   return v===undefined?[]:[[k,v]];
  }));
 }
 const t={};
 for(const k of keys(b.training,l.training,r.training)){
  if(LISTS.includes(k))t[k]=Object.values(map(index(k,b.training[k]),index(k,l.training[k]),index(k,r.training[k]),k));
  else if(k==='audit')t[k]=[...new Map([...b.training.audit,...l.training.audit,...r.training.audit].map(v=>[canonical(v),v])).values()];
  else if(k==='moves'||k==='moveState')t[k]=Object.fromEntries(['lift','run'].map(kind=>[kind,map(b.training[k][kind],l.training[k][kind],r.training[k][kind],k+'/'+kind)]));
  else if(['notes','overrides','resolutions'].includes(k))t[k]=map(b.training[k],l.training[k],r.training[k],k);
  else t[k]=decide(b.training[k],l.training[k],r.training[k],k);
 }
 return {payload:pack(t,map(b.readings,l.readings,r.readings,'readings')),conflicts};
}
const blank=()=>pack(fresh());
export class CloudSync{
 constructor(store,client,{onChange=()=>{},onApplied=()=>{},canApply=()=>true,online=()=>navigator.onLine}={}){
  this.store=store;this.client=client;this.onChange=onChange;this.onApplied=onApplied;this.canApply=canApply;this.online=online;
  this.status=client?'Not connected':'Cloud sync unavailable · local records safe';this.session=null;this.busy=false;this.conflicts=[];this.job=null;this.applying=false;this.lastAt=null;this.ready=!!client;
  store.onSave(()=>{if(!this.applying){if(this.connected&&!this.busy)this.message('Local changes pending');this.queue();}});
 }
 get email(){return this.session?.user?.email||'';}
 get connected(){return !!this.session;}
 changed(){this.onChange();}
 message(status){this.status=status;this.changed();}
 queue(ms=16000){
  if(!this.session)return;
  clearTimeout(this.job);this.job=setTimeout(()=>this.sync(),ms);
 }
 async init(){
  if(!this.client)return;
  this.client.auth.onAuthStateChange((event,session)=>{
   // Supabase auth listeners must not await further auth operations.
   const old=this.session?.user?.id;this.session=session;
   if(!session){clearTimeout(this.job);this.conflicts=[];this.message('Not connected · records remain local');}
   else if(old!==session.user.id||event==='INITIAL_SESSION'||event==='SIGNED_IN'){this.message('Connected · checking cloud');this.queue(100);}
  });
  try{
   const {data,error}=await this.client.auth.getSession();if(error)throw error;
   this.session=data.session;if(this.session)this.queue(100);
   this.changed();
  }catch{this.message('Sign in again when online · records remain local');}
 }
 async authenticate(email,password,signup=false){
  if(!this.client)throw Error('Cloud unavailable. Your records remain local.');
  if(this.busy)throw Error('Wait for the current cloud operation.');
  if(!this.online())throw Error('Connect to the internet first.');
  if(!email||!password||password.length<8)throw Error('Enter your email and a password of at least 8 characters.');
  this.busy=true;this.message(signup?'Creating account…':'Signing in…');
  try{
   const result=signup?await this.client.auth.signUp({email,password,options:{emailRedirectTo:new URL('./',location.href).href}}):await this.client.auth.signInWithPassword({email,password});
   if(result.error)throw result.error;
   this.session=result.data.session;
   if(!this.session){this.message('Check your email to confirm the account, then return to APEX and sign in.');return;}
   this.message('Signed in · checking cloud');
  }catch(e){this.message(e.message||'Sign-in failed');throw e;}
  finally{this.busy=false;this.changed();}
  await this.sync();
 }
 async signOut(){
  if(this.busy)throw Error('Wait for the current cloud operation.');
  if(!this.client)return;
  clearTimeout(this.job);
  const {error}=await this.client.auth.signOut({scope:'local'});if(error)throw error;
  this.session=null;this.conflicts=[];this.message('Signed out · records remain on this device');
 }
 capture(){
  const raw=this.store.storage.getItem(readingsKey);
  const readings=raw?parseRows(JSON.parse(raw)):{};
  return pack(this.store.data,readings);
 }
 getBase(user){
  const s=this.store.storage.getItem(BASE);
  if(!s)return {user,revision:0,payload:blank()};
  const b=JSON.parse(s);
  if(b.user!==user||!Number.isInteger(b.revision)||b.revision<1)throw Error('This device has a different cloud account or an invalid sync baseline. Export records before switching accounts.');
  return {...b,payload:unpack(b.payload)};
 }
 apply(payload){
  const current=this.capture();
  if(equal(current,payload))return;
  if(!this.canApply()||this.store.storage.getItem(KEY)!==this.store.lastRaw)throw Error('Cloud changes waiting · close the active form, then sync.');
  // Keep a full offline recovery copy before altering either storage key.
  this.store.storage.setItem(RECOVERY,JSON.stringify({at:new Date().toISOString(),payload:current}));
  this.applying=true;
  try{
   this.store.data=normalize(payload.training);
   if(!this.store.save())throw Error(this.store.error);
   const rows=Object.values(payload.readings);
   if(rows.length)this.store.storage.setItem(readingsKey,JSON.stringify({format:readingsKey,rows}));
   else this.store.storage.removeItem(readingsKey);
   this.onApplied();
  }catch(e){this.store.data=normalize(current.training);this.store.save();const rows=Object.values(current.readings);if(rows.length)this.store.storage.setItem(readingsKey,JSON.stringify({format:readingsKey,rows}));else this.store.storage.removeItem(readingsKey);throw e;}
  finally{this.applying=false;}
 }
 recovery(){const raw=this.store.storage.getItem(RECOVERY);return raw?JSON.parse(raw):null;}
 async sync(preference=null,expectedSignature=null){
  if(!this.session||this.busy)return;
  if(!this.online()){this.message('Offline · changes stay on this device');return;}
  this.busy=true;this.message('Synchronizing…');clearTimeout(this.job);
  try{
   if(this.store.blocked||this.store.error)throw Error('Local records need attention · cloud unchanged');
   const user=this.session.user.id,storage=this.store.storage;
   const owner=storage.getItem(OWNER);
   if(owner&&owner!==user)throw Error('This device is linked to another APEX account. Sign back in to that account; records have not been uploaded.');
   const base=this.getBase(user);
   const {data:row,error}=await this.client.from('apex_state').select('revision,payload,updated_at').eq('user_id',user).maybeSingle();
   if(error)throw error;
   if(this.session?.user?.id!==user)throw Error('Account changed · sync stopped');
   if(!row&&base.revision>0)throw Error('Cloud backup unexpectedly missing · local records retained');
   if(row&&Number(row.revision)<base.revision)throw Error('Cloud revision is older than this device · local records retained');
   const remote=row?unpack(row.payload):blank(),local=this.capture();
   const result=mergeCloud(base.payload,local,remote,preference);
   const conflictSignature=canonical(result.conflicts);
   if(result.conflicts.length&&(!preference||expectedSignature!==conflictSignature)){
    this.conflicts=result.conflicts;this.signature=conflictSignature;
    this.message('Conflicting edits need review · no records overwritten');return;
   }
   // Bind local records to the authenticated account before transferring any data.
   storage.setItem(OWNER,user);
   this.apply(result.payload);
   let revision=row?Number(row.revision):0;
   if(!row||!equal(result.payload,remote)){
    const values={user_id:user,revision:revision+1,payload:result.payload};
    const write=row?this.client.from('apex_state').update(values).eq('user_id',user).eq('revision',revision).select('revision,updated_at').maybeSingle():this.client.from('apex_state').insert(values).select('revision,updated_at').single();
    const {data:saved,error:writeError}=await write;
    if(writeError)throw Error(writeError.code==='23505'?'Another device saved first · retry sync':writeError.message);
    if(!saved)throw Error('Another device saved first · retry sync');
    revision=Number(saved.revision);this.lastAt=saved.updated_at;
   }else this.lastAt=row.updated_at;
   storage.setItem(BASE,JSON.stringify({user,revision,payload:result.payload}));
   this.conflicts=[];this.signature=null;
   if(!equal(this.capture(),result.payload)){this.message('Saved to cloud · newer local edits pending');this.queue(1000);}
   else this.message('Cloud up to date');
  }catch(e){this.message(e.message||'Could not sync · local records safe');}
  finally{this.busy=false;this.changed();}
 }
}

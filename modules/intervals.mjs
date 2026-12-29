// Remote summaries are account-scoped, held in memory, and never imported as APEX logs.
export class IntervalsSync {
 constructor(client,owner,onChange=()=>{}){this.client=client;this.owner=owner;this.onChange=onChange;this.user=null;this.connected=null;this.snapshot=null;this.syncedAt=null;this.status='Not connected';this.busy=false;}
 reset(){this.user=this.owner()||null;this.connected=null;this.snapshot=null;this.syncedAt=null;this.status='Not connected';}
 async request(action,date,key){
  const owner=this.owner();
  if(!owner||!this.client){this.reset();return;}
  if(owner!==this.user)this.reset();
  if(this.busy)return;
  this.busy=true;this.status=action==='connect'?'Connecting…':action==='sync'?'Refreshing…':'Checking connection…';this.onChange();
  try{
   const body={action,date,...(action==='connect'?{key}:{})};
   const {data,error}=await this.client.functions.invoke('apex-intervals',{body});
   if(this.owner()!==owner||this.user!==owner)return;
   if(error){let detail;try{detail=(await error.context?.json())?.error;}catch{}throw Error(detail||'Intervals.icu unavailable · try again online');}
   if(!data||typeof data.connected!=='boolean')throw Error('Invalid integration response');
   this.connected=data.connected;this.snapshot=data.snapshot||null;this.syncedAt=data.syncedAt||null;
   this.status=this.connected?'Connected · read-only':'Not connected';
  }catch(e){if(this.owner()===owner&&this.user===owner)this.status=e.message||'Intervals.icu unavailable';}
  finally{this.busy=false;this.onChange();}
 }
 async refresh(date,force=false){
  if(!this.owner()){this.reset();return;}
  if(this.user!==this.owner()||this.connected===null||(force&&!this.connected))await this.request('status',date);
  if(this.connected&&(force||!this.syncedAt||Date.now()-Date.parse(this.syncedAt)>15*60000))await this.request('sync',date);
 }
}
export const minutes=seconds=>Number.isFinite(seconds)?Math.round(seconds/60)+' min':'—';

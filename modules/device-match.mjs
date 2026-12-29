import {esc,btn} from './ui.mjs';

// Explicit Garmin-origin summaries only. No inference from activity names or unverified sources.
const norm=v=>String(v||'').toLowerCase().replace(/[^a-z0-9]/g,'');
const garmin=r=>['garmin','garminconnect'].includes(norm(r?.source));
const positive=v=>typeof v==='number'&&Number.isFinite(v)&&v>0;
const numberIn=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
export function activityKind(type){
 const t=norm(type);
 if(['run','trailrun','virtualrun','treadmill','treadmillrunning','running','trailrunning'].includes(t))return 'run';
 if(['weighttraining','strengthtraining','strength','crossfit','hiit','highintensityintervaltraining','functionalstrengthtraining'].includes(t))return 'lift';
 return ({ride:'Cycling',cycling:'Cycling',virtualride:'Cycling',mountainbikeride:'Cycling',gravelride:'Cycling',ebikeride:'Cycling',walk:'Walking',walking:'Walking',hike:'Hiking',hiking:'Hiking',rowing:'Rowing',row:'Rowing',virtualrow:'Rowing',swim:'Swimming',swimming:'Swimming',elliptical:'Elliptical'})[t]||null;
}
export function deviceLink(row){
 if(!garmin(row)||!/^i\d+$/.test(String(row?.id||''))||!/^\d{4}-\d{2}-\d{2}$/.test(row.date)||!activityKind(row.type))return null;
 return {id:String(row.id),date:row.date,type:String(row.type),source:'Garmin',elapsedSeconds:numberIn(row.elapsedSeconds,1,600059)?Math.round(row.elapsedSeconds):null,movingSeconds:numberIn(row.movingSeconds,1,600059)?Math.round(row.movingSeconds):null,averageHR:numberIn(row.averageHR,30,250)?Math.round(row.averageHR):null,distanceM:numberIn(row.distanceM,1,1609344)?row.distanceM:null};
}
export function usedActivity(data,id,recordId=null){
 return ['lifts','runs','cardio'].some(k=>(data?.[k]||[]).some(r=>r.id!==recordId&&r.deviceActivity?.id===id));
}
export function linkFits(link,date,kind){
 const k=activityKind(link?.type);
 return !!deviceLink(link)&&link.date===date&&(kind==='cardio'?k!=='run'&&k!=='lift':k===kind);
}
export function candidates(data,snapshot,date,kind,recordId=null){
 if(snapshot?.activities?.status!=='ok')return [];
 const seen=new Set();
 return (snapshot.activities.rows||[]).filter(r=>{
  const link=deviceLink(r);if(!link||!linkFits(link,date,kind)||usedActivity(data,link.id,recordId)||seen.has(link.id))return false;
  seen.add(link.id);return true;
 });
}
export function measureLink(link,kind,unit='mi'){
 const seconds=link?.elapsedSeconds;const distance=positive(link?.distanceM)?link.distanceM/(unit==='m'?1:unit==='km'?1000:1609.344):null;
 return {minutes:positive(seconds)?Math.floor(seconds/60):null,seconds:positive(seconds)?seconds%60:null,distance:distance==null?null:Math.round(distance*100)/100,avgHR:link?.averageHR??null,type:kind==='cardio'?activityKind(link?.type):null};
}
export function prefillDevice(values,link,kind,unit='mi'){
 const m=measureLink(link,kind,unit),out={...values};
 const blank=v=>v==null||v==='';
 if(blank(out.minutes)&&(blank(out.seconds)||Number(out.seconds)===0)&&m.minutes!=null){out.minutes=String(m.minutes);out.seconds=String(m.seconds);}
 if(blank(out.distance)&&m.distance!=null&&m.distance>0)out.distance=String(m.distance);
 if(blank(out.avgHR)&&m.avgHR!=null)out.avgHR=String(m.avgHR);
 if(kind==='cardio'&&m.type)out.type=m.type;
 return out;
}
export function deviceSummary(link){
 if(!link)return '';
 const m=measureLink(link,'run');return [m.minutes!=null?m.minutes+'m '+m.seconds+'s elapsed':null,m.avgHR!=null?m.avgHR+' bpm avg':null,m.distance!=null&&m.distance>0?m.distance+' mi':null].filter(Boolean).join(' · ')||'No measurements available';
}
export function picker({data,snapshot,date,kind,recordId=null,linked=null,connected=false}){
 if(linked)return '<div class="device-match linked"><div><strong>Garmin activity linked</strong><p>'+esc(deviceSummary(linked))+'</p></div>'+btn('Remove link','device-unlink','button text compact','type="button" data-kind="'+kind+'"')+'</div>';
 if(!connected)return '';
 const rows=candidates(data,snapshot,date,kind,recordId);if(!rows.length)return '';
 return '<details class="device-match compact-disclosure" '+(rows.length===1?'open':'')+'><summary>'+ (rows.length===1?'Matching Garmin activity':'Choose Garmin activity')+' <small>'+rows.length+' available</small></summary><div class="device-match-list">'+rows.map(r=>'<div class="device-match-row"><div><strong>'+esc(r.name||r.type)+'</strong><p>'+esc(deviceSummary(deviceLink(r)))+'</p></div>'+btn(kind==='lift'?'Link':'Use','device-link','button secondary compact','type="button" data-kind="'+kind+'" data-id="'+esc(r.id)+'"')+'</div>').join('')+'<p class="note">'+(kind==='lift'?'Links measured duration and heart rate. Sets stay manual.':'Fills empty measurement fields only. Review before saving.')+'</p></div></details>';
}

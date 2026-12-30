import {hasLimiter} from './feedback.mjs';
// Read-only, deterministic coaching. No live model call and no changes to training records.
import {elapsed,pace,plus,pretty,weekStart} from './dates.mjs';
import {workoutStats} from './run-logging.mjs';
import {scheduleAt} from './schedule.mjs';
import {wellnessDay,sleepText} from './workspace.mjs';
import {esc} from './ui.mjs';

const positive=v=>typeof v==='number'&&Number.isFinite(v)&&v>0;
const number=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))?Number(v):null;
const bounded=(v,min,max)=>{const n=number(v);return n!==null&&n>=min&&n<=max?n:null;};
const mean=a=>a.length?a.reduce((n,v)=>n+v,0)/a.length:null;
const median=a=>{const s=[...a].sort((a,b)=>a-b),m=Math.floor(s.length/2);return s.length?(s.length%2?s[m]:(s[m-1]+s[m])/2):null;};
const nfmt=(v,d=1)=>Number(v).toLocaleString('en-US',{maximumFractionDigits:d});
export const clock=v=>{if(!positive(v))return '—';const n=Math.round(v);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};
const signed=(v,unit)=>v===0?'no change':(v>0?'+':'−')+nfmt(Math.abs(v),0)+unit;
const signedTime=v=>v===0?'same pace':clock(Math.abs(v))+'/mi '+(v<0?'faster':'slower');
const totals=r=>r?.totalsComplete!==false&&positive(Number(r?.distance))&&positive(elapsed(r))?{miles:Number(r.distance),seconds:elapsed(r),pace:elapsed(r)/Number(r.distance)}:null;
const effort=r=>bounded(r?.effort,1,10);
const hr=r=>bounded(r?.avgHR,30,250);
const work=s=>!['WARMUP','COOLDOWN','RECOVERY','REST'].includes(s.intensity);
const complete=s=>positive(s.actualSeconds)&&(s.durationType==='DISTANCE'?positive(s.actualDistanceMeters)&&s.actualDistanceMeters>=s.durationValue:s.durationType==='TIME'?s.actualSeconds>=s.durationValue:true);

export function comparableSplits(record){
 const groups=new Map();
 for(const s of record?.workout?.steps||[]){
  if(!work(s)||!complete(s)||!positive(s.durationValue))continue;
  let value,unit,label;
  if(s.durationType==='DISTANCE'&&Math.abs(s.actualDistanceMeters-s.durationValue)<=0.01){
   value=s.actualSeconds;unit='time';label=nfmt(s.durationValue,0)+' m';
  }else if(s.durationType==='TIME'&&positive(s.actualDistanceMeters)&&Math.abs(s.actualSeconds-s.durationValue)<=Math.max(2,s.durationValue*0.02)){
   value=s.actualSeconds*1609.344/s.actualDistanceMeters;unit='pace';label=clock(s.durationValue)+' work bouts';
  }else continue;
  const key=s.durationType+':'+s.durationValue;
  if(!groups.has(key))groups.set(key,{label,unit,samples:[]});
  groups.get(key).samples.push({label:String(s.label||'Work'),value});
 }
 const group=[...groups.values()].filter(g=>g.samples.length>=2).sort((a,b)=>b.samples.length-a.samples.length)[0];
 if(!group)return null;
 const values=group.samples.map(s=>s.value),avg=mean(values),lo=Math.min(...values),hi=Math.max(...values);
 return {...group,avg,lo,hi,spread:100*(hi-lo)/avg};
}
function priorComparable(r,data){
 if(!['Easy','Long'].includes(r.runType)||workoutStats(r.workout)?.planned>1)return null;
 const t=totals(r);if(!t)return null;
 const prior=(data?.runs||[]).filter(p=>p.id!==r.id&&p.date<r.date&&p.runType===r.runType&&!(workoutStats(p.workout)?.planned>1)).map(p=>({record:p,totals:totals(p)})).filter(p=>p.totals&&Math.abs(p.totals.miles-t.miles)/t.miles<=0.2).sort((a,b)=>b.record.date.localeCompare(a.record.date))[0];
 if(!prior)return null;
 return {date:prior.record.date,pace:prior.totals.pace,difference:Math.round(t.pace-prior.totals.pace),hrDifference:hr(r)!=null&&hr(prior.record)!=null?Math.round(hr(r)-hr(prior.record)):null,miles:prior.totals.miles};
}
export function recoveryContext(snapshot,date){
 const row=wellnessDay(snapshot,date);if(!row)return null;
 const prior=(snapshot?.wellness?.rows||[]).filter(r=>r.date>=plus(date,-7)&&r.date<date);
 const metrics=[['sleepSeconds','Sleep',sleepText],['restingHR','Resting HR',v=>nfmt(v,0)+' bpm'],[positive(row.hrv)?'hrv':'hrvSDNN',positive(row.hrv)?'HRV (rMSSD)':'HRV (SDNN)',v=>nfmt(v,0)+' ms']];
 const values=metrics.filter(([k])=>positive(row[k])).map(([k,label,format])=>{
  const seen=new Set(),readings=prior.filter(r=>positive(r[k])&&!seen.has(r.date)&&(seen.add(r.date),true)).map(r=>r[k]);
  return {key:k,label,value:row[k],text:format(row[k]),baseline:readings.length>=3?median(readings):null,baselineText:readings.length>=3?format(median(readings)):null,samples:readings.length};
 });
 return values.length?values:null;
}
export function analyzeRun(r,data={},snapshot=null){
 const t=totals(r),e=effort(r),heart=hr(r),stats=workoutStats(r.workout),splits=comparableSplits(r),prior=priorComparable(r,data),recovery=recoveryContext(snapshot,r.date);
 const lines=[];
 const planned=r.planId&&data.moves?.run&&Array.isArray(data.runs)?scheduleAt(data,'run',r.date).find(p=>p.id===r.planId):null;
 if(positive(planned?.info?.[1]))lines.push('Matched scheduled duration: '+nfmt(planned.info[1],0)+' min'+(t?' · recorded elapsed '+clock(t.seconds):'')+'. Session elapsed includes warm-up, recovery and cooldown when recorded.');
 if(stats?.planned){
  lines.push(stats.complete+' of '+stats.planned+' planned work parts fully recorded'+(stats.recorded>stats.complete?' · '+(stats.recorded-stats.complete)+' partial':'')+'.'+(stats.planned>stats.recorded?' Parts without recorded times are unknown, not assumed missed.':''));
 }else lines.push(t?'Session totals recorded. Detailed work splits are not available.':'No session totals or timed work splits recorded.');
 if(splits)lines.push(splits.samples.length+' comparable '+splits.label+' efforts · '+nfmt(splits.spread,1)+'% spread between fastest and slowest.'+(splits.spread<=5?' Recorded pacing was closely grouped.':splits.spread>=10?' Recorded pacing varied noticeably.':''));
 if(prior)lines.push('Compared with '+pretty(prior.date,{month:'short',day:'numeric'})+' ('+nfmt(prior.miles,2)+' mi): '+signedTime(prior.difference)+(prior.hrDifference!==null?' · average HR '+signed(prior.hrDifference,' bpm'):'')+'. Conditions may differ.');
 const sleep=recovery?.find(x=>x.key==='sleepSeconds'),rhr=recovery?.find(x=>x.key==='restingHR'),shortSleep=sleep?.baseline!=null&&sleep.value<=sleep.baseline-3600,higherRHR=rhr?.baseline!=null&&rhr.value>=rhr.baseline+5;
 let takeaway;
 if(e>=9)takeaway='You logged a very hard effort. Keep the next easy session genuinely easy; do not chase faster splits while tired.';
 else if(['Easy','Long'].includes(r.runType)&&e>=7)takeaway='This was a demanding effort for an easy or long run. On the next easy session, keep the pace conversational and use walk breaks if needed.';
 else if(shortSleep&&higherRHR)takeaway='Sleep was shorter and resting HR higher than your recent recorded medians. Check how you feel before your next hard workout; keep it flexible.';
 else if(splits?.spread>=10)takeaway='If your next session calls for even pacing, start controlled and aim for repeatable splits rather than a fastest rep.';
 else if(stats?.planned&&stats.planned>stats.recorded)takeaway='Log the actual splits you completed when available. Leave unrecorded work blank rather than guessing.';
 else if(splits)takeaway='Use these comparable splits as a reference next time, not a mandatory pace. Keep the prescribed effort and clean form.';
 else if(prior)takeaway='Use this as a reference for similar runs. Compare effort and conditions as well as pace.';
 else takeaway='Build your baseline with the next similar run. Add effort and recorded splits if available.';
 return {totals:t,effort:e,heart,stats,splits,prior,recovery,lines,takeaway};
}
const metric=(name,value,unit='')=>'<div class="review-metric"><span>'+esc(name)+'</span><strong>'+esc(value)+(unit?'<small> '+esc(unit)+'</small>':'')+'</strong></div>';
function splitChart(s){
 if(!s)return '';
 const value=v=>{if(s.unit==='pace')return clock(v)+'/mi';const n=Math.round(v*10),secs=Math.floor(n%600/10);return Math.floor(n/600)+':'+String(secs).padStart(2,'0')+'.'+n%10;};
 return '<div class="split-review"><div class="row-between"><h3>Comparable splits</h3><span class="quiet">'+esc(s.label)+'</span></div><div class="split-review-summary">'+metric('Average',value(s.avg))+metric('Fastest',value(s.lo))+metric('Spread',nfmt(s.spread,1),'%')+'</div><div class="split-bars">'+s.samples.slice(0,12).map((r,i)=>'<div class="split-bar-row"><span>'+esc(r.label)+'</span><div class="split-bar-track" aria-hidden="true"><i style="width:'+Math.max(2,100*r.value/s.hi).toFixed(1)+'%"></i></div><b>'+esc(value(r.value))+'</b></div>').join('')+'</div><p class="note">Longer bar = slower recorded time/pace. Only comparable, fully recorded work parts; planned distance may be the entered distance, not measured GPS. '+(s.samples.length>12?'First 12 displayed; summary uses all comparable parts.':'')+'</p></div>';
}
export function runReviewPanel(r,data,snapshot){
 const a=analyzeRun(r,data,snapshot),t=a.totals;
 return '<section class="panel run-coaching" aria-label="Run coaching review"><div class="panel-header"><div><h2>Run debrief</h2><p class="quiet">'+esc(pretty(r.date)+' · '+(r.runType||'Run'))+'</p></div></div><div class="review-metric-grid">'+metric('Distance',t?nfmt(t.miles,2):'—','mi')+metric('Elapsed',t?clock(t.seconds):'—')+metric('Session pace',t?pace(t.miles,t.seconds):'—','/mi')+metric('Avg HR',a.heart??'—','bpm')+metric('Effort',a.effort??'—','/10')+(a.stats?.planned?metric('Work parts',a.stats.complete+'/'+a.stats.planned):'')+'</div><div class="review-findings">'+a.lines.map(l=>'<p>'+esc(l)+'</p>').join('')+'</div>'+splitChart(a.splits)+(a.recovery?'<details class="compact-disclosure" data-disclosure="run-recovery-'+esc(r.id)+'"><summary>Recovery context <small>Recorded readings</small></summary><div class="disclosure-content">'+a.recovery.map(m=>'<div class="list-row"><span>'+esc(m.label)+'</span><b>'+esc(m.text)+(m.baselineText?'<small> · recent median '+esc(m.baselineText)+' ('+m.samples+' days)</small>':'')+'</b></div>').join('')+'<p class="note">Same-date device readings; medians use available prior 7 days. Different HRV methods are not combined.</p></div></details>':'')+'<div class="review-takeaway"><h3>Next run</h3><p>'+esc(a.takeaway)+'</p></div><p class="note">Rule-based feedback from available records, not a medical or readiness assessment.</p></section>';
}

export function analyzeWeek(data,date,snapshot=null){
 const start=weekStart(date),previousStart=plus(start,-7),previousEnd=plus(date,-7);
 const range=(rows,a,b)=>(rows||[]).filter(r=>r.date>=a&&r.date<=b);
 function aggregate(a,b){
  const lifts=range(data.lifts,a,b).filter(r=>r.finished),runs=range(data.runs,a,b),cardio=range(data.cardio,a,b),mobility=range(data.mobility,a,b).filter(r=>r.completed),miles=runs.map(totals).filter(Boolean).reduce((n,t)=>n+t.miles,0);
  const pulls=lifts.flatMap(l=>l.exercises||[]).filter(e=>/^(?:neutral-grip )?pull-up$/i.test(e.name)&&e.loadBasis!=='assistance').flatMap(e=>e.sets||[]).filter(s=>s.done&&s.kind!=='warmup'&&Number(s.reps)>0).reduce((n,s)=>n+Number(s.reps),0);
  const rated=[...lifts,...runs,...cardio].map(effort).filter(v=>v!=null);
  return {lifts:lifts.length,runs:runs.length,cardio:cardio.length,mobility:mobility.length,miles,pulls,grip:lifts.filter(l=>hasLimiter(l,'Grip')).length,rated:rated.length,hard:rated.filter(v=>v>=8).length};
 }
 const current=aggregate(start,date),previous=aggregate(previousStart,previousEnd);
 const lines=[current.runs+' run entries · '+nfmt(current.miles,2)+' miles with totals. Previous equivalent days: '+previous.runs+' runs · '+nfmt(previous.miles,2)+' mi.',current.lifts+' finished lifts · '+current.pulls+' unassisted pull-up reps recorded. Previous equivalent days: '+previous.lifts+' lifts · '+previous.pulls+' pull-up reps.'];
 if(current.rated)lines.push(current.hard+' of '+current.rated+' rated sessions at effort 8–10; unrated sessions are excluded.');
 if(current.grip)lines.push('Grip reported as limiter in '+current.grip+' completed lift'+(current.grip===1?'':'s')+'.');
 const recovery=recoveryContext(snapshot,date),sleep=recovery?.find(x=>x.key==='sleepSeconds'),rhr=recovery?.find(x=>x.key==='restingHR');
 let next=current.grip>=2?'Prioritize pull-ups before heavy carries and take full rest between quality sets.':current.hard>=2?'Keep easy sessions easy and check how you feel before the next hard workout.':current.runs+current.lifts===0?'Log completed sessions to build a useful comparison.':'Keep the next scheduled session aligned with its planned effort; focus on consistency.';
 if(sleep?.baseline!=null&&rhr?.baseline!=null&&sleep.value<=sleep.baseline-3600&&rhr.value>=rhr.baseline+5)next+=' Recent recovery readings also suggest checking how you feel before adding intensity.';
 return {start,date,previousStart,previousEnd,current,previous,lines,next};
}
export function weekReviewPanel(data,date,snapshot){
 const a=analyzeWeek(data,date,snapshot);
 return '<section class="panel weekly-coaching" aria-label="Weekly coaching review"><div class="panel-header"><div><h3>Weekly coaching review</h3><p class="quiet">'+esc(pretty(a.start,{month:'short',day:'numeric'})+' – '+pretty(date,{month:'short',day:'numeric'}))+' · week to date</p></div></div><div class="review-findings">'+a.lines.map(s=>'<p>'+esc(s)+'</p>').join('')+'</div><div class="review-takeaway"><h3>Focus next</h3><p>'+esc(a.next)+'</p></div><p class="note">Compared with the same weekdays last week. Logged activity only.</p></section>';
}

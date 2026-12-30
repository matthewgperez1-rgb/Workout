import {limiterValues} from './feedback.mjs';
// Local-only archive; deliberately outside TrainingStore, Git backup and cloud sync.
import {validDate,plus,elapsed,pace,pretty} from './dates.mjs';
import {esc,btn} from './ui.mjs';
import {recoveryContext} from './performance-review.mjs';
export const ATHLETE_KEY='apex-private-athlete-v1';
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const optional=(v,min,max)=>finite(v,min,max)?v:null;
const median=a=>{const s=[...a].sort((x,y)=>x-y),m=Math.floor(s.length/2);return s.length?(s.length%2?s[m]:(s[m-1]+s[m])/2):null;};
const clock=s=>s==null?'—':Math.floor(Math.round(s)/60)+':'+String(Math.round(s)%60).padStart(2,'0');
const mi=m=>m/1609.344;
export function validateArchive(raw){
 if(raw?.schema!=='apex-athlete-v1'||!Array.isArray(raw.runs)||raw.runs.length>10000)throw Error('Choose an APEX private athlete history JSON file.');
 if(!raw.runs.length)throw Error('No historical runs in this file.');
 const seen=new Set();
 const runs=raw.runs.map(r=>{
  if(!r||typeof r.id!=='string'||!/^run-[a-zA-Z0-9-]{1,80}$/.test(r.id)||seen.has(r.id)||!validDate(r.date)||!['outdoor','indoor'].includes(r.surface))throw Error('Invalid or duplicated archive run.');
  seen.add(r.id);
  return {id:r.id,date:r.date,surface:r.surface,distance:optional(r.distance,1,200000),elapsed:optional(r.elapsed,1,86400),moving:optional(r.moving,1,86400),hr:optional(r.hr,30,250),cadence:optional(r.cadence,20,260),kind:['easy','long'].includes(r.kind)?r.kind:null,splits:Array.isArray(r.splits)?r.splits.slice(0,130).filter(s=>s&&finite(s.meters,1,2000)&&finite(s.seconds,1,7200)).map(s=>({meters:s.meters,seconds:s.seconds})):[]};
 }).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
 const goals=raw.goals||{},baseline=raw.baseline||{};
 const best=Array.isArray(raw.bests)?raw.bests.filter(v=>v&&finite(v.meters,100,50000)&&finite(v.seconds,10,86400)&&validDate(v.date)).map(v=>({meters:v.meters,seconds:v.seconds,date:v.date})).slice(0,100):[];
 return {schema:'apex-athlete-v1',runs,bests:best,goals:{runSeconds:optional(goals.runSeconds,300,3600),pullups:optional(goals.pullups,1,100),plankSeconds:optional(goals.plankSeconds,1,1800),date:validDate(goals.date)?goals.date:null},baseline:{pullups:optional(baseline.pullups,1,100),date:validDate(baseline.date)?baseline.date:null},};
}
export function readArchive(storage){try{const raw=storage.getItem(ATHLETE_KEY);return raw?validateArchive(JSON.parse(raw)):null;}catch{return null;}}
export function saveArchive(storage,raw){const a=validateArchive(raw);storage.setItem(ATHLETE_KEY,JSON.stringify(a));return a;}
export function historyBaseline(a,date){
 if(!a)return null;
 const all=a.runs.filter(r=>r.date<=date),valid=all.filter(r=>r.distance&&r.elapsed),recent=valid.filter(r=>r.date>=plus(date,-90)),easy=recent.filter(r=>r.kind==='easy'&&r.surface==='outdoor');
 const miles=valid.reduce((n,r)=>n+mi(r.distance),0);
 const months=new Map();for(const r of valid){const key=r.date.slice(0,7),m=months.get(key)||{month:key,count:0,miles:0};m.count++;m.miles+=mi(r.distance);months.set(key,m);}
 const best=a.bests.filter(r=>r.date<=date&&Math.abs(r.meters-5000)<2).sort((x,y)=>x.seconds-y.seconds)[0]||null;
 return {count:all.length,usable:valid.length,miles,recent:recent.length,easyCount:easy.length,easyPace:easy.length>=3?median(easy.map(r=>r.elapsed/mi(r.distance))):null,best,months:[...months.values()].slice(-12),first:all[0]?.date,last:all.at(-1)?.date};
}
export function archivedComparison(a,r){
 if(!a||r.totalsComplete===false||!finite(Number(r.distance),0.1,100)||!finite(elapsed(r),1,86400))return null;
 // Only explicit easy/long labels and outdoor matches; unknown APEX environment remains unknown.
 if(!['Easy','Long'].includes(r.runType)||r.workout?.steps?.filter(s=>!['WARMUP','COOLDOWN','RECOVERY','REST'].includes(s.intensity)).length>1)return null;
 const surface=r.surface||r.environment;if(!['outdoor','indoor'].includes(surface))return null;
 const candidates=a.runs.filter(x=>x.date<r.date&&x.surface===surface&&x.kind===r.runType.toLowerCase()&&x.distance&&x.elapsed&&Math.abs(mi(x.distance)-Number(r.distance))/Number(r.distance)<=0.2);
 const recent=candidates.filter(x=>x.date>=plus(r.date,-180));const sample=recent.length>=3?recent:candidates;
 if(sample.length<3)return null;
 return {count:sample.length,pace:median(sample.map(x=>x.elapsed/mi(x.distance))),hr:median(sample.filter(x=>x.hr).map(x=>x.hr)),older:recent.length<3,first:sample[0].date,last:sample.at(-1).date};
}
export function coachingSignal(data,date,snapshot){
 const from=plus(date,-14),recent=(data.lifts||[]).filter(l=>l.finished&&l.date<date&&l.date>=from),runs=(data.runs||[]).filter(l=>l.date<date&&l.date>=from),cardio=(data.cardio||[]).filter(l=>l.date<date&&l.date>=from);
 const entries=[...recent,...runs,...cardio],rated=entries.filter(l=>finite(Number(l.effort),1,10)),hard=rated.filter(l=>Number(l.effort)>=8);
 const counts=new Map();for(const l of entries){for(const value of limiterValues(l))if(value!=='None')counts.set(value,(counts.get(value)||0)+1);}
 const limiter=[...counts].sort((a,b)=>b[1]-a[1])[0];
 const w=recoveryContext(snapshot,date),sleep=w?.find(x=>x.key==='sleepSeconds'),rhr=w?.find(x=>x.key==='restingHR');
 const short=sleep?.baseline!=null&&sleep.value<=sleep.baseline-3600,high=rhr?.baseline!=null&&rhr.value>=rhr.baseline+5;
 let note=null;
 if(entries.some(l=>l.date>=plus(date,-2)&&limiterValues(l).includes('Discomfort')))note='Recent discomfort was reported. Check how the movement feels before adding effort.';
 else if(short&&high)note='Sleep and resting HR both differ from your recent medians. Check how you feel before adding intensity.';
 else if(limiter?.[1]>=2&&limiter[0]==='Grip')note='Grip was a limiter in '+limiter[1]+' recent sessions. Prioritize clean pull-ups before heavy carries and allow full recovery between sets.';
 else if(limiter?.[1]>=2)note=limiter[0]+' was reported in '+limiter[1]+' recent sessions. Review the next workout and adjust effort if this still affects movement.';
 else if(hard.length>=3)note=hard.length+' recent rated sessions were hard (RPE 8–10). Keep planned easy work easy.';
 return {note,rated:rated.length,hard:hard.length,limiter,short,high};
}
function metric(label,value){return '<div><strong>'+esc(value)+'</strong><small>'+esc(label)+'</small></div>';}
export function archivePanel(c){
 const a=c.athlete,h=historyBaseline(a,c.today);
 if(!h)return '<section class="panel athlete-panel"><h2>Personal running baseline</h2><p class="note">Import your private athlete history to compare against earlier training.</p>'+btn('Import athlete history','nav','button secondary compact','data-page="settings"')+'</section>';
 const max=Math.max(1,...h.months.map(m=>m.miles));
 const pb=h.best?clock(h.best.seconds):'—';
 return '<section class="panel athlete-panel" aria-label="Personal running baseline"><div class="panel-header"><h2>Personal running baseline</h2><span class="quiet">On-device</span></div><div class="trend-metrics">'+metric('Historical runs',String(h.count))+metric('Recorded miles',h.miles.toFixed(1))+metric('Best recorded 5K segment',pb)+metric('Runs in last 90 days',String(h.recent))+'</div><p class="note">'+esc(h.first||'—')+' – '+esc(h.last||'—')+' · '+h.usable+' with complete distance and elapsed time. Separate from current APEX logs.</p><details class="compact-disclosure" data-disclosure="archive-months"><summary>Historical monthly volume</summary><div class="disclosure-content"><div class="athlete-bars">'+h.months.map(m=>'<div class="athlete-bar"><span>'+esc(m.month)+'</span><i style="width:'+Math.round(100*m.miles/max)+'%"></i><b>'+m.miles.toFixed(1)+' mi</b></div>').join('')+'</div><p class="note">Archived distance only; incomplete records excluded. Months not present are unknown, not zero.</p></div></details>'+(h.easyPace?'<p class="note">Recent outdoor easy-run median: '+clock(h.easyPace)+'/mi from '+h.easyCount+' explicitly classified runs; reference only, not a prescribed pace.</p>':'')+'</section>';
}
export function goalsPanel(c){
 const a=c.athlete;if(!a||!a.goals.runSeconds&&!a.goals.pullups&&!a.goals.plankSeconds)return '';
 const g=a.goals,h=historyBaseline(a,c.today);
 return '<section class="panel athlete-panel"><div class="panel-header"><h2>Performance goals</h2><span class="quiet">'+esc(g.date?pretty(g.date,{month:'short',day:'numeric',year:'numeric'}):'')+'</span></div><div class="trend-metrics">'+(g.runSeconds?metric('3-mile target',clock(g.runSeconds)):'')+(g.pullups?metric('Pull-up target',String(g.pullups)):'')+(g.plankSeconds?metric('Plank target',clock(g.plankSeconds)):'')+'</div>'+(a.baseline.pullups?'<p class="note">Reported pull-up baseline: '+a.baseline.pullups+(a.baseline.date?' · '+esc(a.baseline.date):'')+'. Not inferred from working sets.</p>':'')+(h?.best?'<p class="note">Historical 5K best segment: '+clock(h.best.seconds)+' ('+esc(h.best.date)+'). Different distance; not a current three-mile prediction.</p>':'')+'<p class="note">Targets are references, not automatic plan changes. Record a current benchmark before estimating goal readiness.</p></section>';
}
export function todayIntelligence(c,snapshot){
 const s=coachingSignal(c.data,c.selected,snapshot);if(!s.note)return '';
 return '<section class="panel athlete-today"><h3>Coach focus</h3><p>'+esc(s.note)+'</p></section>';
}
export function archiveSettings(c){
 const a=c.athlete;
 return '<section class="panel settings-panel"><h2>Private athlete history</h2><p class="note">'+(a?a.runs.length+' archived running records loaded.':'Load your historical running archive to personalize coaching.')+' Stays on this device; excluded from APEX cloud and Git backups. Keep a copy of your import file.</p><div class="actions">'+btn(a?'Replace athlete history':'Import athlete history','athlete-import','button secondary')+(a?btn('Export athlete history','athlete-export','button secondary'):'')+'</div><input type="file" id="athlete-file" accept=".json,application/json" hidden></section>';
}

export function archiveRunPanel(c,r){
 if(!c.athlete)return '';
 const a=archivedComparison(c.athlete,r);
 if(!a)return '';
 const current=elapsed(r)/Number(r.distance),d=Math.round(current-a.pace),difference=d===0?'Same recorded session pace':clock(Math.abs(d))+'/mi '+(d<0?'faster':'slower')+' than the historical median';
 return '<section class="panel athlete-panel"><h3>Personal comparison</h3><div class="trend-metrics">'+metric('Historical median pace',clock(a.pace)+'/mi')+metric('Comparable archived runs',String(a.count))+'</div><p>'+esc(difference)+'.</p><p class="note">Matched environment, run type and distance (±20%); recorded '+esc(a.first)+' – '+esc(a.last)+'. '+(a.older?'Older historical context; may not reflect current fitness. ':'Recent historical context. ')+'Elapsed time includes stops. Conditions and effort can differ. This is context, not a target.</p></section>';
}

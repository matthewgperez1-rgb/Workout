import {hasLimiter,limiterValues} from './feedback.mjs';
// APEX adaptive coaching: deterministic, read-only evidence rules. No external AI call.
// Thresholds are conservative training heuristics, not medical cutoffs.
import {plus,validDate,pretty} from './dates.mjs';
import {recoveryContext} from './performance-review.mjs';
import {scheduleAt,logFor,runKind,blockPhase} from './schedule.mjs';
import {esc,btn} from './ui.mjs';

const numeric=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
const rating=r=>numeric(r?.effort)&&Number(r.effort)>=1&&Number(r.effort)<=10?Number(r.effort):null;

const work=e=>(e?.sets||[]).filter(s=>s.kind!=='warmup');
const completed=e=>work(e).filter(s=>s.done===true);
const validRep=s=>numeric(s.reps)&&Number.isInteger(Number(s.reps))&&Number(s.reps)>0&&Number(s.reps)<=50;
const pull=e=>/^(?:neutral-grip )?pull-up$/i.test(e.name||'')&&e.loadBasis!=='assistance'&&(!e.unit||e.unit==='reps');
const carry=m=>/\bcarry\b/i.test(m[0]||'');
const days=entries=>new Set(entries.map(r=>r.date)).size;
const dateLabel=d=>pretty(d,{month:'short',day:'numeric'});

// Keep APEX subjective logs separate from wearable activity; one linked activity
// does not count as an additional workout or hard day. Deduplicate by record/device ID.
export function coachingRecords(data,date,lookback=14){
 if(!validDate(date))return [];
 const from=plus(date,-lookback+1),seen=new Set(),out=[];
 for(const [kind,list] of [['lift',data.lifts||[]],['run',data.runs||[]],['cardio',data.cardio||[]]]){
  for(const r of list){
   if(!validDate(r.date)||r.date<from||r.date>date||(kind==='lift'&&r.finished!==true))continue;
   const key=r.deviceActivity?.id?'device:'+r.deviceActivity.id:r.id?kind+':'+r.id:null;
   if(key&&seen.has(key))continue;if(key)seen.add(key);
   out.push({...r,kind});
  }
 }
 return out.sort((a,b)=>b.date.localeCompare(a.date));
}
function recentPulls(rows){
 return rows.filter(l=>l.kind==='lift').flatMap(l=>(l.exercises||[]).filter(pull).map(e=>{
  const sets=work(e),done=completed(e);
  if(!sets.length||sets.length!==done.length||!done.every(s=>validRep(s)&&numeric(s.weight)&&Number(s.weight)===0))return null;
  return {date:l.date,name:e.name,sets:done.map(s=>Number(s.reps)),effort:rating(l),limiters:limiterValues(l)};
 }).filter(Boolean));
}
// Session effort is not set effort. Only use completed, comparable strength sets;
 // absence of a limiter is unknown, not proof of readiness. Advice stays conditional.
const noteText=r=>[r.notes,...Object.values(r.blockNotes||{})].filter(x=>typeof x==='string').join(' ');
const gripNote=r=>/\b(?:grip|forearm|hand)\b.{0,45}\b(?:struggl\w*|fatigu\w*|strain\w*|giving out|limit\w*)\b|\b(?:struggl\w*|fatigu\w*|strain\w*)\b.{0,35}\b(?:grip|forearm)\b/i.test(noteText(r));
const strengthMovement=e=>!pull(e)&&(!e.unit||e.unit==='reps')&&e.loadBasis!=='assistance'&&!/assisted|jump|bound|slam|throw|chest pass|clean|swing|carry|row(?:ing)? ergometer|bike|treadmill/i.test(e.name||'')&&!/^power/i.test(e.pattern||'');
const cleanStrength=(e,l)=>{
 const sets=work(e),done=completed(e);
 if(!strengthMovement(e)||!numeric(e.target)||Number(e.target)<=0||sets.length<2||done.length!==sets.length||
 !done.every(s=>validRep(s)&&numeric(s.weight)&&Number(s.weight)>0))return null;
 return {name:e.name,date:l.date,role:l.role||'',category:e.category?.[0]||'',setup:[e.exerciseId||e.name,e.loadBasis||'',e.repBasis||'',e.unit||'reps'].join('|'),target:Number(e.target),
  sets:done.map(s=>({weight:Number(s.weight),reps:Number(s.reps)})),effort:rating(l),limited:limiterValues(l).some(x=>x!=='None'),clear:hasLimiter(l,'None'),grip:gripNote(l)};
};
const met=r=>r.sets.every(s=>s.reps>=r.target);
const reliable=r=>r.effort!=null&&r.effort<=6&&r.clear&&!r.limited&&!r.grip;
const sameDaySetup=(a,b)=>a.setup===b.setup&&a.role===b.role&&a.category===b.category&&a.target===b.target&&a.sets.length===b.sets.length&&a.date!==b.date;
const sameSets=(a,b)=>a.sets.every((s,i)=>s.weight===b.sets[i].weight&&s.reps===b.sets[i].reps);
const matchedProgress=(a,b)=>a.sets.some(s=>b.sets.some(t=>(s.weight===t.weight&&s.reps>t.reps)||(s.reps===t.reps&&s.weight>t.weight))&&!b.sets.some(t=>t.weight>=s.weight&&t.reps>=s.reps));
const describe=r=>dateLabel(r.date)+': '+r.sets.map(s=>s.weight+' × '+s.reps).join(', ')+' · effort '+(r.effort??'?')+'/10.';
export function stimulusEvidence(rows){
 const exercises=rows.filter(r=>r.kind==='lift').flatMap(l=>(l.exercises||[]).map(e=>cleanStrength(e,l)).filter(Boolean));
 const low=[],progress=[],plateau=[],seen=new Set();
 for(const a of exercises){
  if(seen.has(a.setup))continue;seen.add(a.setup);
  // Require the same movement/setup, distinct dates and comparable prescription for an increase.
  const prev=exercises.filter(b=>sameDaySetup(a,b)&&b.date<a.date);
  const b=prev[0],c=prev.find(x=>b&&x.date!==b.date);
  if(b&&reliable(a)&&reliable(b)&&met(a)&&met(b)&&a.sets.every((s,i)=>s.weight>=b.sets[i].weight))low.push({name:a.name,why:[describe(b),describe(a)]});
  if(b&&a.effort!=null&&b.effort!=null&&matchedProgress(a,b))progress.push({name:a.name,why:[describe(b),describe(a)]});
  if(b&&c&&[a,b,c].every(r=>r.effort!=null&&r.effort>=7&&!r.limited&&!r.grip)&&sameSets(a,b)&&sameSets(a,c))plateau.push({name:a.name,why:[describe(c),describe(b),describe(a)]});
 }
 return {low,progress,plateau};
}
function nextPlans(data,date){
 if(!data.moves?.lift||!data.moves?.run||!Array.isArray(data.runs)||!Array.isArray(data.lifts))return [];
 return Array.from({length:4},(_,i)=>plus(date,i)).flatMap(d=>['lift','run'].flatMap(k=>scheduleAt(data,k,d))).filter(p=>!logFor(data,p));
}
export function adjustmentFor(plan,kind){
 if(plan?.kind!=='lift'||!Array.isArray(plan.info?.moves)||!['short','grip'].includes(kind))return null;
 const before=plan.info.moves;
 const moves=before.map(m=>{const n=kind==='short'?Math.min(Number(m[1]),2):carry(m)?Math.min(Number(m[1]),1):Number(m[1]);return n===Number(m[1])?[...m]:[m[0],n,...m.slice(2)];});
 const changes=before.map((m,i)=>({name:m[0],before:Number(m[1]),after:Number(moves[i][1])})).filter(m=>m.after<m.before);
 if(!changes.length)return null;
 const cue=kind==='short'?'Coach adjustment: up to two sets per movement; keep effort comfortable and skip hard conditioning if still fatigued.':'Coach adjustment: reduce planned carry volume; prioritize clean pull-ups and omit carries if grip is uncomfortable.';
 return {changes,info:{...plan.info,moves,coach:[plan.info.coach,cue].filter(Boolean).join(' ')}};
}
export function adaptiveDecision(data,date,snapshot=null){
 const recent=coachingRecords(data,date),last3=recent.filter(r=>r.date>=plus(date,-2)),last7=recent.filter(r=>r.date>=plus(date,-6));
 const ratings=recent.filter(r=>rating(r)!==null),hardDays=days(last3.filter(r=>rating(r)>=8));
 const grip=recent.filter(r=>hasLimiter(r,'Grip')||gripNote(r)),discomfort=last3.filter(r=>hasLimiter(r,'Discomfort'));
 const concern=last3.find(r=>{const note=[r.notes,...Object.values(r.blockNotes||{})].filter(x=>typeof x==='string').join(' ').toLowerCase().replace(/\b(?:no|without) (?:any )?pain\b|\bpain[- ]free\b|\bnot hurting\b/g,'');return /\b(?:pain|painful|hurts?|hurting|numbness|numb|tingling)\b/.test(note);});
 const hardEasy=last7.filter(r=>r.kind==='run'&&['easy','long'].includes(String(r.runType||'').toLowerCase())&&rating(r)>=7);
 const time=last7.filter(r=>hasLimiter(r,'Time'));
 const recovery=recoveryContext(snapshot,date)||[];
 const signals=recovery.filter(m=>m.baseline!=null&&m.samples>=3&&(
  m.key==='sleepSeconds'&&m.value<=m.baseline-3600||
  m.key==='restingHR'&&m.value>=m.baseline+5||
  ['hrv','hrvSDNN'].includes(m.key)&&m.value<=m.baseline*.8
 ));
 const evidence=signals.map(m=>m.label+': '+m.text+' vs your usual '+m.baselineText+'.');
 const plans=nextPlans(data,date),nextLift=plans.find(p=>p.kind==='lift'),nextRun=plans.find(p=>p.kind==='run'),gripLift=plans.find(p=>p.kind==='lift'&&p.info.moves.some(m=>carry(m))),pulls=recentPulls(recent);
 const rules=[];
 const add=(id,title,action,why,target=null,change=null)=>rules.push({id,title,action,why,target,change});
 if(discomfort.length)add('discomfort','Still hurting?','Keep it pain-free and don’t add weight yet. If it persists or gets worse, get it checked.',['You logged discomfort on '+days(discomfort)+' recent training '+(days(discomfort)===1?'day.':'days.')],plans[0]);
 if(signals.length>=2)add('recovery','Take it a little easier','Try a shorter lift. If you’re still tired, make the next hard run easy or save it for another day.',evidence,nextLift||nextRun,nextLift?'short':null);
 else if(hardDays>=2)add('hard-days','You’ve put in some hard work','Skip the hard finisher, shorten the lift if needed, and keep easy runs conversational.',[hardDays+' of your last 3 days included hard workouts (8/10 or more).',...evidence],nextLift||nextRun,nextLift?'short':null);
 if(concern&&!discomfort.length)add('note-check','Still bothering you?','Skip anything that hurts and don’t add weight to painful movements. Get it checked if it persists or worsens.',['Your '+dateLabel(concern.date)+' workout note mentioned discomfort.'],plans[0]);
 if(days(grip)>=2)add('grip','Keep pull-ups first','Give your grip time to recover between sets. Do fewer carries if needed, and hold off on adding weight if grip is still limiting you.',['You reported grip fatigue or a grip limitation on '+days(grip)+' days in the last two weeks.'],gripLift||nextLift,gripLift?'grip':null);
 if(hardEasy.length>=1)add('easy-run','Easy runs should feel easy','Keep a conversational pace. Take walk breaks if you need them instead of chasing speed.',hardEasy.slice(0,2).map(r=>dateLabel(r.date)+': '+r.runType+' run, effort '+rating(r)+'/10.'),plans.find(p=>p.kind==='run'&&['easy','long'].includes(runKind(p.info)))||nextRun);
 if(days(time)>=2)add('time','Short on time?','Cut a few sets rather than rushing your rests. Log only what you actually finish.',['You ran short on time on '+days(time)+' days this week.'],nextLift,nextLift?'short':null);
 if(!rules.length&&signals.length===1)add('one-signal','How are you feeling today?','One recovery metric is off your usual numbers. Keep the plan unless you feel tired or another signal is off.',evidence,plans[0]);
 if(!rules.length&&pulls.length>=2){
  const a=pulls[0],b=pulls.find(x=>x.date!==a.date&&x.name===a.name&&x.sets.length===a.sets.length);
  if(b&&a.effort!=null&&b.effort!=null&&a.effort<=7&&b.effort<=7&&hasLimiter(a,'None')&&hasLimiter(b,'None')&&a.sets.every((r,i)=>r>=b.sets[i])){
   add('pull-progress','Your pull-ups are looking consistent','Try one extra clean rep in one set if you feel fresh. Otherwise stick with your usual reps.',[dateLabel(b.date)+': '+b.sets.join(' / ')+' at session effort '+b.effort+'/10.',dateLabel(a.date)+': '+a.sets.join(' / ')+' at session effort '+a.effort+'/10.'],plans.find(p=>p.kind==='lift'&&p.info.moves.some(m=>/pull-up/i.test(m[0]))));
  }
 }
 const stimulus=stimulusEvidence(recent);
 // Progression guidance never reduces recovery or overrides a safety signal.
 // Keep it advisory: the athlete confirms set-level reps in reserve, form and grip.
 if(!rules.length){
  const future=data.moves?.lift&&Array.isArray(data.lifts)?Array.from({length:10},(_,i)=>plus(date,i)).flatMap(d=>scheduleAt(data,'lift',d)).filter(p=>!logFor(data,p)&&!(/deload|reduced volume/i.test(blockPhase(p.source).label+' '+(p.info.coach||'')))):[];
  const targetFor=e=>future.find(p=>p.info.moves.some(m=>m[0]===e.name));
  const low=stimulus.low.find(targetFor),plateau=stimulus.plateau.find(targetFor),progress=stimulus.progress.find(targetFor);
  if(low&&signals.length===0)add('stimulus-low','Ready for a little more?','If your last sets had two clean reps left, add one rep or the smallest weight increase on '+low.name+'.',low.why,targetFor(low));
  else if(plateau)add('stimulus-plateau','Let’s check what’s holding you back','Keep the weight for now. Check rest, form and reps in reserve on '+plateau.name+' before adding work.',plateau.why,targetFor(plateau));
  else if(progress)add('stimulus-progress','You’re making progress','Keep building '+progress.name+' with clean reps. No need to increase again until your sets are controlled.',progress.why,targetFor(progress));
 }
 const decision=rules[0]||{id:ratings.length>=2?'hold':'baseline',title:ratings.length>=2?'Stick with the plan':'Let’s get to know your training',action:ratings.length>=2?'Nothing in your recent logs suggests a change. Keep me posted on how your next workout feels.':'Keep training as planned and log how it feels. I need a little more data before suggesting changes.',why:[],target:plans[0]||null,change:null};
 // Never propose a training reduction as an answer to discomfort: the top rule only advises avoiding the movement.
 const proposal=decision.change?adjustmentFor(decision.target,decision.change):null;
 return {date,decision,proposal,secondary:rules.slice(1,3),stimulus,coverage:{sessions:recent.length,rated:ratings.length,wellness:recovery.length,baseline:recovery.filter(m=>m.baseline!=null).length},pulls:pulls.slice(0,4)};
}
export function adaptivePanel(c,snapshot){
 if(c.selected!==c.today)return '';
 const result=adaptiveDecision(c.data,c.today,snapshot),d=result.decision,p=['note-check','discomfort','hold','baseline','one-signal'].includes(d.id)?null:d.target;
 const target=p?'<p class="note">Next: '+esc(dateLabel(p.date))+' · '+esc(p.kind==='lift'?p.info.name:p.info[0])+'</p>':'';
 const action=result.proposal?btn('Preview adjustment','coach-preview','button primary compact'):p?btn('Review session','session','button secondary compact','data-kind="'+esc(p.kind)+'" data-date="'+esc(p.date)+'" data-source="'+esc(p.source)+'"'):'';
 const list=items=>items.length===1?'<p>'+esc(items[0])+'</p>':items.length?'<ul>'+items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'<p class="note">'+(d.id==='baseline'?'I need a few more workout logs.':'Your recent logs don’t suggest a change.')+'</p>';
 return '<section class="panel adaptive-coach" aria-label="Adaptive coaching"><details class="coach-card-details" data-disclosure="coach-card"><summary class="coach-toggle"><span><small>Coach</small><strong>'+esc(d.title)+'</strong></span><span class="quiet coach-toggle-indicator">'+(result.proposal?'Adjustment available':d.id==='stimulus-low'?'Progression suggested':'Plan unchanged')+'</span></summary><div class="coach-card-content"><p>'+esc(d.action)+'</p>'+(result.proposal?target+action:'')+'<details class="compact-disclosure" data-disclosure="coach-evidence"><summary>Why?</summary><div class="disclosure-content">'+(result.proposal?'':target+action) +list(d.why)+(result.secondary.length?'<details class="compact-disclosure" data-disclosure="coach-other"><summary>Other signals</summary><div class="disclosure-content">'+result.secondary.map(x=>'<p><strong>'+esc(x.title)+'</strong></p>'+list(x.why)).join('')+'</div></details>':'')+'</div></details></div></details></section>';
}


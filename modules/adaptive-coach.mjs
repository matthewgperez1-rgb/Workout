import {hasLimiter,limiterValues} from './feedback.mjs';
// APEX adaptive coaching: deterministic, read-only evidence rules. No external AI call.
// Thresholds are conservative training heuristics, not medical cutoffs.
import {plus,validDate,pretty} from './dates.mjs';
import {recoveryContext} from './performance-review.mjs';
import {scheduleAt,logFor,runKind} from './schedule.mjs';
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
 const grip=recent.filter(r=>hasLimiter(r,'Grip')),discomfort=last3.filter(r=>hasLimiter(r,'Discomfort'));
 const concern=last3.find(r=>{const note=[r.notes,...Object.values(r.blockNotes||{})].filter(x=>typeof x==='string').join(' ').toLowerCase().replace(/\b(?:no|without) (?:any )?pain\b|\bpain[- ]free\b|\bnot hurting\b/g,'');return /\b(?:pain|painful|hurts?|hurting|numbness|numb|tingling)\b/.test(note);});
 const hardEasy=last7.filter(r=>r.kind==='run'&&['easy','long'].includes(String(r.runType||'').toLowerCase())&&rating(r)>=7);
 const time=last7.filter(r=>hasLimiter(r,'Time'));
 const recovery=recoveryContext(snapshot,date)||[];
 const signals=recovery.filter(m=>m.baseline!=null&&m.samples>=3&&(
  m.key==='sleepSeconds'&&m.value<=m.baseline-3600||
  m.key==='restingHR'&&m.value>=m.baseline+5||
  ['hrv','hrvSDNN'].includes(m.key)&&m.value<=m.baseline*.8
 ));
 const evidence=signals.map(m=>m.label+': '+m.text+' versus '+m.baselineText+' median ('+m.samples+' prior days).');
 const plans=nextPlans(data,date),nextLift=plans.find(p=>p.kind==='lift'),nextRun=plans.find(p=>p.kind==='run'),gripLift=plans.find(p=>p.kind==='lift'&&p.info.moves.some(m=>carry(m))),pulls=recentPulls(recent);
 const rules=[];
 const add=(id,title,action,why,target=null,change=null)=>rules.push({id,title,action,why,target,change});
 if(discomfort.length)add('discomfort','Still hurting?','Keep it pain-free and don’t add weight yet. If it persists or gets worse, get it checked.',[days(discomfort)+' recent training day(s) with Discomfort selected as the limiter.'],plans[0]);
 if(signals.length>=2)add('recovery','Take it a little easier','Try a shorter lift. If you’re still tired, make the next hard run easy or save it for another day.',evidence,nextLift||nextRun,nextLift?'short':null);
 else if(hardDays>=2)add('hard-days','You’ve put in some hard work','Skip the hard finisher, shorten the lift if needed, and keep easy runs conversational.',[hardDays+' of the last 3 calendar days contained a logged effort of 8/10 or higher.',...evidence],nextLift||nextRun,nextLift?'short':null);
 if(concern&&!discomfort.length)add('note-check','Still bothering you?','You mentioned some discomfort. Don’t push through pain or add weight to painful movements. Get it checked if it sticks around or gets worse.',[dateLabel(concern.date)+': a completed-session note mentions discomfort; wording is not a diagnosis or confirmation that symptoms persist.'],plans[0]);
 if(days(grip)>=2)add('grip','Keep pull-ups first','Give your grip time to recover between sets. Do fewer carries if needed, and hold off on adding weight if grip is still limiting you.',[days(grip)+' separate dates with Grip selected in the last 14 days.'],gripLift||nextLift,gripLift?'grip':null);
 if(hardEasy.length>=1)add('easy-run','Easy runs should feel easy','Keep a conversational pace. Take walk breaks if you need them instead of chasing speed.',hardEasy.slice(0,2).map(r=>dateLabel(r.date)+': '+r.runType+' run, effort '+rating(r)+'/10.'),plans.find(p=>p.kind==='run'&&['easy','long'].includes(runKind(p.info)))||nextRun);
 if(days(time)>=2)add('time','Short on time?','Cut a few sets rather than rushing your rests. Log only what you actually finish.',[days(time)+' separate dates with Time selected in the last 7 days.'],nextLift,nextLift?'short':null);
 if(!rules.length&&signals.length===1)add('one-signal','How are you feeling today?','One recovery metric is off your usual numbers. Keep the plan unless you feel tired or another signal is off.',evidence,plans[0]);
 if(!rules.length&&pulls.length>=2){
  const a=pulls[0],b=pulls.find(x=>x.date!==a.date&&x.name===a.name&&x.sets.length===a.sets.length);
  if(b&&a.effort!=null&&b.effort!=null&&a.effort<=7&&b.effort<=7&&hasLimiter(a,'None')&&hasLimiter(b,'None')&&a.sets.every((r,i)=>r>=b.sets[i])){
   add('pull-progress','Your pull-ups are looking consistent','Try one extra clean rep in one set if you feel fresh. Otherwise stick with your usual reps.',[dateLabel(b.date)+': '+b.sets.join(' / ')+' at session effort '+b.effort+'/10.',dateLabel(a.date)+': '+a.sets.join(' / ')+' at session effort '+a.effort+'/10.'],plans.find(p=>p.kind==='lift'&&p.info.moves.some(m=>/pull-up/i.test(m[0]))));
  }
 }
 const decision=rules[0]||{id:ratings.length>=2?'hold':'baseline',title:ratings.length>=2?'Stick with the plan':'Let’s get to know your training',action:ratings.length>=2?'Nothing in your recent logs suggests a change. Keep me posted on how your next workout feels.':'Keep training as planned and log how it feels. I need a little more data before suggesting changes.',why:[],target:plans[0]||null,change:null};
 // Never propose a training reduction as an answer to discomfort: the top rule only advises avoiding the movement.
 const proposal=decision.change?adjustmentFor(decision.target,decision.change):null;
 return {date,decision,proposal,secondary:rules.slice(1,3),coverage:{sessions:recent.length,rated:ratings.length,wellness:recovery.length,baseline:recovery.filter(m=>m.baseline!=null).length},pulls:pulls.slice(0,4)};
}
export function adaptivePanel(c,snapshot){
 if(c.selected!==c.today)return '';
 const result=adaptiveDecision(c.data,c.today,snapshot),d=result.decision,p=d.target,coverage=result.coverage;
 const target=p?'<p class="note">Next: '+esc(dateLabel(p.date))+' · '+esc(p.kind==='lift'?p.info.name:p.info[0])+'</p>':'';
 const action=result.proposal?btn('Preview adjustment','coach-preview','button primary compact'):p?btn('Review session','session','button secondary compact','data-kind="'+esc(p.kind)+'" data-date="'+esc(p.date)+'" data-source="'+esc(p.source)+'"'):'';
 const list=items=>items.length?'<ul>'+items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'<p class="note">No qualifying signal at this time.</p>';
 return '<section class="panel adaptive-coach" aria-label="Adaptive coaching"><details class="coach-card-details" data-disclosure="coach-card"><summary class="coach-toggle"><span><small>Coach</small><strong>'+esc(d.title)+'</strong></span><span class="quiet coach-toggle-indicator">'+(result.proposal?'Adjustment available':'Plan unchanged')+'</span></summary><div class="coach-card-content"><p>'+esc(d.action)+'</p>'+(result.proposal?target+action:'')+'<details class="compact-disclosure" data-disclosure="coach-evidence"><summary>Why?</summary><div class="disclosure-content">'+(result.proposal?'':target+action)+list(d.why)+'<p class="note">Last 14 days: '+coverage.sessions+' unique APEX sessions; '+coverage.rated+' rated. Today: '+coverage.wellness+' wellness readings, '+coverage.baseline+' with at least 3 baseline days.</p>'+(result.secondary.length?'<h4>Other signals</h4>'+result.secondary.map(x=>'<p><strong>'+esc(x.title)+'</strong> — '+esc(x.action)+'</p>'+list(x.why)).join(''):'')+'<p class="note">Rule-based training guidance, not a diagnosis or a prediction. Missing data never counts as good recovery. APEX does not edit your plan automatically.</p></div></details></div></details></section>';
}

import {esc,field,btn} from './ui.mjs';
import {expandWorkout,planFor,timeText,workoutStats} from './run-logging.mjs';
const dose=s=>s.durationType==='DISTANCE'?s.durationValue+' m':s.durationType==='TIME'?timeText(s.durationValue):'Open';
// Presentation-only taxonomy: keep persisted split IDs and intensity enums intact.
export function runCategory(title=''){
 const t=String(title).toLowerCase();
 if(/optional recovery|recovery jog|recovery waves/.test(t))return {key:'recovery',label:'Recovery'};
 if(/^endurance/i.test(t))return {key:'long',label:'Endurance'};
 if(/tempo|threshold|cruise|progression|steady finish/.test(t))return {key:'tempo',label:/tempo|threshold|cruise/.test(t)?'Tempo':'Progression'};
 if(/speed|interval|repeat|ladder|fartlek|pyramid|sharpening|benchmark|drop sets|re-test|\d+\s*[x×]\s*\d+/.test(t))return {key:'intervals',label:'Intervals'};
 if(/long|endurance|durability|out and back/.test(t))return {key:'long',label:'Endurance'};
 if(/cadence|turnover|strides/.test(t))return {key:'drills',label:'Easy + technique'};
 return {key:'easy',label:'Easy'};
}
export function stageStyle(s,category){
 if(s.intensity==='WARMUP')return {key:'warmup',label:'Warm-up'};
 if(s.intensity==='COOLDOWN')return {key:'cooldown',label:'Cooldown'};
 if(['RECOVERY','REST'].includes(s.intensity))return {key:'recovery',label:'Recovery'};
 const text=s.description||'';
 if(/tempo|threshold|controlled finish|smooth finish/i.test(text))return {key:'tempo',label:'Steady work'};
 if(/pickup|stride|quick light|repeat|fast|sprint/i.test(text)||category.key==='intervals')return {key:'intervals',label:'Work'};
 if(category.key==='tempo')return {key:'easy',label:'Easy running'};
 return {key:category.key,label:category.key==='long'?'Endurance':category.key==='drills'?'Technique':'Easy running'};
}
function repeatSummary(steps=[]){return steps.flatMap(s=>s.type==='WorkoutRepeatStep'?[s.repeatValue+' rounds',...repeatSummary(s.steps)]:[]).join(' · ');}
function sequence(steps,category){
 return '<div class="stage-strip" aria-hidden="true">'+steps.map(s=>'<i class="stage-'+stageStyle(s,category).key+'"></i>').join('')+'</div>';
}
export function workoutPreview(id,saved){
 const p=planFor(id);if(!p&&!saved)return '';
 const steps=saved?.steps||expandWorkout(p),category=runCategory(saved?.title||p?.workoutName);
 return `<section class="panel run-steps"><div class="row-between"><h3>Workout sequence</h3><span class="run-type-tag stage-${category.key}">${esc(category.label)}</span></div>${p&&!saved&&repeatSummary(p.steps)?`<p class="note">${esc(repeatSummary(p.steps))}</p>`: ''}${sequence(steps,category)}<div class="stage-list">${steps.map((s,i)=>{const stage=stageStyle(s,category);return `<div class="list-row stage-row stage-${stage.key}"><span class="stage-index">${i+1}</span><span class="stage-copy"><strong>${esc(stage.label)}</strong><small>${esc(s.description)}</small></span><b>${esc(dose(s))}</b></div>`;}).join('')}</div></section>`;
}
export function workoutForm(id,saved){
 const p=planFor(id);if(!p&&!saved)return '';const steps=saved?.steps||expandWorkout(p),category=runCategory(saved?.title||p?.workoutName);
 const rows=steps.map((s,i)=>{
 const stage=stageStyle(s,category),rest=['RECOVERY','REST'].includes(s.intensity),known=s.durationType==='DISTANCE',actual=s.actualSeconds?timeText(s.actualSeconds):'',distance=s.actualDistanceMeters!=null?(known?s.actualDistanceMeters:(s.actualDistanceMeters/1609.344).toFixed(3)):'';
 const inputs=`${field(rest?'Actual recovery · optional':'Time · seconds or m:ss',`part-time-${s.key}`,actual,'text','inputmode="text" placeholder="'+(rest?'Optional':s.durationType==='TIME'?timeText(s.durationValue):'0:55')+'"')}${s.durationType==='TIME'&&!rest?btn('Completed '+dose(s),'part-planned','button text compact',`type="button" data-key="${esc(s.key)}" data-seconds="${s.durationValue}"`):''}<details class="flow-panel"><summary>${known?'Adjust distance if partial':'Distance · optional'}<small>${known?'meters':'miles'}</small></summary><div style="padding:14px">${field(known?'Actual distance · meters':'Actual distance · miles',`part-distance-${s.key}`,distance,'number','min="0.001" max="100000" step="0.001" inputmode="decimal" placeholder="'+(known?s.durationValue:'Optional')+'"')}</div></details>`;
 const title=`<span class="stage-index">${i+1}</span><span class="stage-copy"><strong>${esc(stage.label)}</strong><small>${esc(s.description)}</small></span><b class="stage-dose">${esc(dose(s))}</b>`;
 return `<div class="planned-part stage-log stage-${stage.key}" data-part="${esc(s.key)}" data-type="${esc(s.durationType)}" data-dose="${esc(s.durationValue)}">${rest?`<details class="stage-recovery" ${actual||distance?'open':''}><summary class="stage-heading">${title}</summary><div class="stage-fields">${inputs}</div></details>`:`<div class="stage-heading">${title}</div><div class="stage-fields">${inputs}</div>`}</div>`;
 });return `<section class="panel planned-run"><div class="row-between"><h3>Log each stage</h3><span class="run-type-tag stage-${category.key}">${esc(category.label)}</span></div><p class="note">Enter completed splits; tap a recovery to record it. Leave skipped stages blank.</p>${sequence(steps,category)}<div id="planned-parts" data-plan-id="${esc(saved?.planId||id)}">${rows.join('')}</div><div id="part-summary" class="run-preview" aria-live="polite"></div></section>`;
}
export function workoutResult(w){const s=workoutStats(w);if(!s)return '';const reps=s.uniformDistance?`${s.complete} / ${s.planned} complete × ${s.uniformDistance} m`:`${s.complete} / ${s.planned} complete work parts`;return `<div class="run-preview"><div class="eyebrow blue">WORK INTERVALS</div><strong>${esc(reps)}</strong>${s.workSeconds?`<p>${timeText(s.workSeconds)} work time${s.workDistanceMeters?' · '+Math.round(s.workDistanceMeters)+' m recorded work':''}</p>`:''}${s.averageSeconds&&s.uniformDistance?`<p>Average repeat ${timeText(s.averageSeconds)} · fastest ${timeText(s.bestSeconds)}</p>`:''}<p class="note">Work only · Excludes warm-up, recovery and cooldown</p></div>`;}
export function workoutHistory(w){if(!w)return '';return workoutResult(w)+`<div class="list">${w.steps.filter(s=>s.actualSeconds||s.actualDistanceMeters).map(s=>`<div class="list-row"><span>${esc(s.label)} · ${dose(s)}</span><b>${s.actualSeconds?timeText(s.actualSeconds):'—'}${s.actualDistanceMeters?' · '+Math.round(s.actualDistanceMeters)+' m':''}</b></div>`).join('')}</div>`;}


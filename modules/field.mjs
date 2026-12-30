import {limiterValues} from './feedback.mjs';
import {summary,hasBlocks} from './blocks.mjs';
import {esc} from './ui.mjs';
import {mobility,measurementFor} from './exercises.mjs';
import {loadText,repText} from './training.mjs';
const names=['Cat-cow','90/90 hip transitions','Ankle dorsiflexion rocks','Hip flexor stretch','Supine figure-four stretch','Thoracic open book','Pallof press','Half-kneeling dumbbell press','Dead bug','Bird dog','Side plank','Front plank',"Child's pose reach",'Seated butterfly stretch','Cross-body shoulder stretch','Overhead triceps stretch','Straight-knee calf stretch','Bulgarian split squat'];
export function picture(name){
 const i=names.indexOf(name),j=i%9;
 const link='<a class="button secondary compact" rel="noopener noreferrer" target="_blank" href="https://www.google.com/search?tbm=isch&amp;q='+encodeURIComponent(name+' exercise technique')+'">Find photos online ↗</a>';
 return (i<0?'':'<div class="pose" role="img" aria-label="'+esc(name)+' example" style="background-image:url(./assets/form'+(i>=9?'2':'')+'.webp);background-position:'+j%3*50+'% '+Math.floor(j/3)*50+'%"></div><p class="note">AI-generated position reference · offline</p>')+(navigator.onLine?link:'');
}
const cues={
 'Prone W raise':['Lie face down with forehead supported and elbows bent in a W.','Lift hands and elbows slightly while gently drawing shoulder blades together.','Pause and lower without arching your back. Use no weight.'],
 'Fast march':['Stand tall on a clear, flat surface.','Drive opposite arm and knee up together, alternating smoothly.','Keep one foot grounded throughout. Slow down if balance changes.'],
 'Half-kneeling dumbbell press':['Kneel on one knee with the opposite foot planted. Hold a dumbbell at the shoulder on the kneeling side.','Keep ribs over hips and squeeze the rear glute. Press overhead without leaning.','Lower to the shoulder and switch knees and hands after the set.'],
 'Half-kneeling Pallof press':['Kneel sideways to a chest-height cable, one foot forward.','Hold the handle at your chest and press straight ahead without turning.','Pause, draw it back and turn around for the other side.'],
 'Neutral-grip pull-up':['Use parallel handles with palms facing inward. Start with straight arms and active shoulders.','Drive elbows toward ribs and clear handle height without kicking.','Lower smoothly. Use assistance if needed.'],
 'Incline push-up':['Plant hands on a stable bench and step back to a straight plank.','Bring your chest toward the edge, elbows angled back.','Press the bench away while keeping hips level.'],
 'Hollow hold':['Lie face up, knees tucked, and gently press your lower back into the floor.','Lift shoulder blades and reach toward feet. Slowly extend legs only as far as your back stays down.','Breathe throughout. Tuck knees again to make it easier.'],
 'Lateral box step-over':['Stand beside a low stable step. Place your nearest foot fully on it.','Push through that foot, bring the other foot up, then step down the far side.','Reverse direction. One crossing is one rep.'],
 'Light ramp-up sets':['Rehearse your first strength movement with bodyweight or a light load.','Do a second short set at a moderate load. Stop well before fatigue.']
};
export const instructions=(name,fallback)=>cues[name]||fallback;
export function report(data,from,to){
 const select=k=>(data[k]||[]).filter(x=>x.date>=from&&x.date<=to);
 return JSON.stringify({from,to,timezone:localStorage.getItem('training-log-timezone')==='Device local'||!localStorage.getItem('training-log-timezone')?Intl.DateTimeFormat().resolvedOptions().timeZone:localStorage.getItem('training-log-timezone'),
 lifts:select('lifts').map(l=>({date:l.date,session:l.session,effort:l.effort,limiter:l.limiter,limiters:limiterValues(l),blocks:hasBlocks(l)?summary(l):undefined,finished:l.finished,notes:l.notes,exercises:l.exercises.map(e=>({name:e.name,block:e.category,instructions:e.tip,target:e.target,plannedSets:e.sets.length,status:e.status,load:loadText(e),unit:measurementFor(e)==='reps'?repText(e):measurementFor(e),sets:e.sets.flatMap((s,i)=>s.done?[{set:i+1,completedAt:s.completedAt,weight:s.weight,value:s.reps,kind:s.kind||'working'}]:[])}))})),
 runs:select('runs'),cardio:select('cardio'),mobility:select('mobility').map(m=>({date:m.date,program:m.program,notes:m.notes,completed:m.completed,movements:(m.checks||[]).map(i=>mobility.find(r=>r.name===m.program)?.moves[i]||i)}))},null,2);
}

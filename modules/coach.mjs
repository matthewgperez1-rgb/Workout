import {esc,btn,select} from './ui.mjs';
import {hybrid,phase} from './hybrid.mjs';
import {weekStart,plus} from './dates.mjs';
import {scheduleAt} from './schedule.mjs';
import {overview} from './blocks.mjs';
import {priorExercise} from './analytics.mjs';
import {profile} from './exercises.mjs';
export const templates={'Upper · Push':'2027-01-11','Upper · Pull':'2027-01-14','Lower · Strength':'2027-01-12','Lower · Athletic':'2027-01-15','Full body':'2027-01-01','Core + stability':'2027-01-13'};
const travel={
 'Back squat':'Goblet squat','Romanian deadlift':'Dumbbell Romanian deadlift','Seated leg curl':'Single-leg bridge','Face pull':'Prone W raise','Pallof press':'Dead bug','Half-kneeling Pallof press':'Side-lying leg raise','Pull-up':'One-arm dumbbell row','Neutral-grip pull-up':'One-arm dumbbell row','Easy bike':'Fast march','Hip thrust':'Single-leg bridge'
};
export function adapt(info,time,equipment){
 const limited=equipment==='Dumbbells + bench';
 let moves=info.moves.map(m=>{
  const [name,sets,target,,tip,tag,group,rest,unit]=m;
  const sub=limited&&travel[name];
  const count=time==='Quick'?1:time==='Short'?Math.min(2,sets):sets;
  return [sub||name,count,sub&&/row/.test(sub)?8:target,0,sub?(/bridge|row|Dead bug|leg raise/.test(sub)?'Each side · ':'')+'Replaces '+name:tip,tag,group,rest,unit];
 });
 return {...info,moves,coach:(time==='Full'?'':time==='Quick'?'One pass per block. ':'Up to two rounds per block. ')+info.coach.replace(/Three smooth rounds/,'Smooth rounds').replace(/Finish the extra pull-up set alone\. /,time==='Full'&&!limited?'Finish the extra pull-up set alone. ':'')};
}
export function designer(base){
 return select('Workout','choice',['Scheduled',...Object.keys(templates)],'Scheduled')+
 select('Volume','volume',['Full','Short','Quick'],'Full')+
 select('Equipment','equipment',['Full gym','Dumbbells + bench'],'Full gym')+
 '<div id="sample"></div>'+btn('Use this session','apply','button primary full');
}
export function preview(d,base){
 const v=id=>d.querySelector('#'+id).value;
 const picked=adapt(v('choice')==='Scheduled'?base:hybrid(templates[v('choice')]),v('volume'),v('equipment'));
 d.querySelector('#sample').innerHTML='<h3>'+esc(picked.name)+'</h3>'+overview(picked,true);
 return picked;
}
export function score(data,date){
 const from=weekStart(date),to=plus(from,6);
 const lifts=data.lifts.filter(l=>l.finished&&l.date>=from&&l.date<=to);
 const pulls=lifts.flatMap(l=>l.exercises).filter(e=>/^(neutral-grip )?pull-up$/i.test(e.name)&&e.loadBasis!=='assistance').flatMap(e=>e.sets.filter(s=>s.done&&s.kind!=='warmup').map(s=>+s.reps));
 const sessions=Array.from({length:7},(_,i)=>scheduleAt(data,'lift',plus(from,i))).flat();
 const total=pulls.reduce((a,b)=>a+b,0);
 const runs=data.runs.filter(x=>x.date>=from&&x.date<=to);
 const planks=lifts.flatMap(l=>l.exercises).filter(e=>e.name==='Front plank'&&e.unit==='sec').flatMap(e=>e.sets.filter(s=>s.done&&s.kind!=='warmup').map(s=>+s.reps));
 return `<section class="score"><div><strong>${lifts.length}/${sessions.length}</strong><small>Lifts</small></div><div><strong>${total}</strong><small>Pull-ups</small></div><div><strong>${Math.max(0,...planks)}s</strong><small>Best plank</small></div><div><strong>${runs.length}</strong><small>Runs</small></div></section>`;
}
// Preserve round positions, including gaps in unfinished workouts.
export function priorRound(previous,index,unit){
 if(!previous||previous.unit&&previous.unit!==unit)return null;
 const round=previous.sets.filter(s=>s.kind!=='warmup')[index];
 return round?.done?round:null;
}
export function guidance(c,e){
 const p=priorExercise(c.data,e.exerciseId||profile(e.name).id,e.name,c.selected);
 if(!p)return '';
 const last=c.data.lifts.find(l=>l.exercises.includes(p.exercise));
 const work=p.exercise.sets.filter(s=>s.kind!=='warmup');
 const all=work.length>=e.sets.length&&work.every(s=>s.done&&s.reps>=Math.max(e.target,p.exercise.target||0));
 const effort=Number(last?.effort),pull=/^(neutral-grip )?pull-up$/i.test(e.name)&&e.loadBasis!=='assistance';
 if(last?.limiter==='Discomfort')return 'Skip painful movements. Use a comfortable alternative.';
 if(last?.limiter==='Grip'&&/pull-up|carry|row|deadlift/i.test(e.name))
  return pull?'Grip limited your last session. Keep two reps in reserve. Take the full rest before the next set.':'Grip limited your last session. Keep this easy enough to maintain a secure hold.';
 if(phase(c.selected)==='Reduced volume')return 'Reduced week. Keep it comfortable and leave reps in reserve.';
 if(pull){
  const reps=work.map(s=>s.done?s.reps:'–').join(' / ');
  const target=all&&effort>0&&effort<=7&&last?.limiter==='None'?'If fresh, add one clean rep to one round.':'Keep two clean reps in reserve.';
  return 'Last working sets · '+reps+'. '+target;
 }
 if(e.unit!=='reps'||e.loadBasis==='assistance'||!work.some(s=>s.weight>0))return '';
 if(!all||effort>=9)return 'Keep the load manageable and finish each set with clean form.';
 if(effort>0&&effort<=7&&work.every(s=>s.weight>0)&&(!last?.limiter||['Grip','None'].includes(last.limiter)))return 'Last targets met at moderate effort. Try the smallest increase only if form stays steady.';
 return '';
}

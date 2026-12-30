import {hasLimiter,limiterValues} from './feedback.mjs';
import {esc,btn,select} from './ui.mjs';
import {hybrid,phase} from './hybrid.mjs';
import {weekStart,plus} from './dates.mjs';
import {scheduleAt} from './schedule.mjs';
import {overview} from './blocks.mjs';
import {priorExercise} from './analytics.mjs';
import {profile} from './exercises.mjs';
export const templates={'Upper · Push':'2027-01-12','Upper · Pull':'2027-01-14','Lower · Strength':'2027-01-11','Lower · Athletic':'2027-01-15','Full body':'2027-01-01','Core + stability':'2027-01-13'};
const commercial={
 'Medicine ball rotational throw':['Cable wood chop',6,'Each side'],
 'Medicine ball chest pass':['Incline push-up',6,'Quick press · hands planted'],
 'Medicine ball slam':['Fast march',20,'Drive arms','sec'],
 'Single-arm landmine press':['Half-kneeling dumbbell press',8,'Each side'],
 'Sled push':['Rowing ergometer',30,'Strong drive','sec'],
 'Sled pull':['Reverse lunge',6,'Each side'],
 'Sandbag bear-hug carry':['Farmer carry',20,'Even steps','m'],
 'Battle ropes':['Rowing ergometer',25,'Smooth return','sec'],
 'Trap-bar deadlift':['Dumbbell Romanian deadlift',6,'Short range'],
 'Broad jump':['Step-up',5,'Each side'],
 'Lateral bound':['Lateral box step-over',8,'Low step']
};
const travel={
 'Rowing ergometer':'Fast march','Cable wood chop':'Bird dog','Seated cable row':'One-arm dumbbell row','Band pull-apart':'Prone W raise','Kettlebell swing':'Dumbbell Romanian deadlift','Step-up':'Reverse lunge','Controlled step-down':'Supported split squat','Lateral box step-over':'Reverse lunge','Bulgarian split squat':'Supported split squat',

 'Back squat':'Goblet squat','Romanian deadlift':'Dumbbell Romanian deadlift','Seated leg curl':'Single-leg bridge','Face pull':'Prone W raise','Pallof press':'Dead bug','Half-kneeling Pallof press':'Side-lying leg raise','Pull-up':'One-arm dumbbell row','Neutral-grip pull-up':'One-arm dumbbell row','Easy bike':'Fast march','Hip thrust':'Single-leg bridge'
};
export function adapt(info,time,equipment){
 const limited=equipment==='Dumbbells + bench';
 let moves=info.moves.map(m=>{
  const [name,sets,target,,tip,tag,group,rest,unit]=m;
  const swap=(limited||equipment==='Planet Fitness')&&commercial[name];const ex=swap?.[0]||name;const sub=limited&&travel[ex];
  const prefix=tip?.match(/^WOD · [^|]+ \| [^|]+ \| /)?.[0]||'';
  const count=time==='Quick'?1:time==='Short'?Math.min(2,sets):sets;
  return [sub||ex,count,sub&&/row/.test(sub)?8:swap?.[1]??target,0,prefix+(sub?(/bridge|row|Dead bug|leg raise|Bird dog|lunge|split squat/.test(sub)?'Each side · ':'')+'Replaces '+name:swap?.[2]||(tip||'').slice(prefix.length)),tag,group,rest,swap?.[3]||unit];
 });
 const swaps=moves.some((m,i)=>m[0]!==info.moves[i][0]);
 const label=swaps?moves[0][0]+' + '+(moves.find(m=>m[5]?.startsWith('B'))?.[0]||'conditioning'):info.name;
 if(swaps)return {...info,moves,name:label,gym:equipment,coach:(time==='Quick'?'One pass per block · ':time==='Short'?'Two rounds max · ':'')+'Controlled reps · Stop before form fades'};
 return {...info,moves,gym:equipment,coach:(time==='Full'?'':time==='Quick'?'One pass per block. ':'Up to two rounds per block. ')+info.coach.replace(/Three smooth rounds/,'Smooth rounds').replace(/Finish the extra pull-up set alone\. /,time==='Full'&&!limited?'Finish the extra pull-up set alone. ':'')};
}
export function designer(base){
 return select('Workout','choice',['Scheduled',...Object.keys(templates)],'Scheduled')+
 select('Volume','volume',['Full','Short','Quick'],'Full')+
 select('Equipment','equipment',['WARR','Planet Fitness','Dumbbells + bench'],base.gym||'WARR')+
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
 const sessions=Array.from({length:7},(_,i)=>plus(from,i)<'2026-12-27'?[]:scheduleAt(data,'lift',plus(from,i))).flat();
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
 if(hasLimiter(last,'Discomfort'))return 'Discomfort · Pain-free alternatives only';
 if(hasLimiter(last,'Grip')&&/pull-up|carry|row|deadlift/i.test(e.name))
  return pull?'Grip limited · 2 reps in reserve · Full rest':'Grip limited · Secure hold first';
 if(phase(c.selected)==='Reduced volume')return 'Reduced week · Easy sets · Reps in reserve';
 if(pull){
  const reps=work.map(s=>s.done?s.reps:'–').join(' / ');
  const target=all&&effort>0&&effort<=7&&hasLimiter(last,'None')?'If fresh · +1 clean rep in one round':'2 clean reps in reserve';
  return 'Last working sets · '+reps+' · '+target;
 }
 if(e.unit!=='reps'||e.loadBasis==='assistance'||!work.some(s=>s.weight>0))return '';
 if(!all||effort>=9)return 'Controlled load · Clean reps';
 if(effort>0&&effort<=7&&work.every(s=>s.weight>0)&&(limiterValues(last).length>0&&limiterValues(last).every(v=>['Grip','None'].includes(v))))return 'Targets met · Smallest increase if form holds';
 return '';
}

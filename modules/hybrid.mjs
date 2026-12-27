import {planned,road} from './january.mjs';
import {weekday} from './dates.mjs';
export const start='2026-12-27';
const special={'2026-12-27':'return','2026-12-29':'pull','2026-12-30':'strength','2027-01-01':'circuit','2027-01-05':'push','2027-01-06':'strength','2027-01-07':'pull','2027-01-08':'athletic'};
export const cycle=d=>Math.floor((Date.parse(d)-Date.parse('2027-02-01'))/604800000)%4;
export const phase=d=>d<'2027-01-05'?'Transition':d<'2027-01-25'?'Foundation':d<'2027-02-01'?'Reduced volume':['Base · Week 1','Build · Week 2','Consolidate · Week 3','Reduced volume'][cycle(d)];
export function hybrid(d){
 const custom=planned(d);if(custom)return custom;
 const k=d<'2027-01-11'?special[d]:['','push','strength','stability','pull','athletic',''][weekday(d)];
 if(!k)return {moves:[],kind:'rest',name:'Recovery'};
 const light=phase(d)==='Reduced volume', n=light?2:3;
 const moves=[];
 function block(letter,count,rest,...items){
   items.forEach(([name,target,tip='',sets=count,unit='reps'],i)=>{
    const label=letter+(items.length>1?i+1:'');
    moves.push([name,sets,target,0,[tip,unit==='sec'?'seconds':unit==='m'?'meters':''].filter(Boolean).join(' · '),label,items.length>1?letter:null,rest,unit]);
   });
 }
 const bike=s=>['Easy bike',s,'Steady cadence',undefined,'sec'];
 const bench=['Dumbbell bench press',8,'45–50 lb per hand if comfortable'];
 const row=['Chest-supported dumbbell row',10,'Moderate load'];
 const press=['Half-kneeling dumbbell press',8,'Each side'];
 const pallof=['Pallof press',10,'Each side'];
 const plank=['Front plank',30,'Breathe steadily',undefined,'sec'];
 const dead=['Dead bug',8,'Each side'];
 const incline=['Incline push-up',8];
 const pull=['Pull-up',3,'3–5 clean reps · leave two in reserve'];
 let name,coach;
 switch(k){
 case 'return':
 name='Upper body + conditioning';coach='2 reps in reserve · Full rest before pull-ups';
 block('A',3,90,pull,[bench[0],8,'8–10 reps · 45–50 lb per hand']);
 block('B',3,60,[row[0],10,'35–45 lb per hand'],[press[0],8,'Each side · 25–30 lb'],pallof);
 block('C',3,45,bike(40),[incline[0],12],['Lateral box step-over',16,'Total · low box'],plank);break;
 case 'push':
 name='Upper A · Push + pull-ups';coach='Alternate A with 75–90 s rest between exercises. Rest 60 s after B and 45 s after C.'+(light?' Reduce working weights by 10–15%.':'');
 if(d>='2027-02-01'){
  block('A',3,90,['Neutral-grip pull-up',3,pull[2],n],bench);
  block('B',n,60,row,press,pallof);
 }else{
  block('A',3,90,bench,row);block('B',n,60,press,['Neutral-grip pull-up',3,pull[2]],pallof);
 }
 block('C',n,45,bike(35),incline,plank);break;
 case 'pull':
 name='Upper B · Pull + grip';coach='Rest 90 s between A exercises. Finish the extra pull-up set alone. Rest 60 s after B and 45 s after C. Skip carries if grip or back feels strained.';
 block('A',n,90,['Pull-up',3,light?'3–4 crisp reps':pull[2],n+1],['Incline dumbbell press',8,'8–10 reps · 40–50 lb each']);
 block('B',n,60,['One-arm dumbbell row',10,'Each side · bench support'],['Face pull',12,'12–15 reps'],['Dumbbell lateral raise',10,'10–12 reps']);
 block('C',n,45,bike(35),['Hollow hold',20,'',n,'sec'],['Suitcase carry',18,'Each side · about 20 yd',n,'m']);break;
 case 'strength':{
 const sets=d<'2027-01-05'?2:n;
 name='Lower A · Controlled strength';coach='Lower for 3 seconds on A and B. Rest 2 min after each set and 60 s after C. Switch to seated leg curls if hinging is uncomfortable.';
 block('A',sets,120,['Back squat',6,'Keep every rep controlled']);
 block('B',sets,120,['Romanian deadlift',8,'Hips back · stop before your back rounds']);
 block('C',sets,60,['Reverse lunge',8,'Each side'],['Single-leg calf raise',12,'Each side'],dead);break;}
 case 'athletic':
 name='Lower B · Athletic';coach='Rest 75 s after A, 60 s after B and 45–60 s after C. Use a low, stable box.';
 block('A',n,75,['Bulgarian split squat',8,'Each side']);
 block('B',n,60,['Hip thrust',10],['Seated leg curl',10]);
 block('C',n,60,['Lateral box step-over',8,'Each side'],['Goblet squat',10,'25–35 lb'],bike(40));break;
 case 'circuit':
 name='Full-body conditioning';coach='Three smooth rounds at effort 6–7/10. Rest 60–90 s between rounds.';
 block('A',3,75,[bench[0],10,'Moderate'],['Step-up',8,'Each side'],row,bike(45),[pallof[0],8,'Each side']);break;
 case 'stability':
 name='Stability + low-impact conditioning';coach='Effort 5–6/10. Rest 60 s each round. Save energy for the separate run.';
 block('A',n,60,['Step-up',8,'Low box · each side'],['Half-kneeling Pallof press',10,'Each side'],['Push-up',10,'10–12 reps'],['Bird dog',8,'Each side'],bike(60));
 block('B',2,60,['Side plank',25,'Each side',2,'sec'],dead);
 }
 return {name,coach,moves,gym:d<'2027-01-05'?'Planet Fitness':'WARR',role:k==='pull'?'pull':['strength','athletic'].includes(k)?'legs':'push',kind:'lift',focus:['strength','athletic'].includes(k)?'lower':'upper'};
}
const durations={"2026-12-29":20,"2027-01-02":25,"2027-01-05":20,"2027-01-07":20,"2027-01-09":25,"2027-01-11":25,"2027-01-13":30,"2027-01-16":30,"2027-01-18":25,"2027-01-20":33,"2027-01-21":15,"2027-01-23":32,"2027-01-25":20,"2027-01-27":25,"2027-01-30":25};
export function runAt(d){
 if(d>=start&&d<='2027-01-31')return road(d);
 const minutes=d<'2027-02-01'?durations[d]:[[0,20,0,20,0,0,25],[0,25,0,20,0,0,30],[0,25,0,25,0,0,32],[0,20,0,15,0,0,25]][cycle(d)][weekday(d)];
 if(!minutes)return null;
 const fast=['2027-01-13','2027-01-20'].includes(d);
 const title=fast?'Controlled fartlek':weekday(d)===6?'Easy endurance run / walk':'Easy aerobic run';
 const parts=fast?[10,...Array.from({length:minutes===30?4:5},()=>[1,2]).flat(),8]:[5,minutes-10,5];
 const description=fast?'Relaxed pickups at effort 6–7/10. Walk or jog recoveries. Switch to easy if tired.':'Conversational effort 3–4/10. Walk as needed.';
 return {info:[title,minutes,description,'hybrid-'+d],workoutName:title,steps:parts.map((m,i)=>({durationType:'TIME',durationValue:m*60,intensity:!i?'WARMUP':i===parts.length-1?'COOLDOWN':fast&&i%2===0?'RECOVERY':'INTERVAL',description:fast&&i%2&&i<parts.length-1?'Controlled pickup':'Easy'}))};
}

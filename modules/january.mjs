// Explicit sessions through January 31. Dates are local calendar days.
export const key=d=>d.slice(5);
const moves={
 stepLow:['Step-up',6,'Each side · bodyweight or light DBs · low stable step'],
 bagLight:['Sandbag bear-hug carry',20,'Start 30–40 lb if comfortable · tall posture','m'],
 pullEasy:['Pull-up',2,'Strict · 3 in reserve · use assistance if needed'],
 pushEasy:['Push-up',6,'Smooth reps · elevate hands if needed'],
 airSquat:['Air squat',9,'Bodyweight · comfortable depth'],
 swingEasy:['Kettlebell swing',6,'Light bell · hip snap · skip if back feels off'],
 rowEasy:['Rowing ergometer',30,'Smooth controlled pace · not a sprint','sec'],
 bikeEasy:['Easy bike',20,'Easy spin','sec'],
 plankEasy:['Front plank',20,'Breathe steadily','sec'],
 legpress:['Leg press',10,'Controlled depth · hips stay on pad'], soleus:['Bent-knee calf raise',12,'Each side · controlled'], ham:['Seated leg curl',12,'Smooth full range'], knee:['Hanging knee raise',6,'No swinging · floor reverse crunch if grip fades'], lat:['Dumbbell lateral raise',12], hammer:['Hammer curl',10], tri:['Cable rope pressdown',12], hk:['Half-kneeling dumbbell press',8,'Each side'], hardrow:['Rowing ergometer',45,'Strong leg drive · controlled return','sec'], kb:['Single-arm kettlebell clean',5,'Each side · technique first, light kettlebell'], 

 p:['Pull-up',3,'3–5 strict · 2 in reserve'],n:['Neutral-grip pull-up',3,'Full extension · quiet legs'],b:['Dumbbell bench press',8,'Reference 40–50 lb each · 2 reps in reserve'],i:['Incline dumbbell press',8],f:['Dumbbell floor press',8],u:['Push-up',10],r:['Chest-supported dumbbell row',10,'Pause at ribs'],o:['One-arm dumbbell row',8,'Each side'],c:['Seated cable row',10],x:['Face pull',12],l:['Single-arm landmine press',8,'Each side'],h:['Half-kneeling dumbbell press',8,'Each side'],
 pass:['Medicine ball chest pass',5,'Light ball · throwing wall'],slam:['Medicine ball slam',5,'Non-bouncing ball'],throw:['Medicine ball rotational throw',4,'Each side · clear throwing wall'],
 a:['Pallof press',10,'Each side · 2 s pause'],ch:['Cable wood chop',8,'Each side'],d:['Dead bug',8,'Each side'],dog:['Bird dog',6,'Each side'],pl:['Front plank',30,'Ribs down','sec'],sp:['Side plank',20,'Each side','sec'],
 g:['Goblet squat',8,'3 s down · controlled depth'],s:['Bulgarian split squat',6,'Each side'],rev:['Reverse lunge',8,'Each side'],step:['Step-up',8,'Each side · low box'],down:['Controlled step-down',6,'Each side'],curl:['Seated leg curl',10],bridge:['Single-leg bridge',8,'Each side'],hinge:['Dumbbell Romanian deadlift',8,'Short comfortable range'],trap:['Trap-bar deadlift',5,'High handles · moderate'],calf:['Single-leg calf raise',10,'Each side'],thrust:['Hip thrust',10],
 jump:['Broad jump',3,'Full reset · substitute step-ups if tired'],bound:['Lateral bound',3,'Each side · balance 2 s or step and hold'],shuffle:['Lateral shuffle',15,'3 steps each way · brake softly','sec'],tap:['Lateral box step-over',12,'Total · low step'],swing:['Kettlebell swing',10,'Reference 30 lb · hip snap · stop if back takes over'],
 sled:['Sled push',15,'Light · short quick steps','m'],drag:['Sled pull',15,'Steady backward steps','m'],bag:['Sandbag bear-hug carry',20,'Even steps','m'],suit:['Suitcase carry',18,'Each side · reference 40–45 lb if secure · stop before grip slips','m'],farm:['Farmer carry',20,'Moderate · tall posture','m'],ropes:['Battle ropes',20,'Alternating waves','sec'],bike:['Easy bike',40,'Smooth cadence','sec'],row:['Rowing ergometer',40,'Strong drive · slow return','sec'],
 hips:['90/90 hip transitions',6,'Each side'],air:['Supported hip airplane',4,'Each side'],ank:['Ankle dorsiflexion rocks',8,'Each side'],bal:['Single-leg balance',20,'Each side','sec'],march:['Fast march',25,'Opposite arm and knee','sec'],rot:['Thoracic open book',6,'Each side'],wall:['Wall slide',8],tib:['Tibialis raise',10],band:['Band pull-apart',12]
};
// role, focus, coaching, three blocks (rounds/rest/movements).
const days={
 '12-28':['legs','Lower strength + runner capacity','Controlled loads · RPE 7–8 on strength · Keep the first round smooth · Stop painful movements','3 90 legpress hinge','3 60 rev soleus a','3 60 tap hardrow d'],
 '12-30':['skill','Running speed + athletic trunk','Run first · Build trunk and lower-leg endurance · No extra hard finisher','3 60 down bal','3 60 ch knee pl','3 60 tib soleus dog'],
 '12-31':['push','Upper press + pulling endurance','Full range · Leave two reps in reserve · Grip work after pull-ups','4 90 b r','3 75 n hk tri','3 60 row lat a'],
 '01-01':['legs','Lower athletic strength + carries','Controlled hinge · Stop before form slips · Move briskly through C','3 90 s thrust','3 75 step curl calf','3 60 swing suit pl'],
 '01-04':['legs','Unilateral strength + core','Repeatable loads · Run separately · Leave two reps in reserve','3 90 s hinge','3 60 legpress soleus ch','3 60 march tap d'],

 '01-05':['push','Press strength + trunk','Record strict reps and bench load per hand · Leave two reps','3 90 n b','3 75 r l a','3 60 ropes u pl'],
 '01-06':['skill','Short pickups + trunk stability','Run first · Light leg accessories · Keep breathing steady','3 60 air down','3 60 knee a tib','3 60 soleus sp d'],
 '01-07':['pull','Pull volume + landmine','Match neutral reps across sets · Bear hug after pulling','3 90 n l','3 75 f c ch','2 60 bag sp'],
 '01-08':['field','Acceleration + hinge','Jump before fatigue · Stick each landing · No max distance','3 90 jump s','3 75 curl thrust calf','3 75 drag swing sp'],
 '01-11':['legs','Split stance + drag','Weaker leg first · Match clean reps · Run separately','3 120 s','3 75 hinge step a','3 60 drag soleus march'],
 '01-12':['push','Chest pass + pull-ups','Reset between throws · Compare strict sets with Dec 27','3 90 pass p','3 75 i c ch','3 60 ropes u d'],
 '01-13':['skill','Hip control + running mechanics','After tempo · Control rotation · Easy effort','2 30 hips air','2 30 ank march','2 30 pl d'],
 '01-14':['pull','Pull strength + ropes','Pull-ups before ropes · Compare bench with Jan 5','3 90 p b','3 75 o h x','3 60 ropes hammer pl'],
 '01-15':['field','Change of direction','Balance before speed · Step instead of bounding if tired','3 90 shuffle bound','3 75 rev curl thrust','3 60 bag calf a'],
 '01-18':['field','Lateral power + carries','Stick each landing before moving · Keep the jog light','3 90 bound','3 75 step curl thrust','3 60 sled suit calf'],
 '01-19':['pull','Strict reps + loaded carry','Compare four sets with Dec 29 · Stop before grip breaks','4 90 p i','3 75 o x u','2 60 farm d'],
 '01-20':['skill','Ankle range + balance','After the ladder · Steady ankles · No finisher','2 30 ank tib','2 30 bal march','2 30 sp dog'],
 '01-21':['push','Rotational power + press','Match left and right · Skip optional jog if tired','3 90 throw n','3 75 b l r','3 60 slam tri sp'],
 '01-22':['legs','Trap-bar strength + carry','High handles · Skip A if back feels off · No grinding','3 120 trap','3 75 g curl down','3 60 bag calf sp'],
 '01-25':['legs','Tempo legs + balance','3 s descent · Short pain-free range · No load increases','2 90 rev','2 60 thrust curl down','2 60 bike soleus d'],
 '01-26':['pull','Paused pulls + trunk','Pause at the top · No max set · Easy carry','2 90 p u','2 60 r h band','1 60 suit dog'],
 '01-27':['skill','Mobility + gait reset','Quiet steps · Compare left and right','2 30 rot wall','2 30 air ank','1 30 march sp'],
 '01-28':['push','Floor press + rotation','Smooth reps · Leave three in reserve','2 90 n f','2 60 c h ch','1 60 bike pl'],
 '01-29':['field','Deceleration + stability','Low step · Pause before reversing · Save legs for Saturday','2 75 shuffle down','2 60 g curl bridge','2 60 bike calf tap']
};
// Replace only Block C. Fixed quality rounds, not additional work or a race.
const wods={
 '12-28':['Step + row', '8 min cap · RPE 6 · no jumps; use a low box', '3 45 stepLow hardrow d'],
 '12-31':['Row + press', '9 min cap · RPE 6–7 · smooth push-ups, no failure', '3 45 row u lat'],
 '01-04':['Bike + carry', '8 min cap · RPE 6 · easy run remains easy; drop round 3 if legs are heavy', '3 45 bike suit d'],
 '01-07':['Sandbag + step-ups', '10 min cap · RPE 6 · set bag down before step-ups; skip optional jog if legs are heavy', '3 60 bagLight stepLow sp'],
 '01-12':['Helen · modified', '7 min cap · RPE 6 · row replaces benchmark run; no racing before tomorrow’s speed work', '2 60 rowEasy swingEasy pullEasy'],
 '01-15':['Carry + lateral control', '9 min cap · RPE 6–7 · no jumping; save legs for tomorrow’s run', '3 60 bagLight tap calf'],
 '01-18':['Sled + carry', '9 min cap · RPE 6 · light sled; stop if recovery jog would suffer', '3 60 sled suit calf'],
 '01-21':['Cindy · modified', '8 min cap · RPE 6 · fixed rounds, not AMRAP; skip optional jog if tired', '2 60 pullEasy pushEasy airSquat'],
 '01-28':['Easy reset', '5 min cap · RPE 4–5 · deload; no load increases', '2 60 bikeEasy plankEasy']
};
export function planned(date){
 if(date<'2026-12-28'||date>'2027-01-31')return;
 const spec=days[key(date)];if(!spec)return;
 const [role,name,coach,...parts]=spec;
 const wod=wods[key(date)];
 if(wod)parts[2]=wod[2];
 const list=parts.flatMap((part,index)=>{
  const [n,rest,...ids]=part.split(' '),letter='ABC'[index];
  return ids.map((id,i)=>{
   let [exercise,target,tip='',unit='reps']=moves[id];
   if(date>='2027-01-05'&&date<'2027-01-25'){
    if(id==='b')tip='Reference 55–65 lb per hand · 1–3 good reps in reserve';
    if(id==='r')tip='Reference 40–50 lb per hand · pause at ribs; keep grip secure';
    if(id==='h'||id==='hk')tip='Each side · reference 30–35 lb · no leaning';
    if(id==='n'){target=4;tip='4–5 strict if fresh · leave two in reserve';}
   }
   return [exercise,+n,target,0,(wod&&letter==='C'&&i===0?'WOD · '+wod[0]+' | '+wod[1]+' | ':'')+tip,letter+(ids.length>1?i+1:''),ids.length>1?letter:null,+rest,unit];
  });
 });
 return {name,coach,role,moves:list,kind:'lift',focus:['legs','field'].includes(role)?'lower':'upper',gym:date<'2027-01-05'?'Planet Fitness':'WARR'};
}
export const recovery={
 '01-03':['Shoulders + trunk','wall rot dog'], '01-10':['Calves + balance','tib bal ank'], '01-17':['Hips + lateral control','hips bridge air'], '01-24':['Upper back + shoulders','rot wall band'], '01-31':['Reset + month review','rot hips ank']
};
export function resetFor(d){
 const r=d>='2026-12-27'&&d<='2027-01-31'&&recovery[key(d)];
 if(!r)return;
 return [r[0],[['Easy walk','5–10 min'],...r[1].split(' ').map(id=>{const [name,n,tip,unit]=moves[id];return [name,n+(unit==='sec'?' s':' reps')+(tip==='Each side'?' / side':'')];})]];
}
// Prep v3 is chosen by the scheduled session date, not the day the log is reopened.
 // Version 2 logs retain their original checklist and index meanings.
const prepCycles={
 push:[
  {warm:[['Scapular push-up','8 reps'],['Thread the needle','6 / side'],['Light ramp-up sets','2 sets']],cool:['Doorway chest stretch','Overhead triceps stretch','Supported lat stretch']},
  {warm:[['Kettlebell halo','5 / direction · very light'],['Wall slide','8 reps'],['Light ramp-up sets','2 sets']],cool:['Cross-body shoulder stretch','Doorway chest stretch','Wrist flexor stretch']},
  {warm:[['Band pull-apart','12 reps'],['Wrist rocks','8 gentle reps'],['Light ramp-up sets','2 sets']],cool:['Overhead triceps stretch','Supported lat stretch','Thoracic open book']}
 ],
 pull:[
  {warm:[['Scapular pull-up','5 controlled reps · feet supported if needed'],['Wrist rocks','8 gentle reps'],['Light ramp-up sets','2 sets']],cool:['Supported lat stretch','Wrist flexor stretch','Cross-body shoulder stretch']},
  {warm:[['Band pull-apart','12 reps'],['Thread the needle','6 / side'],['Light ramp-up sets','2 sets']],cool:['Doorway chest stretch','Supported lat stretch','Thoracic open book']},
  {warm:[['Wall slide','8 reps'],['Scapular pull-up','5 easy reps'],['Light ramp-up sets','2 sets']],cool:['Wrist flexor stretch','Cross-body shoulder stretch','Overhead triceps stretch']}
 ],
 legs:[
  {warm:[['Ankle dorsiflexion rocks','8 / side'],['Glute bridge','10 reps'],['Light ramp-up sets','2 sets']],cool:['Hip flexor stretch','Bent-knee calf stretch','Supine figure-four stretch']},
  {warm:[['90/90 hip transitions','6 / side'],['Supported split squat','6 / side'],['Light ramp-up sets','2 sets']],cool:['Supported quad stretch','Supported hamstring stretch','Straight-knee calf stretch']},
  {warm:[['Band lateral walk','8 steps / direction'],['Tibialis raise','10 reps'],['Light ramp-up sets','2 sets']],cool:['Seated butterfly stretch','Hip flexor stretch','Bent-knee calf stretch']}
 ],
 field:[
  {warm:[['Supported hip airplane','4 / side'],['Ankle dorsiflexion rocks','8 / side'],['Light ramp-up sets','2 sets']],cool:['Straight-knee calf stretch','Supported quad stretch','Supine figure-four stretch']},
  {warm:[['Single-leg balance','20 s / side'],['Band lateral walk','8 steps / direction'],['Light ramp-up sets','2 sets']],cool:['Bent-knee calf stretch','Hip flexor stretch','Supported hamstring stretch']},
  {warm:[['Controlled step-down','5 / side'],['Glute bridge','8 reps'],['Light ramp-up sets','2 sets']],cool:['Supported quad stretch','Seated butterfly stretch','Straight-knee calf stretch']}
 ],
 skill:[
  {warm:[['Cat-cow','6 slow reps'],['Bird dog','6 / side'],['Ankle dorsiflexion rocks','8 / side']],cool:['Bent-knee calf stretch','Thoracic open book','Hip flexor stretch']},
  {warm:[['90/90 hip transitions','6 / side'],['Tibialis raise','10 reps'],['Dead bug','6 / side']],cool:['Supine figure-four stretch','Straight-knee calf stretch','Supported hamstring stretch']},
  {warm:[['Supported hip airplane','4 / side'],['Single-leg balance','20 s / side'],['Thread the needle','6 / side']],cool:['Hip flexor stretch','Bent-knee calf stretch','Thoracic open book']}
 ],
 full:[
  {warm:[['Ankle dorsiflexion rocks','8 / side'],['Scapular push-up','8 reps'],['Light ramp-up sets','2 sets']],cool:['Hip flexor stretch','Doorway chest stretch','Supported lat stretch']},
  {warm:[['Glute bridge','8 reps'],['Wall slide','8 reps'],['Light ramp-up sets','2 sets']],cool:['Supported quad stretch','Cross-body shoulder stretch','Bent-knee calf stretch']},
  {warm:[['90/90 hip transitions','6 / side'],['Band pull-apart','12 reps'],['Light ramp-up sets','2 sets']],cool:['Supine figure-four stretch','Supported lat stretch','Straight-knee calf stretch']}
 ]
};
const coolDose=n=>n==='Thoracic open book'?'6 slow reps / side':'20–30 s / side';
export function prep(l){
 const role=l.role||(/lower/i.test(l.session)?'legs':/pull/i.test(l.session)?'pull':'push');
 const lower=['legs','field','skill'].includes(role);
 if(Number(l.prepVersion)>=3){
  const day=l.sourceDate||l.date||'2027-01-01',idx=Math.floor(Date.parse(day+'T12:00:00Z')/86400000);
  const cycle=Number.isFinite(idx)?((idx+Math.floor(idx/7))%3+3)%3:0;
  const picked=(prepCycles[role]||prepCycles.full)[cycle];
  return {warmup:[[lower?'Easy walk':'Easy bike','3–5 min'],...picked.warm],cooldown:picked.cool.map(n=>[n,coolDose(n)])};
 }
 const seq={push:['wall','rot'],pull:['band','wall'],legs:['ank','hips'],field:['air','march','ank'],skill:['rot','hips'],full:['ank','wall','march']}[role]||['wall','rot'];
 const holds=lower?role==='field'?['Straight-knee calf stretch','Supported quad stretch','Hip flexor stretch']:['Hip flexor stretch','Supported hamstring stretch','Supine figure-four stretch']:role==='pull'?['Supported lat stretch','Cross-body shoulder stretch','Doorway chest stretch']:['Doorway chest stretch','Overhead triceps stretch','Cross-body shoulder stretch'];
 return {warmup:[[lower?'Easy walk':'Easy bike','3–5 min'],...seq.map(id=>{let [name,n,tip,unit]=moves[id];return [name,n+(unit==='sec'?' s':' reps')+(tip==='Each side'?' / side':'')]}),...(role==='skill'?[]:[['Light ramp-up sets','2 sets']])],cooldown:holds.map(n=>[n,'20–30 s / side'])};
}
export const order=d=>['2026-12-30','2027-01-06','2027-01-13','2027-01-20'].includes(d)?'Run first · Mobility after':d==='2027-01-21'?'Upper first · Optional jog only if fresh':d==='2027-01-07'?'Run first · Upper later':'Strength first · Separate run if possible · Skip if form fades';
const easy=(m,cue)=>[m*60,cue+' · RPE 3–4'];
const reps=(times,rest,cue)=>times.flatMap((s,i)=>[[s,(i+1)+'/'+times.length+' · '+cue],[rest,'Walk or jog · Full sentences','RECOVERY']]);
const repeat=(n,s,r,c)=>reps(Array(n).fill(s),r,c);
const cadence=()=>[easy(4,'Natural rhythm'),...repeat(3,20,40,'Quick light feet · RPE 4'),easy(3,'Stay quiet')];
const runs={
 '12-29':['Cadence checks','Short steps under hips. Note breathing and distance for the January recheck.',cadence()],
 '12-30':['Intervals · 6 × 30 seconds','Run before gym. Smooth pickups, not sprints. Stop faster work if form fades.',repeat(6,30,90,'Smooth pickup · RPE 6'),8,5],
 '01-02':['Endurance · run/walk foundation','Walk deliberately between jogs; finish as relaxed as you start.',repeat(4,240,60,'Conversational jog · RPE 3–4')],
 '01-04':['Easy + strides · 4 × 15 seconds','Conversational running. Only add the relaxed strides if the legs feel fresh.',[easy(7,'Steady jog'),...repeat(4,15,75,'Relaxed stride · RPE 5')]],
 '01-06':['Intervals · 5 × 1 minute','Run before gym. Aim for repeatable controlled effort rather than a pace record.',repeat(5,60,120,'Controlled pickup · RPE 6'),8,5],
 '01-07':['Optional recovery jog · form check','Skip if the previous run left any heaviness. Keep it conversational.',[easy(5,'Loose stride')]],
 '01-09':['Endurance · steady 20 minutes','Easy aerobic time. Take walk breaks if needed; avoid chasing pace.',[easy(10,'Patient opening'),easy(10,'Even rhythm')]],
 '01-11':['Easy · 3 × 4 minutes','Reset posture during each walk break; keep both breathing and footfalls relaxed.',repeat(3,240,60,'Conversational jog · RPE 3–4')],
 '01-13':['Tempo introduction · 2 × 4 minutes','Run before mobility. Comfortably strong, not race pace. Make both work blocks easy if legs feel heavy.',repeat(2,240,120,'Controlled tempo · RPE 5–6'),10,8],
 '01-16':['Endurance · 2 × 9 minutes','Keep an even conversational rhythm; one brief walk reset. Shorten if discomfort builds.',[easy(9,'Easy endurance'),[120,'Walk tall','RECOVERY'],easy(9,'Match effort')]],
 '01-18':['Recovery waves · 5 × 2 minutes','Easy only after lateral work; walk instead if legs are heavy.',repeat(5,120,60,'Light jog · RPE 3')],
 '01-20':['Intervals · 1–2–3–2–1 ladder','Run first; manage the longest pickup and finish smoothly. Walk the recoveries if needed.',reps([60,120,180,120,60],120,'Even effort · RPE 6'),9,5],
 '01-21':['Optional recovery jog','Skip unless fresh after the ladder.',[easy(5,'Loose stride')]],
 '01-23':['Endurance · controlled progression','Finish slightly stronger only if relaxed and still able to speak. Otherwise stay easy.',[easy(10,'Patient start'),easy(7,'Steady rhythm'),[300,'Controlled finish · RPE 5']]],
 '01-25':['Deload · easy turnover','Keep this intentionally low effort. Walk as needed.',[easy(5,'Low shoulders'),easy(5,'Quiet landing')]],
 '01-27':['Technique · cadence recheck','Compare the opening sequence with December 29 at the same effort, not maximum pace.',[...cadence(),easy(5,'Relax and note effort')]],
 '01-30':['Endurance · out and back','Turn at the walk cue. Compare return distance without racing.',[easy(7,'Out'),[60,'Walk · turn around','RECOVERY'],easy(7,'Return')]]
};
export function road(d){
 const spec=runs[key(d)];if(!spec)return null;
 const [title,note,work,pre=5,post=5]=spec;
 const steps=[[pre*60,'Walk to jog · Relax shoulders','WARMUP'],...work,[post*60,'Jog to walk · Let breathing settle','COOLDOWN']].map(([durationValue,description,intensity='INTERVAL'])=>({durationType:'TIME',durationValue,description,intensity}));
 return {info:[title,steps.reduce((a,b)=>a+b.durationValue,0)/60,note,'hybrid-'+d],workoutName:title,steps};
}



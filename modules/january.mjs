// Explicit sessions through January 31. Dates are local calendar days.
export const key=d=>d.slice(5);
const moves={
 p:['Pull-up',3,'3–5 strict · 2 in reserve'],n:['Neutral-grip pull-up',3,'Full extension · quiet legs'],b:['Dumbbell bench press',8,'2 reps in reserve'],i:['Incline dumbbell press',8],f:['Dumbbell floor press',8],u:['Push-up',10],r:['Chest-supported dumbbell row',10,'Pause at ribs'],o:['One-arm dumbbell row',8,'Each side'],c:['Seated cable row',10],x:['Face pull',12],l:['Single-arm landmine press',8,'Each side'],h:['Half-kneeling dumbbell press',8,'Each side'],
 pass:['Medicine ball chest pass',5,'Light ball · throwing wall'],slam:['Medicine ball slam',5,'Non-bouncing ball'],throw:['Medicine ball rotational throw',4,'Each side · clear throwing wall'],
 a:['Pallof press',10,'Each side · 2 s pause'],ch:['Cable wood chop',8,'Each side'],d:['Dead bug',8,'Each side'],dog:['Bird dog',6,'Each side'],pl:['Front plank',30,'Ribs down','sec'],sp:['Side plank',20,'Each side','sec'],
 g:['Goblet squat',8,'3 s down · controlled depth'],s:['Bulgarian split squat',6,'Each side'],rev:['Reverse lunge',8,'Each side'],step:['Step-up',8,'Each side · low box'],down:['Controlled step-down',6,'Each side'],curl:['Seated leg curl',10],bridge:['Single-leg bridge',8,'Each side'],hinge:['Dumbbell Romanian deadlift',8,'Short comfortable range'],trap:['Trap-bar deadlift',5,'High handles · moderate'],calf:['Single-leg calf raise',10,'Each side'],thrust:['Hip thrust',10],
 jump:['Broad jump',3,'Full reset · substitute step-ups if tired'],bound:['Lateral bound',3,'Each side · balance 2 s or step and hold'],shuffle:['Lateral shuffle',15,'3 steps each way · brake softly','sec'],tap:['Lateral box step-over',12,'Total · low step'],swing:['Kettlebell swing',10,'Hip snap · stop if back takes over'],
 sled:['Sled push',15,'Light · short quick steps','m'],drag:['Sled pull',15,'Steady backward steps','m'],bag:['Sandbag bear-hug carry',20,'Even steps','m'],suit:['Suitcase carry',18,'Each side · stop before grip slips','m'],farm:['Farmer carry',20,'Moderate · tall posture','m'],ropes:['Battle ropes',20,'Alternating waves','sec'],bike:['Easy bike',40,'Smooth cadence','sec'],row:['Rowing ergometer',40,'Strong drive · slow return','sec'],
 hips:['90/90 hip transitions',6,'Each side'],air:['Supported hip airplane',4,'Each side'],ank:['Ankle dorsiflexion rocks',8,'Each side'],bal:['Single-leg balance',20,'Each side','sec'],march:['Fast march',25,'Opposite arm and knee','sec'],rot:['Thoracic open book',6,'Each side'],wall:['Wall slide',8],tib:['Tibialis raise',10],band:['Band pull-apart',12]
};
// role, focus, coaching, three blocks (rounds/rest/movements).
const days={
 '12-30':['legs','Squat mechanics + single-leg control','3 s descent · Stop before your torso folds','2 90 g down','2 60 curl rev d','2 60 tap bike'],
 '01-01':['full','Full-body conditioning','Effort 6–7 · Smooth transitions · Carries last','3 90 p f','3 60 step c ch','3 60 row suit pl'],
 '01-05':['push','Press strength + trunk','Record strict reps and bench load per hand · Leave two reps','3 90 n b','3 75 r l a','2 60 ropes u pl'],
 '01-06':['legs','Squat control + sled','Pause at a stable depth · Light sled before adding plates','3 120 g','3 75 rev curl d','2 60 sled calf'],
 '01-07':['pull','Pull volume + landmine','Match neutral reps across sets · Bear hug after pulling','3 90 n l','3 75 f c ch','2 60 bag sp'],
 '01-08':['field','Acceleration + hinge','Jump before fatigue · Stick each landing · No max distance','3 90 jump','3 75 s curl sp','2 75 drag swing'],
 '01-11':['legs','Split stance + drag','Weaker leg first · Match clean reps · Run separately','3 120 s','3 75 hinge step a','3 60 drag march'],
 '01-12':['push','Chest pass + pull-ups','Reset between throws · Compare strict sets with Dec 27','3 90 pass p','3 75 i c ch','3 60 ropes u d'],
 '01-13':['skill','Hip control + running mechanics','After pickups · Control rotation · Easy effort','2 30 hips air','2 30 ank march','2 30 pl d'],
 '01-14':['pull','Pull strength + ropes','Pull-ups before ropes · Compare bench with Jan 5','3 90 p b','3 75 o h x','3 60 ropes pl'],
 '01-15':['field','Change of direction','Balance before speed · Step instead of bounding if tired','3 90 shuffle bound','3 75 rev thrust a','2 60 bag tap'],
 '01-18':['field','Lateral power + carries','Stick each landing before moving · Keep the jog light','3 90 bound','3 75 step bridge ch','3 60 sled suit'],
 '01-19':['pull','Strict reps + loaded carry','Compare four sets with Dec 29 · Stop before grip breaks','4 90 p i','3 75 o x u','2 60 farm d'],
 '01-20':['skill','Ankle range + balance','After the ladder · Steady ankles · No finisher','2 30 ank tib','2 30 bal march','2 30 sp dog'],
 '01-21':['push','Rotational power + press','Match left and right · Skip optional jog if tired','3 90 throw n','3 75 b l r','2 60 slam sp'],
 '01-22':['legs','Trap-bar strength + carry','High handles · Skip A if back feels off · No grinding','3 120 trap','3 75 g down sp','2 60 bag calf'],
 '01-25':['legs','Tempo legs + balance','3 s descent · Short pain-free range · No load increases','2 90 rev','2 60 thrust down d','1 60 bike bal'],
 '01-26':['pull','Paused pulls + trunk','Pause at the top · No max set · Easy carry','2 90 p u','2 60 r h band','1 60 suit dog'],
 '01-27':['skill','Mobility + gait reset','Quiet steps · Compare left and right','2 30 rot wall','2 30 air ank','1 30 march sp'],
 '01-28':['push','Floor press + rotation','Smooth reps · Leave three in reserve','2 90 n f','2 60 c h ch','1 60 bike pl'],
 '01-29':['field','Deceleration + stability','Low step · Pause before reversing · Save legs for Saturday','2 75 shuffle down','2 60 g bridge calf','1 60 bike tap']
};
export function planned(date){
 if(date<'2026-12-30'||date>'2027-01-31')return;
 const spec=days[key(date)];if(!spec)return;
 const [role,name,coach,...parts]=spec;
 const list=parts.flatMap((part,index)=>{
  const [n,rest,...ids]=part.split(' '),letter='ABC'[index];
  return ids.map((id,i)=>{
   const [exercise,target,tip='',unit='reps']=moves[id];
   return [exercise,+n,target,0,tip,letter+(ids.length>1?i+1:''),ids.length>1?letter:null,+rest,unit];
  });
 });
 return {name,coach,role,moves:list,kind:'lift',focus:['legs','field'].includes(role)?'lower':'upper',gym:date<'2027-01-05'?'Planet Fitness':'WARR'};
}
export const recovery={
 '12-28':['Optional reset','wall rot'], '12-31':['Hip rotation + ankle control','hips ank air'], '01-03':['Shoulders + trunk','wall rot dog'], '01-04':['Travel reset','ank rot march'], '01-10':['Calves + balance','tib bal ank'], '01-17':['Hips + lateral control','hips bridge air'], '01-24':['Upper back + shoulders','rot wall band'], '01-31':['Reset + month review','rot hips ank']
};
export function resetFor(d){
 const r=d>='2026-12-27'&&d<='2027-01-31'&&recovery[key(d)];
 if(!r)return;
 return [r[0],[['Easy walk','5–10 min'],...r[1].split(' ').map(id=>{const [name,n,tip,unit]=moves[id];return [name,n+(unit==='sec'?' s':' reps')+(tip==='Each side'?' / side':'')];})]];
}
export function prep(l){
 const role=l.role||(/lower/i.test(l.session)?'legs':/pull/i.test(l.session)?'pull':'push');
 const lower=['legs','field','skill'].includes(role);
 const seq={push:['wall','rot'],pull:['band','wall'],legs:['ank','hips'],field:['air','march','ank'],skill:['rot','hips'],full:['ank','wall','march']}[role]||['wall','rot'];
 const holds=lower?role==='field'?['Straight-knee calf stretch','Supported quad stretch','Hip flexor stretch']:['Hip flexor stretch','Supported hamstring stretch','Supine figure-four stretch']:role==='pull'?['Supported lat stretch','Cross-body shoulder stretch','Doorway chest stretch']:['Doorway chest stretch','Overhead triceps stretch','Cross-body shoulder stretch'];
 return {warmup:[[lower?'Easy walk':'Easy bike','3–5 min'],...seq.map(id=>{let [name,n,tip,unit]=moves[id];return [name,n+(unit==='sec'?' s':' reps')+(tip==='Each side'?' / side':'')]}),...(role==='skill'?[]:[['Light ramp-up sets','2 sets']])],cooldown:holds.map(n=>[n,'20–30 s / side'])};
}
export const order=d=>['2027-01-13','2027-01-20'].includes(d)?'Run first · Mobility after':d==='2027-01-21'?'Upper first · Optional jog only if fresh':d==='2027-01-07'?'Run first · Upper later':'Strength first · Separate run if possible · Skip if form fades';
const easy=(m,cue)=>[m*60,cue+' · RPE 3–4'];
const reps=(times,rest,cue)=>times.flatMap((s,i)=>[[s,(i+1)+'/'+times.length+' · '+cue],[rest,'Walk or jog · Full sentences','RECOVERY']]);
const repeat=(n,s,r,c)=>reps(Array(n).fill(s),r,c);
const cadence=()=>[easy(4,'Natural rhythm'),...repeat(3,20,40,'Quick light feet · RPE 4'),easy(3,'Stay quiet')];
const runs={
 '12-29':['Cadence checks','Short steps under hips. Note breathing and distance for the January recheck.',cadence()],
 '01-02':['Run / walk durability','Walk on schedule. Keep the final jog as relaxed as the first.',repeat(3,240,60,'Conversational jog · RPE 3–4')],
 '01-05':['Breathing reset','If you cannot speak comfortably, shorten the next jog.',[easy(4,'Relax shoulders'),[60,'Breathing reset','RECOVERY'],easy(5,'Light footfalls')]],
 '01-07':['Turnover · 4 × 15 sec','Flat ground. Build gradually, float and ease off. Skip strides on heavy legs.',[easy(4,'Settle in'),...repeat(4,15,75,'Relaxed stride · RPE 5')]],
 '01-09':['Steady finish','Keep the opening easy. Hold pace if talking gets difficult.',[easy(10,'Conversational'),[300,'Smooth finish · RPE 4–5']]],
 '01-11':['Rhythm blocks','Walk before form breaks. Repeat the same effort after each break.',repeat(3,240,60,'Even rhythm · RPE 3–4')],
 '01-13':['Speed · 4 × 1 minute','Match all four reps. No sprinting. Heavy legs or breathing still hard after recovery? Walk, then finish easy.',repeat(4,60,120,'Controlled pickup · RPE 6'),10,8],
 '01-16':['Broken endurance','Use the walk to reset posture. Compare distance at the same effort.',[easy(9,'Light landing'),[120,'Walk tall','RECOVERY'],easy(9,'Match effort')]],
 '01-18':['Recovery waves','After lateral work, keep footfalls quiet. Walk the jog segments if heavy.',repeat(5,120,60,'Light jog · RPE 3')],
 '01-20':['Speed ladder · 1–2–3–2–1','Ease into the longest rep. Finish smooth. If breathing stays high, walk and finish easy.',reps([60,120,180,120,60],120,'Even effort · RPE 6'),9,5],
 '01-21':['Optional recovery jog','Only with fresh legs. Skip if the ladder left any heaviness.',[easy(5,'Loose stride')]],
 '01-23':['Aerobic progression','Lift effort only if your legs feel springy and you can still talk.',[easy(10,'Patient start'),easy(7,'Steady rhythm'),[300,'Controlled finish · RPE 5']]],
 '01-25':['Deload · easy turnover','Relax your hands. Walk as soon as breathing strains.',[easy(5,'Low shoulders'),easy(5,'Quiet landing')]],
 '01-27':['Cadence recheck','Compare the opening sequence with December 29 at the same effort.',[...cadence(),easy(5,'Relax and note effort')]],
 '01-30':['Out and back','Turn at the walk cue. Compare return distance without racing.',[easy(7,'Out'),[60,'Walk · turn around','RECOVERY'],easy(7,'Return')]]
};
export function road(d){
 const spec=runs[key(d)];if(!spec)return null;
 const [title,note,work,pre=5,post=5]=spec;
 const steps=[[pre*60,'Walk to jog · Relax shoulders','WARMUP'],...work,[post*60,'Jog to walk · Let breathing settle','COOLDOWN']].map(([durationValue,description,intensity='INTERVAL'])=>({durationType:'TIME',durationValue,description,intensity}));
 return {info:[title,steps.reduce((a,b)=>a+b.durationValue,0)/60,note,'hybrid-'+d],workoutName:title,steps};
}

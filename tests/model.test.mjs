import test from 'node:test';import assert from 'node:assert/strict';
import {fresh,normalize,validateData,mergeData,resolveConflict,TrainingStore,KEY} from '../modules/store.mjs';
import {localDate,plus,weekStart,validDate,pace} from '../modules/dates.mjs';
import {scheduleAt,moveSession,logFor,warningsAt,blockPhase,recoveryWeek} from '../modules/schedule.mjs';
import {profile,catalog,measurementFor,mobility} from '../modules/exercises.mjs';
import {weekly,exerciseTrend,suggestion} from '../modules/analytics.mjs';
import {RestTimer} from '../modules/timer.mjs';
import {expandWorkout,planFor,partsFromInputs,workoutStats,validateRunTotals} from '../modules/run-logging.mjs';
import {sessions} from '../program.mjs';
const mem=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
const old=()=>({...fresh(),lifts:[{id:'legacy-lift',date:'2026-10-12',session:'Upper A — Push',finished:true,notes:'Original note',exercises:[{name:'DB bench press',sets:[{weight:40,reps:10,done:true},{weight:40,reps:8,done:true}]}]}],runs:[{id:'legacy-run',date:'2026-10-12',distance:3.1,minutes:35,seconds:15,avgHR:148,notes:'Easy run'}],moves:{lift:{},run:{'2026-10-15':'2026-10-16'}}});
test('PPLPP preserves started logs and gives the next full week a three-day base plus A/B extras',()=>{const d=old(),before=structuredClone(d);d.lifts.push({id:'draft-thu',planId:'lift:2026-10-15',date:'2026-10-15',session:'Existing customized draft',finished:false,exercises:[{name:'Saved press',target:7,sets:[{weight:25,reps:7,done:true}]}]});assert.equal(scheduleAt(d,'lift','2026-10-15')[0].info.name,'Existing customized draft');assert.deepEqual(d.lifts[0],before.lifts[0]);assert.deepEqual(d.runs,before.runs);assert.match(scheduleAt(d,'lift','2026-10-19')[0].info.name,/Push A/);assert.match(scheduleAt(d,'lift','2026-10-20')[0].info.name,/Pull A/);assert.match(scheduleAt(d,'lift','2026-10-21')[0].info.name,/Legs/);assert.match(scheduleAt(d,'lift','2026-10-22')[0].info.name,/Push B/);assert.equal(scheduleAt(d,'lift','2026-10-23').length,0);assert.equal(scheduleAt(d,'lift','2026-10-24').length,0);assert.equal(sessions[2].moves[0][0],'Pull-up');assert.equal(sessions[5].moves[0][0],'Pull-up');const same=sessions[2].moves.map(m=>m[0]).filter(n=>sessions[5].moves.some(m=>m[0]===n));assert.deepEqual(same,['Pull-up']);assert.equal(sessions[1].moves.some(m=>sessions[4].moves.some(n=>m[0]===n[0])),false);});
test('corrected 200m run stays on October 14 and explicit manual moves still override it',()=>{const d=fresh(),run=scheduleAt(d,'run','2026-10-14')[0];assert.equal(run.id,'kb95rh8M92eXwkFEhocRGT');assert.equal(run.source,'2026-10-15');assert.equal(scheduleAt(d,'run','2026-10-15').length,0);moveSession(d,run,'2026-10-15');assert.equal(scheduleAt(d,'run','2026-10-15')[0].id,run.id);assert.equal(scheduleAt(d,'run','2026-10-14').length,0);});
test('six of eight reps produce work-only results without inventing recovery or session totals',()=>{const id='kb95rh8M92eXwkFEhocRGT',steps=expandWorkout(planFor(id)),work=steps.filter(s=>s.intensity==='INTERVAL');assert.equal(work.length,8);assert.equal(steps.filter(s=>s.intensity==='RECOVERY').length,8);assert.ok(steps.filter(s=>s.intensity==='RECOVERY').every(s=>s.durationValue===75));const rows=[61,57,52,55,52,56].map((t,i)=>({key:work[i].key,time:String(t),distance:''})),w=partsFromInputs(id,rows),stat=workoutStats(w);assert.equal(stat.complete,6);assert.equal(stat.planned,8);assert.equal(stat.workDistanceMeters,1200);assert.equal(stat.workSeconds,333);assert.equal(stat.averageSeconds,55.5);assert.ok(w.steps.filter(s=>s.intensity==='RECOVERY').every(s=>s.actualSeconds===null));const totals=validateRunTotals('','','0',w);assert.equal(totals.totalsComplete,false);const d=fresh();d.runs.push({id:'reps-only',date:'2026-10-14',...totals,workout:w});validateData(d);assert.equal(weekly(d,'2026-10-14').miles,0);assert.equal(weekly(d,'2026-10-14').runs,1);});
test('mixed drop sets and timed threshold retain exact parts; partial distance is not a full repeat',()=>{const mixed=expandWorkout(planFor('fvtsabDLBrdmhmFaekXTSx')).filter(s=>s.intensity==='INTERVAL');assert.deepEqual(mixed.map(s=>s.durationValue),[400,200,400,200,400,200]);const id='vxUJkv2vKBTi24mGEhvDUt',parts=expandWorkout(planFor(id)),work=parts.filter(s=>s.intensity==='INTERVAL');assert.equal(work.length,3);assert.ok(work.every(s=>s.durationValue===300));assert.ok(parts.filter(s=>s.intensity==='RECOVERY').every(s=>s.durationValue===120));const speed='kb95rh8M92eXwkFEhocRGT',rep=expandWorkout(planFor(speed)).find(s=>s.intensity==='INTERVAL'),partial=partsFromInputs(speed,[{key:rep.key,time:'0:40',distance:'126'}]);assert.equal(workoutStats(partial).complete,0);assert.equal(workoutStats(partial).workDistanceMeters,126);assert.throws(()=>partsFromInputs(speed,[{key:rep.key,time:'0:75'}]),/below 60/);assert.throws(()=>validateRunTotals('','','0',null),/Enter Garmin/);});
test('structured run correction and backup merge preserve an earlier version',()=>{const d=old(),id='kb95rh8M92eXwkFEhocRGT',rep=expandWorkout(planFor(id)).find(s=>s.intensity==='INTERVAL'),w=partsFromInputs(id,[{key:rep.key,time:'55'}]);d.runs.push({id:'split-record',date:'2026-10-14',distance:2.13,minutes:31,seconds:32,workout:w});const incoming=structuredClone(d);incoming.runs[1].workout.steps.find(s=>s.key===rep.key).actualSeconds=56;const merged=mergeData(d,incoming);assert.equal(merged.conflicts,1);assert.equal(merged.data.runs[1].workout.steps.find(s=>s.key===rep.key).actualSeconds,55);resolveConflict(merged.data,0,true);assert.equal(merged.data.runs[1].workout.steps.find(s=>s.key===rep.key).actualSeconds,56);assert.deepEqual(merged.data.lifts,d.lifts);});
test('legacy schema 2 upgrade is additive and export roundtrip lossless',()=>{const input=old(),s=mem();s.setItem(KEY,JSON.stringify(input));const store=new TrainingStore(s);assert.deepEqual(store.data,input);assert.equal(s.getItem('training-log-pre-v3'),JSON.stringify(input));assert.deepEqual(normalize(JSON.parse(JSON.stringify(store.data))),input);});
test('malformed storage stays untouched and writes are blocked',()=>{const s=mem();s.setItem(KEY,'bad json');const store=new TrainingStore(s);assert.ok(store.blocked);assert.equal(store.save(),false);assert.equal(s.getItem(KEY),'bad json');});
test('deep validation rejects corrupt sets and runs before merge',()=>{const v=old();v.lifts[0].exercises[0].sets[0].weight=-1;assert.throws(()=>validateData(v));assert.throws(()=>validateData({...fresh(),runs:[{date:'2026-10-12',distance:3,minutes:1,seconds:60}]}));});
test('same-id divergent records are retained for explicit resolution',()=>{const a=old(),b=old();b.lifts[0].notes='Remote correction';const result=mergeData(a,b);assert.equal(result.data.lifts[0].notes,'Original note');assert.equal(result.conflicts,1);assert.equal(result.data.conflicts[0].incoming.notes,'Remote correction');resolveConflict(result.data,0,true);assert.equal(result.data.lifts[0].notes,'Remote correction');assert.equal(result.data.audit.length,1);});
test('merging unrelated dates neither duplicates nor drops records',()=>{const a=old(),b=old();b.runs.push({id:'another',date:'2026-10-13',distance:2,minutes:20,seconds:0});const r=mergeData(a,b);assert.equal(r.added,1);assert.equal(r.data.runs.length,2);assert.equal(mergeData(r.data,b).data.runs.length,2);});
test('concurrent tabs cannot silently overwrite local edits',()=>{const s=mem();s.setItem(KEY,JSON.stringify(old()));const one=new TrainingStore(s),two=new TrainingStore(s);one.data.lifts[0].notes='one';one.save();two.data.lifts[0].notes='two';two.save();assert.equal(JSON.parse(s.getItem(KEY)).conflicts.length,1);});
test('quota failures do not claim saved state',()=>{const storage={getItem:()=>null,setItem:()=>{throw Error('QuotaExceeded');}};const s=new TrainingStore(storage);assert.equal(s.save(),false);assert.match(s.error,/Not saved/);});
test('recovery snapshots preserve complete original records',()=>{const s=mem();s.setItem(KEY,JSON.stringify(old()));const store=new TrainingStore(s);store.audit('lift',store.data.lifts[0],'Correct entry');store.data.lifts[0].exercises[0].sets[0].weight=50;store.save();const backup=JSON.parse(s.getItem('training-log-recovery'))[0].data;assert.equal(backup.lifts[0].exercises[0].sets[0].weight,40);});
test('calendar date arithmetic preserves DST boundaries',()=>{assert.equal(plus('2026-10-31',2),'2026-11-02');assert.equal(weekStart('2026-11-01'),'2026-10-26');assert.equal(localDate(new Date('2026-10-13T03:59Z'),'America/New_York'),'2026-10-12');assert.equal(localDate(new Date('2026-10-13T04:01Z'),'America/New_York'),'2026-10-13');assert.equal(validDate('2026-02-30'),false);});
test('moving a run preserves original Tredict ID and never alters lift',()=>{const d=fresh(),p=scheduleAt(d,'run','2026-10-12')[0];moveSession(d,p,'2026-10-13');assert.equal(scheduleAt(d,'run','2026-10-12').length,0);assert.equal(scheduleAt(d,'run','2026-10-13')[0].id,p.id);assert.equal(scheduleAt(d,'lift','2026-10-12').length,1);});
test('multiple same-type sessions allowed without dropping originals',()=>{const d=fresh(),p=scheduleAt(d,'lift','2026-10-12')[0];moveSession(d,p,'2026-10-13');assert.equal(scheduleAt(d,'lift','2026-10-13').length,2);assert.equal(scheduleAt(d,'lift','2026-10-12').length,0);const moved=scheduleAt(d,'lift','2026-10-13').find(x=>x.source==='2026-10-12');moveSession(d,moved,'2026-10-12');assert.equal(scheduleAt(d,'lift','2026-10-13').length,1);});
test('started sessions cannot move or silently change dates',()=>{const d=fresh(),p=scheduleAt(d,'lift','2026-10-12')[0];d.lifts.push({...old().lifts[0],planId:p.id});assert.throws(()=>moveSession(d,p,'2026-10-13'),/already started/);assert.equal(logFor(d,p).date,'2026-10-12');});
test('old target overrides do not create ghost lift sessions',()=>{const d=fresh();d.moves.lift['2026-10-12']='2026-10-14';d.overrides['2026-10-14']={name:'Upper A — Push',kind:'lift',moves:[['Press',3,8]]};const p=scheduleAt(d,'lift','2026-10-14');assert.equal(p.length,1);});
test('recovery warnings identify consecutive quality sessions and lower-body overlap',()=>{const d=fresh();assert.ok(warningsAt(d,'2026-10-21').length);assert.equal(blockPhase('2026-11-02').reduce,true);assert.equal(blockPhase('2026-10-12').reduce,false);});
test('active exercises, mobility and aliases always have stable guidance',()=>{assert.equal(new Set(catalog.map(e=>e.id)).size,catalog.length);for(const e of catalog){assert.ok(e.steps.length>=3,e.name);assert.ok(e.pattern,e.name);}for(const m of mobility)for(const [name] of m.moves)assert.ok(profile(name).id);assert.equal(profile('DB bench press').id,profile('Dumbbell bench press').id);assert.equal(measurementFor({name:'Farmer carry'}),'sec');assert.equal(measurementFor({name:'Sled push'}),'m');});
test('analytics use completed records and never treat time as rep volume',()=>{const d=old();d.lifts.push({id:'draft',date:'2026-10-13',finished:false,exercises:[{name:'Press',sets:[{weight:99,reps:10,done:true}]}]});d.lifts[0].exercises.push({name:'Side plank',exerciseId:profile('Side plank').id,unit:'sec',sets:[{weight:0,reps:30,done:true}]});assert.equal(weekly(d,'2026-10-13').lifts,1);assert.equal(exerciseTrend(d,profile('Side plank').id,'Side plank')[0].volume,null);assert.equal(pace(3,1800),'10:00');});
test('progression does not require RIR or increase load without all targets',()=>{const d=old(),e={name:'DB bench press',exerciseId:profile('DB bench press').id,unit:'reps',target:10};assert.match(suggestion(d,e,'2026-10-19').message,/Repeat/);d.lifts[0].exercises[0].sets[1].reps=10;assert.match(suggestion(d,e,'2026-10-19').message,/smallest load increase/);});
test('timer resumes from its real deadline after browser restart',()=>{const s=mem(),t=new RestTimer(s);t.set(90);t.toggle();const restored=new RestTimer(s);assert.equal(restored.preset,90);assert.ok(restored.seconds()>=89);restored.until=Date.now()-1000;assert.equal(restored.tick(),true);assert.equal(restored.seconds(),0);});

test('explicit conflict resolution does not recur against the same remote version',()=>{const a=old(),b=old();b.lifts[0].notes='Remote correction';const m=mergeData(a,b).data;resolveConflict(m,0,false);assert.equal(mergeData(m,b).conflicts,0);b.lifts[0].notes='New remote edit';assert.equal(mergeData(m,b).conflicts,1);});
test('moving back to original date creates a tombstone so stale backup cannot resurrect move',()=>{const a=fresh(),p=scheduleAt(a,'run','2026-10-12')[0];moveSession(a,p,'2026-10-13');const remote=structuredClone(a);moveSession(a,scheduleAt(a,'run','2026-10-13')[0],'2026-10-12');const m=mergeData(a,remote);assert.equal(scheduleAt(m.data,'run','2026-10-12').length,1);assert.equal(m.conflicts,1);resolveConflict(m.data,0,false);assert.equal(mergeData(m.data,remote).conflicts,0);});

test('assistance values are not treated as external load volume',()=>{const d=fresh();d.lifts=[{id:'assist',date:'2026-10-12',session:'Pull',finished:true,exercises:[{name:'Assisted pull-up',exerciseId:profile('Assisted pull-up').id,unit:'reps',sets:[{weight:40,reps:8,done:true}]}]}];assert.equal(exerciseTrend(d,profile('Assisted pull-up').id,'Assisted pull-up')[0].volume,null);});

test('set types, profile and setup are additive; old records survive save/export/merge',async()=>{const {breakdown,weightRows,loggingMode,supersetNext}=await import('../modules/training.mjs');const old=fresh();old.lifts=[{id:'preserve-lift',date:'2026-10-12',created:'2026-10-13T13:00:00Z',session:'Imported workout',finished:true,exercises:[{name:'Romanian deadlift',unit:'reps',category:'Strength',sets:[{weight:40,reps:8,done:true},{weight:90,reps:8,done:true}]}]}];old.runs=[{id:'preserve-run',date:'2026-10-12',distance:2,minutes:30,seconds:0}];const upgraded=normalize(old);upgraded.notes.profile={name:'Test',weightUnit:'kg'};upgraded.measurements.push({id:'measurement',date:'2026-10-13',weight:220.46226218,weightUnit:'lb'});validateData(upgraded);assert.deepEqual(upgraded.lifts,old.lifts);assert.deepEqual(upgraded.runs,old.runs);assert.deepEqual(mergeData(upgraded,old).data.lifts,old.lifts);assert.equal(loggingMode(old.lifts[0]),'backfill');assert.ok(Math.abs(weightRows(upgraded,'kg')[0].value-100)<.0001);const l=structuredClone(old.lifts[0]);l.exercises[0].sets[0].kind='warmup';assert.equal(breakdown(l).warmup,1);assert.equal(breakdown(l).strength,1);assert.equal(exerciseTrend({lifts:[l]},profile('Romanian deadlift').id,'Romanian deadlift')[0].sets,1);l.exercises[0].superset='pair';l.exercises.push({name:'Calf raise',superset:'pair',sets:[{weight:1,reps:10,done:false}]});assert.equal(supersetNext(l,0,0),1);l.exercises[1].sets[0].done=true;assert.equal(supersetNext(l,0,0),null);});

test('progression separates load/rep conventions and bodyweight chart spaces actual calendar days',async()=>{const {weightChart}=await import('../modules/training.mjs');const data=fresh();for(const [date,basis] of [['2026-10-01','total'],['2026-10-08','per-hand'],['2026-10-12','per-hand']])data.lifts.push({id:date,date,session:'Lift',finished:true,exercises:[{name:'DB bench press',exerciseId:profile('DB bench press').id,loadBasis:basis,unit:'reps',sets:[{weight:30,reps:10,done:true}]}]});assert.equal(exerciseTrend(data,profile('DB bench press').id,'DB bench press').length,2);const svg=weightChart([{date:'2026-10-01',value:185},{date:'2026-10-02',value:184},{date:'2026-10-11',value:184.5}],'lb');assert.match(svg,/cx="70.4"/);assert.match(svg,/2026-10-02/);assert.match(svg,/184.0/);});


test('twelve training weeks alternate with one shared running and strength recovery week',()=>{
 const d=fresh();
 assert.equal(recoveryWeek('2026-12-28'),false);
 assert.equal(recoveryWeek('2027-01-04'),true);
 assert.equal(recoveryWeek('2027-01-10'),true);
 assert.equal(recoveryWeek('2027-01-11'),false);
 assert.equal(recoveryWeek('2027-04-05'),true);
 assert.equal(scheduleAt(d,'lift','2027-01-04').length,1);
 assert.ok(scheduleAt(d,'lift','2027-01-11').length>0);
 assert.ok(!warningsAt(d,'2027-01-04').some(w=>w.includes('Recovery week')));
 d.lifts.push({id:'kept-session',planId:'lift:2027-01-04',sourceDate:'2027-01-04',date:'2027-01-04',session:'Previously started',finished:true,exercises:[{name:'DB bench press',sets:[{weight:25,reps:8,done:true}]}]});
 assert.equal(scheduleAt(d,'lift','2027-01-04').length,1);
 assert.equal(d.lifts.length,1);
});

test('rest instructions do not turn pull-up repetitions into time',()=>{
 assert.equal(measurementFor({name:'Pull-up',tip:'Start 2 reps/set; rest 2 minutes.'}),'reps');
 assert.equal(measurementFor({name:'Pull-up',tip:'rest 90–120 seconds'}),'reps');
 assert.equal(measurementFor({name:'Farmer carry',tip:'Seconds; tall posture'}),'sec');
 assert.equal(measurementFor({name:'Custom hold',unit:'sec'}),'sec');
});
test('hybrid block keeps calendar exceptions, interval structure and moved runs',async()=>{
 const {planFor,expandWorkout}=await import('../modules/run-logging.mjs');
 const d=fresh();
 assert.equal(scheduleAt(d,'lift','2026-12-27')[0].info.moves[0][0],'Pull-up');
 assert.equal(scheduleAt(d,'lift','2026-12-28').length,1);
 assert.equal(scheduleAt(d,'lift','2027-01-05').length,1);
 const p=scheduleAt(d,'run','2027-01-13')[0];
 assert.equal(expandWorkout(planFor(p.id)).length,6);
 moveSession(d,p,'2027-01-14');
 assert.equal(scheduleAt(d,'run','2027-01-13').length,0);
 assert.equal(scheduleAt(d,'run','2027-01-14')[0].id,p.id);
 assert.deepEqual(scheduleAt(d,'lift','2027-02-01')[0].info.moves.slice(0,2).map(m=>m[0]),['Neutral-grip pull-up','Dumbbell bench press']);
});
test('round tracking handles a solo fourth pull-up set and partial circuits',async()=>{
 const {blocks,summary,current}=await import('../modules/blocks.mjs');
 const p=scheduleAt(fresh(),'lift','2026-12-29')[0];
 const l={exercises:p.info.moves.map(([name,n,,,,category,,rest])=>({name,category,rest,sets:Array.from({length:n},()=>({done:false}))}))};
 const [a,b]=blocks(l.exercises);
 assert.deepEqual(a.rounds.map(r=>r.length),[2,2,2,1]);
 a.rounds.flat().forEach(x=>x.s.done=true); b.rounds[0][0].s.done=true;
 assert.equal(current(l,{}).g.key,'B');assert.equal(summary(l)[1].partial,1);
 assert.equal(summary(l)[1].completed,0);
});
test('adjusted volume, equipment, week four and clock boundaries',async()=>{
 const {adapt}=await import('../modules/coach.mjs');
 const {hybrid,runAt}=await import('../modules/hybrid.mjs');
 const {intervalAt}=await import('../modules/pacer.mjs');
 const a=hybrid('2026-12-27'),b=adapt(a,'Quick','Dumbbells + bench');
 assert.ok(b.moves.every(m=>m[1]===1));assert.equal(a.moves[0][1],3);
 assert.equal(b.moves[0][0],'One-arm dumbbell row');
 assert.equal(hybrid('2027-02-23').moves[0][1],2);
 const steps=runAt('2027-01-13').steps;
 assert.equal(intervalAt(steps,599).remaining,1);
 assert.equal(intervalAt(steps,600).remaining,240);
 assert.equal(intervalAt(steps,1800),null);
});
test('round references preserve gaps, ignore warmups, and avoid cross-unit suggestions',async()=>{
 const {priorRound}=await import('../modules/coach.mjs');
 const e={unit:'reps',sets:[{kind:'warmup',done:true,weight:15},{weight:50,done:true},{weight:45,done:false},{weight:40,done:true}]};
 assert.equal(priorRound(e,0,'reps').weight,50);
 assert.equal(priorRound(e,1,'reps'),null);
 assert.equal(priorRound(e,2,'reps').weight,40);
 assert.equal(priorRound(e,3,'reps'),null);
 assert.equal(priorRound(e,0,'sec'),null);
});
test('grip guidance applies to pulling, and a partial session cannot trigger a load increase',async()=>{
 const {guidance}=await import('../modules/coach.mjs');
 const data=fresh();
 const exercises=['Pull-up','Dumbbell bench press'].map((name,i)=>({name,exerciseId:'e'+i,unit:'reps',target:3,sets:[5,5,3,5].map(reps=>({done:true,reps,weight:i*20}))}));
 data.lifts.push({date:'2026-12-23',effort:'7',finished:true,limiter:'Grip',exercises});
 const c={data,selected:'2026-12-27'};
 assert.match(guidance(c,exercises[0]),/Grip limited/);
 assert.doesNotMatch(guidance(c,exercises[1]),/Grip/);
 exercises[1].sets[2].done=false;
 assert.doesNotMatch(guidance(c,exercises[1]),/increase/);
});
test('daily readings reject invalid rows and omit private fields',async()=>{
 const {key,parseRows,prompt,runLine}=await import('../modules/review.mjs');
 const date='2026-01-01',file={format:key,rows:[{date,steps:0,hrv:42,secret:'excluded'}]};
 assert.deepEqual(parseRows(file)[date],{date,steps:0,hrv:42});
 for(const row of [{date,steps:-1},{date,sleep_score:101},{date:'2026-02-30',hrv:10},file.rows[0]])
  assert.throws(()=>parseRows({...file,rows:[...file.rows,row]}));
 assert.match(runLine({distance:2,minutes:18}),/9:00/);
 const text=prompt({runs:[],lifts:[{date,finished:true,blockNotes:{A:'brief'},exercises:[{sets:[{done:true,weight:20},{done:false,weight:99}]}]}]},date,false);
 assert.match(text,/brief/);assert.doesNotMatch(text,/99|readings/);
});
test('January coverage, recovery, varied sessions and timed steps',async()=>{
 const {plus}=await import('../modules/dates.mjs');
 const {resetFor}=await import('../modules/january.mjs');
 const {runKind}=await import('../modules/schedule.mjs');
 const {planFor}=await import('../modules/run-logging.mjs');
 const data=fresh(),lifts=new Set(),runs=new Set();
 for(let i=0;i<36;i++){
  const date=plus('2026-12-27',i),lift=scheduleAt(data,'lift',date)[0],run=scheduleAt(data,'run',date)[0];
  assert.ok(lift||run||resetFor(date),date);
  if(lift){lifts.add(lift.info.moves.map(m=>m[0]).join('|'));assert.equal(new Set(lift.info.moves.map(m=>m[5][0])).size,3);}
  if(run){
   const steps=planFor(run.id).steps;
   runs.add(run.info[0]);
   assert.equal(steps.reduce((n,s)=>n+s.durationValue,0),60*run.info[1]);
   assert.ok(steps.every(s=>s.description&&s.durationValue>0));
   if(runKind(run.info)==='quality')for(const n of [-1,0,1])assert.notEqual(scheduleAt(data,'lift',plus(date,n))[0]?.info.focus,'lower');
  }
 }
 assert.equal(lifts.size,26);assert.equal(runs.size,17);
});
test('deload is easy, commercial gym substitutions keep logging units',async()=>{
 const {adapt}=await import('../modules/coach.mjs');
 const {hybrid}=await import('../modules/hybrid.mjs');
 const {warningsAt,runKind}=await import('../modules/schedule.mjs');
 assert.equal(runKind(['Deload · easy turnover']),'easy');
 assert.deepEqual(warningsAt(fresh(),'2027-01-25'),[]);
 const gym=adapt(hybrid('2027-01-18'),'Short','Planet Fitness');
 assert.ok(gym.moves.every(m=>m[1]<=2));
 const row=gym.moves.find(m=>m[0]==='Rowing ergometer');
 assert.equal(row[8],'sec');assert.equal(row[2],30);
});
test('full weeks contain two upper and two lower strength days, plus a running-focused day',async()=>{
 const {plus}=await import('../modules/dates.mjs');
 const {runKind}=await import('../modules/schedule.mjs');
 for(const start of ['2026-12-28','2027-01-04','2027-01-11','2027-01-18','2027-01-25']){
  const days=Array.from({length:7},(_,i)=>plus(start,i));
  const sessions=days.flatMap(date=>scheduleAt(fresh(),'lift',date).map(p=>p.info));
  assert.equal(sessions.length,5,start);
  const groups=[['Dumbbell bench press','Incline dumbbell press','Dumbbell floor press','Push-up','Single-arm dumbbell floor press'],['Pull-up','Neutral-grip pull-up'],['Leg press','Goblet squat','Bulgarian split squat','Reverse lunge','Step-up','Trap-bar deadlift'],['Romanian deadlift','Dumbbell Romanian deadlift','Seated leg curl','Kettlebell swing','Hip thrust','Single-leg bridge','Trap-bar deadlift']];
  for(const names of groups)assert.ok(sessions.filter(s=>s.moves.some(m=>names.includes(m[0])&&m[1]>=2)).length>=2,start+' '+names[0]);
  assert.ok(days.filter(date=>scheduleAt(fresh(),'run',date).length).length>=3);
  if(start!=='2027-01-25')assert.ok(days.some(date=>scheduleAt(fresh(),'run',date).some(p=>runKind(p.info)==='quality')));
 }
});
test('WODs replace conditioning only; scaled benchmarks and sandbag work stay capped',async()=>{
 const {planned,road}=await import('../modules/january.mjs');
 const {blocks,overview}=await import('../modules/blocks.mjs');
 const {adapt}=await import('../modules/coach.mjs');
 const dates=['2026-12-28','2026-12-31','2027-01-04','2027-01-07','2027-01-12','2027-01-15','2027-01-18','2027-01-21','2027-01-28'];
 for(const date of dates){
  const info=planned(date);const exercises=info.moves.map(([name,n,target,,tip,category,,rest,unit])=>({name,target,tip,category,rest,unit,sets:Array(n).fill({})}));
  const b=blocks(exercises);assert.equal(b.length,3);assert.ok(b[2].title.startsWith('WOD · '));assert.match(b[2].rule,/min cap.*RPE.*Use watch/);assert.ok(b[2].rounds.length<=3);
  assert.ok(info.moves.filter(m=>m[4]?.startsWith('WOD')).every(m=>m[5].startsWith('C')));
  assert.match(overview(info),/WOD · /);assert.ok(!road(date)?.info[0].startsWith('Speed'));
 }
 assert.deepEqual(planned('2027-01-07').moves.filter(m=>m[5].startsWith('C')).map(m=>m[0]),['Sandbag bear-hug carry','Step-up','Side plank']);
 assert.match(overview(planned('2027-01-12')),/Helen · modified/);
 assert.match(overview(planned('2027-01-21')),/Cindy · modified/);
 const swapped=adapt(planned('2027-01-18'),'Short','Planet Fitness');assert.match(overview(swapped),/WOD · Sled \+ carry/);
 assert.ok(swapped.moves.find(m=>m[5]==='C1')[4].includes('Strong drive'));
});

test('APEX Home Screen icons use fresh URLs and retain installed identity',async()=>{
 const {readFile}=await import('node:fs/promises');
 const manifest=JSON.parse(await readFile('manifest.webmanifest','utf8'));
 const html=await readFile('index.html','utf8'),sw=await readFile('sw.js','utf8'),build=await readFile('scripts/build.mjs','utf8');
 assert.equal(manifest.id,'./');assert.equal(manifest.scope,'./');assert.equal(manifest.start_url,'./');
 assert.match(html,/rel="apple-touch-icon" href="\.\/assets\/apex-icon-180\.png" sizes="180x180"/);
 for(const [name,px] of [['./assets/apex-icon-180.png',180],...manifest.icons.map(i=>[i.src,parseInt(i.sizes)]),['./apple-touch-icon.png',180]]){
  const png=await readFile(name);
  assert.equal(png.subarray(1,4).toString(),'PNG');
  assert.equal(png.readUInt32BE(16),px);assert.equal(png.readUInt32BE(20),px);
  assert.ok(sw.includes("'"+name+"'"),name+' cached');
 }
 assert.deepEqual(await readFile('apple-touch-icon.png'),await readFile('assets/apex-icon-180.png'));
 assert.match(build,/apple-touch-icon\.png/);
 assert.ok(html.includes('./apex-icon.svg'));assert.ok(sw.includes('./apex-icon.svg'));
});


// Cloud synchronization regression coverage.
import "./cloud.test.mjs";

import './intervals.test.mjs';

import './workspace.test.mjs';

test('Garmin matching is same-day, type-specific, source-aware, and excludes used identities',async()=>{
 const {candidates,deviceLink,linkFits}=await import('../modules/device-match.mjs');
 const date='2031-02-11', row={id:'i9999001',date,type:'Run',source:'GARMIN_CONNECT',elapsedSeconds:2187,distanceM:4242,averageHR:137};
 const other={...row,id:'i9999002'},strength={...row,id:'i9999003',type:'WeightTraining'},notGarmin={...row,id:'i9999004',source:'STRAVA'},wrongDay={...row,id:'i9999005',date:'2031-02-12'},ride={...row,id:'i9999006',type:'Ride'};
 const snapshot={activities:{status:'ok',rows:[row,other,strength,notGarmin,wrongDay,ride,row]}},d=fresh();
 assert.deepEqual(candidates(d,snapshot,date,'run').map(x=>x.id),[row.id,other.id]);
 assert.deepEqual(candidates(d,snapshot,date,'lift').map(x=>x.id),[strength.id]);
 assert.deepEqual(candidates(d,snapshot,date,'cardio').map(x=>x.id),[ride.id]);
 d.runs.push({id:'fictional-run',deviceActivity:deviceLink(row)});
 assert.deepEqual(candidates(d,snapshot,date,'run').map(x=>x.id),[other.id]);
 assert.equal(candidates(d,snapshot,date,'run','fictional-run').length,2);
 assert.equal(candidates(d,{activities:{status:'unavailable',rows:[row]}},date,'run').length,0);
 assert.equal(linkFits(deviceLink(row),'2031-02-12','run'),false);
 assert.equal(linkFits(deviceLink(row),date,'lift'),false);
});
test('Garmin prefill uses elapsed time, not moving time, and preserves manual measurements',async()=>{
 const {deviceLink,prefillDevice,picker}=await import('../modules/device-match.mjs');
 const row={id:'i9999998',date:'2031-03-02',type:'Run',source:'GARMIN',elapsedSeconds:1967,movingSeconds:1600,distanceM:4828.032,averageHR:123};
 const link=deviceLink(row),original={minutes:'',seconds:'0',distance:'',avgHR:'',notes:'Fictional notes',effort:'5'};
 assert.deepEqual(prefillDevice(original,link,'run'),{...original,minutes:'32',seconds:'47',distance:'3',avgHR:'123'});
 assert.deepEqual(prefillDevice({...original,minutes:'29',seconds:'6',distance:'2.7',avgHR:'118'},link,'run'),{...original,minutes:'29',seconds:'6',distance:'2.7',avgHR:'118'});
 const missing=deviceLink({...row,elapsedSeconds:null,averageHR:null,distanceM:null});
 assert.deepEqual(prefillDevice(original,missing,'run'),original);
 assert.equal(prefillDevice(original,deviceLink({...row,type:'Ride'}),'cardio','km').type,'Cycling');
 assert.match(picker({data:fresh(),snapshot:{activities:{status:'ok',rows:[row,{...row,id:'i9999999'}]}},date:row.date,kind:'run',connected:true}),/Choose Garmin activity/);
});

test('run coaching compares like-for-like full work parts, never overclaims missing or partial splits',async()=>{
 const {analyzeRun,comparableSplits}=await import('../modules/performance-review.mjs');
 const fixed=(key,seconds,distance=300,target=300,intensity='INTERVAL')=>({key,label:'Work '+key,intensity,durationType:'DISTANCE',durationValue:target,actualSeconds:seconds,actualDistanceMeters:distance});
 const r={id:'fictional-interval',date:'2032-04-06',runType:'Quality',effort:6,totalsComplete:false,distance:0,minutes:0,seconds:0,workout:{planId:'fictional',steps:[fixed('1',82),fixed('2',85),fixed('3',84),fixed('4',49,150),fixed('5',null,null),fixed('long',184,600,600),fixed('rest',75,300,300,'RECOVERY')]}};
 const a=analyzeRun(r);
 assert.equal(a.totals,null);assert.equal(a.stats.planned,6);assert.equal(a.stats.complete,4);assert.equal(a.stats.recorded,5);
 assert.equal(a.splits.samples.length,3);assert.equal(a.splits.lo,82);assert.equal(a.splits.hi,85);assert.match(a.lines[0],/unknown, not assumed missed/);assert.equal(a.prior,null);
 assert.equal(comparableSplits({...r,workout:{steps:[fixed('1',82),fixed('2',184,600,600)]}}),null);
 const timed={workout:{steps:[{key:'a',label:'Work A',intensity:'INTERVAL',durationType:'TIME',durationValue:180,actualSeconds:180,actualDistanceMeters:550},{key:'b',label:'Work B',intensity:'INTERVAL',durationType:'TIME',durationValue:180,actualSeconds:180,actualDistanceMeters:560}]}};
 assert.equal(comparableSplits(timed).unit,'pace');
});
test('run coaching compares only earlier similar easy runs and uses same-date like-method recovery',async()=>{
 const {analyzeRun,recoveryContext}=await import('../modules/performance-review.mjs');
 const r={id:'fictional-now',date:'2032-05-11',runType:'Easy',distance:4.23,minutes:43,seconds:12,avgHR:128,effort:8};
 const data={runs:[{...r,id:'fictional-earlier',date:'2032-05-07',distance:4.1,minutes:44,avgHR:124},{...r,id:'wrong-type',date:'2032-05-10',runType:'Quality'},{...r,id:'wrong-distance',date:'2032-05-09',distance:9},{...r,id:'future',date:'2032-05-12'}]};
 const snapshot={wellness:{status:'ok',rows:[{date:'2032-05-11',sleepSeconds:20700,restingHR:64,hrvSDNN:41},{date:'2032-05-10',sleepSeconds:26000,restingHR:58,hrv:53},{date:'2032-05-09',sleepSeconds:26500,restingHR:57,hrv:55},{date:'2032-05-08',sleepSeconds:27000,restingHR:56,hrv:57}]}};
 const a=analyzeRun(r,data,snapshot);assert.equal(a.prior.date,'2032-05-07');assert.equal(a.prior.hrDifference,4);assert.match(a.takeaway,/conversational/);assert.equal(a.recovery.find(x=>x.key==='hrvSDNN').baseline,null);assert.equal(a.recovery.find(x=>x.key==='restingHR').baseline,57);
 assert.equal(recoveryContext(snapshot,'2032-05-12'),null);
 const empty=analyzeRun({id:'fictional-no-totals',date:'2032-05-11',totalsComplete:false,minutes:0,distance:0,seconds:0});assert.equal(empty.totals,null);assert.equal(empty.heart,null);assert.equal(empty.effort,null);
});
test('weekly coaching compares equivalent weekdays, counts rated sessions and excludes drafts and assisted reps',async()=>{
 const {analyzeWeek}=await import('../modules/performance-review.mjs');const d=fresh();
 const ex=(name,reps,loadBasis)=>({name,loadBasis,sets:[{done:true,reps,weight:0},{done:true,reps:91,weight:0,kind:'warmup'}]});
 const lift=(id,date,finished,limiter,effort)=>({id,date,finished,limiter,effort,exercises:[ex('Pull-up',7,'bodyweight'),ex('Pull-up',8,'assistance')]});
 d.lifts=[lift('fictional-a','2032-05-10',true,'Grip','8'),lift('fictional-b','2032-05-11',true,'Grip','6'),lift('draft','2032-05-11',false,'Grip','10'),lift('future','2032-05-13',true,'None','9')];
 d.runs=[{date:'2032-05-11',distance:2.19,minutes:25,seconds:6,effort:9},{date:'2032-05-05',distance:10,minutes:100,seconds:0},{date:'2032-05-04',distance:1.19,minutes:13,seconds:0}];
 const a=analyzeWeek(d,'2032-05-11');assert.equal(a.start,'2032-05-10');assert.equal(a.previousEnd,'2032-05-04');assert.equal(a.current.lifts,2);assert.equal(a.current.pulls,14);assert.equal(a.current.rated,3);assert.equal(a.current.hard,2);assert.equal(a.previous.runs,1);assert.match(a.next,/pull-ups before heavy carries/);
});

test('matched schedule duration is identified without inventing split completion',async()=>{
 const {analyzeRun,runReviewPanel}=await import('../modules/performance-review.mjs');const d=fresh(),date='2026-10-12',p=scheduleAt(d,'run',date)[0];
 assert.ok(p);const r={id:'fictional-plan-total-only',date,planId:p.id,runType:'Easy',distance:1.73,minutes:24,seconds:31};d.runs.push(r);
 const a=analyzeRun(r,d);assert.equal(a.stats,null);assert.match(a.lines[0],/Matched scheduled duration/);assert.match(a.lines[1],/Detailed work splits are not available/);
 assert.match(runReviewPanel(r,d,null),/Run debrief/);
});


test('APEX run stage categories, chronological optional recovery and planned minutes',async()=>{
 const {runCategory,stageStyle,workoutPreview,workoutForm}=await import('../modules/run-ui.mjs');
 const {planFor,expandWorkout}=await import('../modules/run-logging.mjs');
 const {runKind}=await import('../modules/schedule.mjs');
 const id='hybrid-2027-01-13',p=planFor(id),steps=expandWorkout(p);
 assert.equal(runCategory(p.workoutName).key,'tempo');
 assert.equal(runKind(p.info),'quality');
 assert.equal(p.info[1],30);
 assert.deepEqual(steps.map(s=>stageStyle(s,runCategory(p.workoutName)).key),['warmup','tempo','recovery','tempo','recovery','cooldown']);
 const markup=workoutForm(id);
 assert.ok(markup.indexOf('data-part="1"')<markup.indexOf('data-part="2"'));
 assert.ok(markup.indexOf('data-part="2"')<markup.indexOf('data-part="3"'));
 assert.match(markup,/stage-recovery/);
 assert.match(workoutPreview(id),/Workout sequence/);
 assert.equal(runCategory('6 x 400m').key,'intervals');
 assert.equal(runCategory('Endurance · out and back').key,'long');
 assert.equal(runCategory('Optional recovery jog').key,'recovery');
 const saved={planId:id,title:'Fictional historical workout',steps:[{key:'old',intensity:'INTERVAL',label:'Work 1',durationType:'TIME',durationValue:45,description:'Fictional',actualSeconds:44}]};
 assert.match(workoutPreview(id,saved),/Fictional/);
 assert.match(workoutForm(id,saved),/part-time-old/);
});

test('revised January run block keeps durations and dates, including optional days',async()=>{
 const {road}=await import('../modules/january.mjs');
 const {runCategory}=await import('../modules/run-ui.mjs');
 const dates=['2026-12-29','2026-12-30','2027-01-02','2027-01-04','2027-01-06','2027-01-07','2027-01-09','2027-01-11','2027-01-13','2027-01-16','2027-01-18','2027-01-20','2027-01-21','2027-01-23','2027-01-25','2027-01-27','2027-01-30'];
 assert.deepEqual(dates.map(d=>road(d).info[1]),[20,25,30,23,28,15,30,25,30,30,25,33,15,32,20,25,25]);
 assert.equal(runCategory(road('2027-01-09').workoutName).key,'long');
 assert.equal(runCategory(road('2027-01-20').workoutName).key,'intervals');
 assert.equal(runCategory(road('2027-01-13').workoutName).key,'tempo');
});


test('adaptive coach respects missing data, future and unfinished records, and duplicate devices',async()=>{
 const {adaptiveDecision,coachingRecords}=await import('../modules/adaptive-coach.mjs');
 const d=fresh(),date='2027-01-12';
 d.lifts=[{id:'draft',date,finished:false,effort:10,limiter:'Grip',exercises:[]},{id:'future',date:'2027-01-13',finished:true,effort:10,limiter:'Grip',exercises:[]}];
 d.runs=[{id:'r',date:'2027-01-10',effort:8,deviceActivity:{id:'test-device'},runType:'Quality'}];
 d.cardio=[{id:'duplicate',date:'2027-01-10',effort:8,deviceActivity:{id:'test-device'}}];
 assert.equal(coachingRecords(d,date).length,1);
 const a=adaptiveDecision(d,date,null);assert.equal(a.decision.id,'baseline');assert.equal(a.coverage.wellness,0);assert.equal(a.proposal,null);
});
test('adaptive coach requires corroborated personal recovery signals and preserves all original plan fields',async()=>{
 const {adaptiveDecision}=await import('../modules/adaptive-coach.mjs');
 const d=fresh(),date='2027-01-12';
 const snapshot={wellness:{status:'ok',rows:['2027-01-09','2027-01-10','2027-01-11'].map(date=>({date,sleepSeconds:28800,restingHR:50,hrv:60})).concat({date,sleepSeconds:21600,restingHR:56,hrv:60})}};
 const original=JSON.stringify(d),a=adaptiveDecision(d,date,snapshot);
 assert.equal(a.decision.id,'recovery');assert.equal(a.decision.why.length,2);assert.ok(a.proposal);
 assert.ok(a.proposal.changes.every(x=>x.after<=2&&x.after<x.before));
 assert.equal(a.proposal.info.name,a.decision.target.info.name);
 assert.deepEqual(a.proposal.info.moves.map(m=>[m[0],...m.slice(2)]),a.decision.target.info.moves.map(m=>[m[0],...m.slice(2)]));
 assert.equal(JSON.stringify(d),original);
 snapshot.wellness.rows.at(-1).restingHR=50;
 assert.equal(adaptiveDecision(d,date,snapshot).decision.id,'one-signal');
 snapshot.wellness.rows.splice(0,2);assert.equal(adaptiveDecision(d,date,snapshot).decision.id,'baseline');
});
test('adaptive coach distinguishes repeated grip constraint, time, hard days, discomfort and easy-run effort',async()=>{
 const {adaptiveDecision}=await import('../modules/adaptive-coach.mjs');
 const d=fresh(),date='2027-01-14',lift=(id,date,limiter,effort=6)=>({id,date,finished:true,effort,limiter,exercises:[]});
 d.lifts=[lift('a','2027-01-10','Grip'),lift('b','2027-01-12','Grip')];
 const a=adaptiveDecision(d,date);assert.equal(a.decision.id,'grip');assert.ok(a.proposal?.changes.every(x=>/carry/i.test(x.name)&&x.after===1));
 d.lifts.push(lift('c','2027-01-13','Discomfort'));assert.equal(adaptiveDecision(d,date).decision.id,'discomfort');assert.equal(adaptiveDecision(d,date).proposal,null);
 d.lifts=[lift('a','2027-01-12','None',8),lift('b','2027-01-13','None',9)];assert.equal(adaptiveDecision(d,date).decision.id,'hard-days');
 d.lifts=[lift('a','2027-01-10','Time'),lift('b','2027-01-12','Time')];assert.equal(adaptiveDecision(d,date).decision.id,'time');
 d.lifts=[];d.runs=[{id:'easy',date:'2027-01-12',runType:'Easy',effort:7}];assert.equal(adaptiveDecision(d,date).decision.id,'easy-run');
});
test('pull-up progression is conditional on repeated comparable clean-work logs; outliers do not drive it',async()=>{
 const {adaptiveDecision}=await import('../modules/adaptive-coach.mjs');
 const d=fresh(),date='2027-01-14',entry=(id,date,reps)=>({id,date,finished:true,effort:6,limiter:'None',exercises:[{name:'Pull-up',unit:'reps',sets:reps.map(reps=>({done:true,weight:0,reps}))}]});
 d.lifts=[entry('a','2027-01-10',[5,5,5]),entry('b','2027-01-12',[6,6,6])];
 assert.equal(adaptiveDecision(d,date).decision.id,'pull-progress');
 d.lifts[1].exercises[0].sets[0].reps=63;assert.equal(adaptiveDecision(d,date).decision.id,'hold');
});


test('adaptive coach surfaces discomfort language as a check-in, not a diagnosis or automatic adjustment',async()=>{
 const {adaptiveDecision}=await import('../modules/adaptive-coach.mjs');const d=fresh(),date='2027-01-14';
 d.lifts=[{id:'note',date:'2027-01-13',finished:true,effort:6,limiter:'Time',notes:'My hand was hurting yesterday',exercises:[]}];
 const a=adaptiveDecision(d,date);assert.equal(a.decision.id,'note-check');assert.equal(a.proposal,null);
 d.lifts[0].notes='No pain today';assert.equal(adaptiveDecision(d,date).decision.id,'baseline');
});

import {limiterValues,limiterFields,hasLimiter} from '../modules/feedback.mjs';
test('multi-limiter feedback preserves legacy values, removes contradictory None, and leaves missing unknown',()=>{assert.deepEqual(limiterValues({limiter:'Grip'}),['Grip']);assert.deepEqual(limiterValues({}),[]);assert.deepEqual(limiterFields(['None','Time','Grip','Grip']),{limiter:'Time',limiters:['Time','Grip']});assert.equal(hasLimiter({limiter:'None',limiters:['Time','Grip']},'Grip'),true);assert.equal(hasLimiter({limiter:'None',limiters:[]},'None'),false);const d=old();Object.assign(d.lifts[0],limiterFields(['Time','Grip']));assert.deepEqual(normalize(d).lifts[0].limiters,['Time','Grip']);});
test('adaptive coach uses every selected limiter and discomfort takes precedence',async()=>{const {adaptiveDecision}=await import('../modules/adaptive-coach.mjs');const d=fresh(),date='2027-01-14';d.lifts=['2027-01-11','2027-01-13'].map((date,i)=>({id:'multi'+i,date,finished:true,effort:6,exercises:[],...limiterFields(['Time','Grip'])}));assert.equal(adaptiveDecision(d,date).decision.id,'grip');d.lifts[1].limiters.push('Discomfort');assert.equal(adaptiveDecision(d,date).decision.id,'discomfort');assert.equal(adaptiveDecision(d,date).proposal,null);});

test('coach plain-language card keeps recommendation short and evidence collapsed',async()=>{const {adaptivePanel,adaptiveDecision}=await import('../modules/adaptive-coach.mjs');const date='2027-01-14',data=fresh();data.lifts=[{id:'synthetic',date:'2027-01-13',finished:true,effort:6,notes:'Hand hurts',exercises:[]}];const result=adaptiveDecision(data,date);assert.equal(result.decision.id,'note-check');assert.ok(result.decision.action.split(/\s+/).length<=32);assert.equal(result.decision.title,'Still bothering you?');const html=adaptivePanel({data,today:date,selected:date},null);assert.match(html,/<details class="coach-card-details" data-disclosure="coach-card">/);assert.match(html,/<summary>Why\?<\/summary>/);assert.match(html,/<details class="compact-disclosure" data-disclosure="coach-evidence">/);assert.match(html,/get it checked/i);assert.match(html,/Your Jan 13 workout note mentioned discomfort\./);assert.doesNotMatch(html,/Review session|Last 14 days:|Rule-based training guidance|baseline days/);assert.equal(result.proposal,null);});


test('stimulus checks need two comparable completed sessions and explicit clear feedback',async()=>{
 const {adaptiveDecision}=await import('../modules/adaptive-coach.mjs');const d=fresh(),date='2027-01-05';
 const lift=(id,date,reps=9,effort=5,weight=50)=>({id,date,role:'push',finished:true,effort,limiters:['None'],exercises:[{name:'Dumbbell bench press',exerciseId:'dumbbell-bench-press',category:'A1',unit:'reps',target:8,sets:Array.from({length:3},()=>({done:true,weight,reps}))}]});
 d.lifts=[lift('a','2026-12-27'),lift('b','2026-12-31')];
 const before=JSON.stringify(d);let a=adaptiveDecision(d,date);assert.equal(a.decision.id,'stimulus-low');assert.equal(a.proposal,null);assert.equal(a.stimulus.low.length,1);assert.equal(JSON.stringify(d),before);
 d.lifts[1].limiters=[];assert.equal(adaptiveDecision(d,date).stimulus.low.length,0);
 d.lifts[1].limiters=['None'];d.lifts[1].exercises[0].sets[0].done=false;assert.equal(adaptiveDecision(d,date).stimulus.low.length,0);
 d.lifts[1]=lift('b','2026-12-31',9,5,45);assert.equal(adaptiveDecision(d,date).stimulus.low.length,0);
 d.lifts[1]=lift('b','2026-12-31',10,7);a=adaptiveDecision(d,date);assert.equal(a.decision.id,'stimulus-progress');assert.equal(a.proposal,null);
 d.lifts[1].notes='My grip struggled but no pain';assert.equal(adaptiveDecision(d,date).stimulus.low.length,0);
 d.lifts[1].limiters=['Discomfort'];d.lifts[1].date='2027-01-04';assert.equal(adaptiveDecision(d,date).decision.id,'discomfort');
 d.lifts=[lift('a','2026-12-27',8,7),lift('b','2026-12-31',8,7),lift('c','2027-01-04',8,7)];assert.equal(adaptiveDecision(d,date).decision.id,'stimulus-plateau');
});

test('prep v3 varies by training day with real technique guides and legacy checklist stays stable',async()=>{
 const {prep,planned}=await import('../modules/january.mjs');
 const legacy={date:'2026-12-31',role:'push',prepVersion:2,stages:{warmup:[0,1,2,3],cooldown:[0,1,2]}};
 const before=structuredClone(legacy);
 assert.deepEqual(prep(legacy).warmup.map(x=>x[0]),['Easy bike','Wall slide','Thoracic open book','Light ramp-up sets']);
 assert.deepEqual(legacy,before);
 for(const role of ['push','pull','legs','field','skill','full']){
  const variants=Array.from({length:14},(_,i)=>prep({role,date:plus('2027-01-01',i),prepVersion:3}));
  assert.ok(new Set(variants.map(x=>JSON.stringify(x.warmup))).size>=3,role);
  for(const v of variants){assert.equal(v.warmup.length,4);assert.equal(v.cooldown.length,3);for(const [name] of [...v.warmup,...v.cooldown])assert.notEqual(profile(name).group,'Custom',name);}
 }
 const a=planned('2027-01-05'),b=planned('2027-01-28');assert.equal(a.moves.find(m=>m[0]==='Neutral-grip pull-up')[2],4);assert.match(a.moves.find(m=>m[0]==='Dumbbell bench press')[4],/55–65/);assert.equal(b.moves.find(m=>m[0]==='Neutral-grip pull-up')[2],3);
});

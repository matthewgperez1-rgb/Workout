import test from 'node:test';import assert from 'node:assert/strict';import {coachParts,dayProgress,normalizeFocus,inWeek} from '../modules/workspace.mjs';
test('coaching note is distinct from ordinary session cues',()=>{assert.deepEqual(coachParts('Rest 90 s. Coach check-in (Dec 29): Keep clean reps.'),{cues:'Rest 90 s.',note:'Keep clean reps.'});assert.deepEqual(coachParts('Move slowly.'),{cues:'Move slowly.',note:''});assert.deepEqual(coachParts(null),{cues:'',note:''});});
test('day progress counts recorded runs and completed lifts only',()=>{const items=[{kind:'run',id:'r'},{kind:'lift',id:'l'},{kind:'lift',id:'x'}],d={r:{},l:{finished:true},x:{finished:false}};assert.deepEqual(dayProgress(items,(data,p)=>data[p.id],d),{total:3,completed:2,remaining:1});});
test('performance tabs and calendar date ranges are bounded',()=>{assert.equal(normalizeFocus('Strength'),'Strength');assert.equal(normalizeFocus('random'),'Overview');assert.equal(inWeek('2026-12-29','2026-12-28','2027-01-03'),true);assert.equal(inWeek('2027-01-04','2026-12-28','2027-01-03'),false);});

import {sleepText,wellnessDay,wellnessRows,deviceActivities} from '../modules/workspace.mjs';
import {recoverySummary,recoveryHistory} from '../modules/views.mjs';
test('recovery reads exact date, preserves HRV method, missing fields and chronological display',()=>{
 const rows=[{date:'2026-11-16',restingHR:61,hrv:74,sleepSeconds:27000},{date:'2026-11-15',hrvSDNN:41,sleepSeconds:23100},{date:'2026-11-14',restingHR:64}];
 const snapshot={wellness:{status:'ok',rows},activities:{status:'ok',rows:[{date:'2026-11-16',id:'i1'}]}};
 const c={today:'2026-11-16',selected:'2026-11-16',cloud:{connected:true},intervals:{connected:true,snapshot}};
 assert.equal(sleepText(27000),'7h 30m');assert.equal(sleepText(null),'—');
 assert.equal(wellnessDay(snapshot,'2026-11-13'),null);assert.equal(wellnessRows(snapshot,'2026-11-15').length,2);assert.equal(deviceActivities(snapshot,'2026-11-16').length,1);
 const html=recoverySummary(c);assert.match(html,/7h 30m/);assert.match(html,/61/);assert.match(html,/74/);assert.match(html,/rMSSD/);
 const old=recoverySummary(c,'2026-11-15');assert.match(old,/SDNN/);assert.doesNotMatch(old,/74/);
 const missing=recoverySummary(c,'2026-11-13');assert.match(missing,/No readings for this date/);assert.doesNotMatch(missing,/7h 30m/);
 assert.match(recoveryHistory(c),/7h 30m/);assert.match(recoveryHistory(c),/SDNN/);assert.match(recoveryHistory(c),/—/);
 assert.match(recoverySummary({...c,cloud:{connected:false}}),/Connect Intervals/);
});

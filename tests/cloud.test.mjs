import test from 'node:test';
import assert from 'node:assert/strict';
import {CloudSync,pack,mergeCloud,unpack} from '../modules/cloud.mjs';
import {TrainingStore,fresh,KEY} from '../modules/store.mjs';
const blank=()=>pack(fresh());
const run=(id,date='2026-12-27',notes='')=>({id,date,distance:2,minutes:20,seconds:0,notes});
const mem=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}};
const user={user:{id:'test-user',email:'test@example.invalid'}};
function mock(){
 let row=null,writes=0;
 const fake={get row(){return row},set row(v){row=v},get writes(){return writes},from(){let mode='read',rev,values;const query={
 select(){return query},eq(k,v){if(k==='revision')rev=v;return query},
 update(x){mode='update';values=x;return query},insert(x){mode='insert';values=x;return query},
 async maybeSingle(){return exec()},async single(){return exec()}
 };function exec(){if(mode==='read')return {data:row?structuredClone(row):null,error:null};
 if(mode==='insert'&&row)return {data:null,error:{code:'23505',message:'duplicate'}};
 if(mode==='update'&&row?.revision!==rev)return {data:null,error:null};
 writes++;row={...structuredClone(values),updated_at:new Date().toISOString()};
 return {data:structuredClone(row),error:null};}return query;
 }};
 return fake;
}
function device(server,seed=fresh(),opts={}){
 const s=mem();s.setItem(KEY,JSON.stringify(seed));const store=new TrainingStore(s);
 const cloud=new CloudSync(store,server,{online:()=>true,...opts});cloud.session=user;
 return {s,store,cloud};
}
test('pack retains schema-2 records and daily readings without volatile timestamps',()=>{
 const x=fresh();x.updated='yesterday';x.runs.push(run('a'));const p=pack(x,{'2026-12-27':{date:'2026-12-27',steps:1000}});
 assert.equal(p.training.updated,null);assert.equal(p.readings['2026-12-27'].steps,1000);assert.equal(p.training.runs[0].id,'a');
 assert.deepEqual(unpack(JSON.parse(JSON.stringify(p))),p);
 assert.throws(()=>unpack({format:'invalid'}));
});
test('first device merge preserves independent workouts from both devices',()=>{
 const l=fresh(),r=fresh();l.runs.push(run('local'));r.runs.push(run('cloud'));
 const m=mergeCloud(blank(),pack(l),pack(r));assert.equal(m.conflicts.length,0);assert.deepEqual(m.payload.training.runs.map(r=>r.id),['local','cloud']);
});
test('one-sided correction and deletion are not resurrected',()=>{
 const b=fresh();b.runs.push(run('a'),run('b'));const l=structuredClone(b),r=structuredClone(b);l.runs[0].notes='corrected';r.runs.splice(1,1);
 const m=mergeCloud(pack(b),pack(l),pack(r));assert.equal(m.conflicts.length,0);assert.deepEqual(m.payload.training.runs,[run('a','2026-12-27','corrected')]);
});
test('same record conflict does not silently overwrite and preference keeps unrelated records',()=>{
 const b=fresh();b.runs.push(run('a'));const l=structuredClone(b),r=structuredClone(b);l.runs[0].notes='local';r.runs[0].notes='remote';r.runs.push(run('new'));
 const m=mergeCloud(pack(b),pack(l),pack(r));assert.equal(m.conflicts.length,1);assert.equal(m.payload.training.runs[0].notes,'local');
 const resolved=mergeCloud(pack(b),pack(l),pack(r),'cloud');assert.equal(resolved.payload.training.runs[0].notes,'remote');assert.equal(resolved.payload.training.runs[1].id,'new');
});
test('cloud round trip restores lost device records and does not upload unchanged state',async()=>{
 const server=mock(),seed=fresh();seed.runs.push(run('one'));
 const a=device(server,seed);await a.cloud.sync();assert.equal(server.row.revision,1);assert.equal(a.cloud.status,'Cloud up to date');
 const b=device(server);await b.cloud.sync();assert.equal(b.store.data.runs[0].id,'one');assert.equal(server.writes,1);
 await a.cloud.sync();assert.equal(server.writes,1);
 b.store.data.runs[0].notes='edited';b.store.save();await b.cloud.sync();assert.equal(server.row.revision,2);
 await a.cloud.sync();assert.equal(a.store.data.runs[0].notes,'edited');assert.equal(server.writes,2);
});
test('divergent device edits pause sync until explicit matching conflict review',async()=>{
 const server=mock(),seed=fresh();seed.runs.push(run('one'));
 const a=device(server,seed),b=device(server);await a.cloud.sync();await b.cloud.sync();
 a.store.data.runs[0].notes='A';a.store.save();await a.cloud.sync();
 b.store.data.runs[0].notes='B';b.store.save();await b.cloud.sync();
 assert.equal(server.row.payload.training.runs[0].notes,'A');assert.equal(b.cloud.conflicts.length,1);
 await b.cloud.sync('local','stale');assert.equal(server.row.payload.training.runs[0].notes,'A');
 await b.cloud.sync('local',b.cloud.signature);assert.equal(server.row.payload.training.runs[0].notes,'B');
});
test('never transfer from a device linked to a different account',async()=>{
 const server=mock(),a=device(server);a.s.setItem('apex-cloud-owner-v1','other-user');await a.cloud.sync();assert.equal(server.writes,0);assert.match(a.cloud.status,/another APEX account/);
});
test('incoming changes are deferred while a form is open',async()=>{
 const server=mock(),a=device(server),seed=fresh();seed.runs.push(run('remote'));server.row={revision:1,payload:pack(seed)};
 a.cloud.canApply=()=>false;await a.cloud.sync();assert.equal(a.store.data.runs.length,0);assert.equal(server.writes,0);assert.match(a.cloud.status,/close the active form/);
});
test('offline mode keeps local records and makes no write',async()=>{
 const server=mock(),seed=fresh();seed.runs.push(run('offline'));const a=device(server,seed,{online:()=>false});await a.cloud.sync();assert.equal(server.writes,0);assert.equal(a.store.data.runs[0].id,'offline');assert.match(a.cloud.status,/Offline/);
});
test('daily readings round trip and deletion is propagated',async()=>{
 const server=mock(),a=device(server);a.s.setItem('apex-readings-1',JSON.stringify({format:'apex-readings-1',rows:[{date:'2026-12-27',steps:1234}]}));await a.cloud.sync();
 const b=device(server);await b.cloud.sync();assert.match(b.s.getItem('apex-readings-1'),/1234/);a.s.removeItem('apex-readings-1');await a.cloud.sync();await b.cloud.sync();assert.equal(b.s.getItem('apex-readings-1'),null);
});

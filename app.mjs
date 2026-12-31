import {hasLimiter,limiterBoxes,limiterFields,readLimiterBoxes,restoreLimiterBoxes,exclusiveNone} from './modules/feedback.mjs';
import {adaptiveDecision} from './modules/adaptive-coach.mjs';
import {readArchive,saveArchive,validateArchive} from './modules/athlete-intelligence.mjs';
import {candidates,deviceLink,linkFits,usedActivity,prefillDevice,picker as devicePicker,deviceSummary,activityKind} from './modules/device-match.mjs';
import {key,metrics,parseRows,readings,line,dayTools,prompt,runLine} from './modules/review.mjs';
import {pace as pacerTick} from './modules/pacer.mjs';
import {designer,preview,priorRound} from './modules/coach.mjs';
import {hybrid} from './modules/hybrid.mjs';
import {current,hasBlocks,pending,summary} from './modules/blocks.mjs';
import {picture,instructions,report} from './modules/field.mjs';
import {partsFromInputs,hasRecordedParts,validateRunTotals,timeText} from './modules/run-logging.mjs';
import {workoutResult} from './modules/run-ui.mjs';
import {TrainingStore,mergeData,resolveConflict,validateData,KEY} from './modules/store.mjs';
import {localDate,pretty,uid,stamp,pace,elapsed,validDate,pad,plus} from './modules/dates.mjs';
import {scheduleAt,logFor,moveSession,warningsAt,templateAt,blockPhase,runKind} from './modules/schedule.mjs';
import {catalog,profile,measurementFor,mobility,unitLabel,slug} from './modules/exercises.mjs';
import {priorExercise,completedSets} from './modules/analytics.mjs';
import {RestTimer} from './modules/timer.mjs';
import {GitBackup} from './modules/backup.mjs';
import {CloudSync} from './modules/cloud.mjs';
import {IntervalsSync} from './modules/intervals.mjs';
import {CLOUD_URL,CLOUD_KEY} from './modules/cloud-config.mjs';
import {esc,icon,btn,field,select} from './modules/ui.mjs';
import {loadText,loggingMode,supersetNext,debrief} from './modules/training.mjs';
import {views} from './modules/views.mjs';
const app=document.querySelector('#app'),store=new TrainingStore(localStorage),timer=new RestTimer(localStorage),backup=new GitBackup(store);
let zone=localStorage.getItem('training-log-timezone')||'Device local';
function applyTheme(value){const theme=value==='dark'?'dark':'light';document.documentElement.dataset.theme=theme;document.querySelector('meta[name=theme-color]')?.setAttribute('content',theme==='dark'?'#08151d':'#f3f5f2');return theme;}
applyTheme(localStorage.getItem('apex-theme'));
const today=()=>localDate(new Date(),zone==='Device local'?undefined:zone);
const state={page:'today',selected:today(),weekShift:0,activeLift:null,activeMobility:0,session:null,editRunId:null,editCardioId:null,query:'',group:'All',equipment:'All',libraryMode:null,onlyMatching:true,exercise:null,trendExercise:null,runTrendType:'All',runMetric:'Distance',openExercise:null,standalone:matchMedia('(display-mode: standalone)').matches||!!navigator.standalone,offlineReady:false,updateReady:false};
let dialogAction=null,toastJob=null,swRegistration=null,lastToday=today(),editProtected=new Set(),lastRenderPage=null;
const credentialEditing=()=>['intervals-key','cloud-email','cloud-password','token'].includes(document.activeElement?.id);
let cloudClient=null;
try{if(globalThis.supabase)cloudClient=globalThis.supabase.createClient(CLOUD_URL,CLOUD_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'pkce'}});}catch{}
let cloudUI='';
const cloud=new CloudSync(store,cloudClient,{
 canApply:()=>!['lift','run','cardio','routine','exercise'].includes(state.page)&&!document.querySelector('dialog[open]')&&!credentialEditing(),
 onApplied:()=>render({keepScroll:true}),
 onChange:()=>{
  savedStatus();
  const marker=String(cloud.connected)+':'+(cloud.signature||'');
  if(marker!==cloudUI){cloudUI=marker;if(state.page==='settings'&&!document.querySelector('dialog[open]')&&!credentialEditing())render({keepScroll:true});if(!cloud.connected)intervals.reset();else intervals.refresh(today());}
 }
});

const intervals=new IntervalsSync(cloudClient,()=>cloud.session?.user?.id,()=>{if(['lift','run','cardio'].includes(state.page))refreshDevicePicker();if(['today','settings','progress','plan','history'].includes(state.page)&&!document.querySelector('dialog[open]')&&!['intervals-key','cloud-email','cloud-password','token'].includes(document.activeElement?.id))render({keepScroll:true});});
function context(){return {...state,data:store.data,store,timer,backup,cloud,intervals,athlete:readArchive(localStorage),today:today()};}
function savedStatus(){const el=document.querySelector('#save-state');if(el){el.innerHTML=`<i class="save-dot ${store.error?'error':''}"></i>${store.error?'Not saved':navigator.onLine?'Saved locally':'Saved offline'}`;el.title=store.error||'Records saved on this browser. See Settings for backup status.';}const status=document.querySelector('#sync-status');if(status)status.textContent=backup.status;const c=document.querySelector('#cloud-status');if(c)c.textContent=cloud.status;const last=document.querySelector('#cloud-last');if(last)last.textContent=cloud.lastAt?'Last cloud sync: '+new Date(cloud.lastAt).toLocaleString():'No cloud sync confirmed on this device';if(el&&cloud.status==='Cloud up to date'&&navigator.onLine&&!store.error)el.innerHTML='<i class="save-dot"></i>Cloud synced';}
function toast(message){document.getElementById('toast')?.remove();const el=document.createElement('div');el.id='toast';el.className='toast';el.setAttribute('role','status');el.textContent=message;document.body.append(el);clearTimeout(toastJob);toastJob=setTimeout(()=>el.remove(),4500);}
function save(){const ok=store.save();savedStatus();if(!ok)toast(store.error||'Records could not be saved. Export a backup.');return ok;}
function clock(){const e=document.querySelector('#clock');if(e)e.textContent=new Intl.DateTimeFormat('en-US',{...(zone==='Device local'?{}:{timeZone:zone}),hour:'numeric',minute:'2-digit'}).format(new Date());}
function render({keepScroll=false}={}){const y=scrollY,disclosures=new Map(lastRenderPage===state.page?[...app.querySelectorAll('details[data-disclosure]')].map(d=>[d.dataset.disclosure,d.open]):[]),navPage=({session:state.sessionFrom||'plan',routine:'library',exercise:'library',mobility:'library',lift:state.workoutFrom||'today',run:state.workoutFrom||'today',cardio:state.workoutFrom||'today'})[state.page]||state.page;lastRenderPage=state.page;const nav=[['today','Today'],['plan','Plan'],['history','History'],['progress','Progress'],['library','Library']];app.innerHTML=`<div class="shell"><header class="top"><div class="brand"><img src="./apex-icon.svg" width="34" height="34" alt=""><div><span>APEX</span><span class="save-state" id="save-state"></span></div></div><div class="top-tools">${['lift','run'].includes(state.page)?'<span id="clock" class="quiet"></span>':''}${btn(icon('settings'),'nav','icon-button','data-page="settings" aria-label="Settings"')}</div></header><main id="main" class="main" tabindex="-1">${store.error?`<div class="save-banner" role="alert">${esc(store.error)} ${btn('Export records','export','button text compact')}</div>`:''}${views[state.page]?.(context())||views.today(context())}</main><nav class="bottom" aria-label="Main navigation">${nav.map(([id,label])=>`<button data-action="nav" data-main-nav="1" data-page="${id}" class="${navPage===id?'active':''}" ${navPage===id?'aria-current="page"':''}>${icon(id)}<span>${label}</span></button>`).join('')}</nav></div>`;for(const d of app.querySelectorAll('details[data-disclosure]'))if(disclosures.has(d.dataset.disclosure))d.open=disclosures.get(d.dataset.disclosure);savedStatus();clock();if(state.page==='lift'&&app.querySelector('.block-board'))tickTimer();if(state.page==='run'){restoreRunDraft();pacerTick();}if(keepScroll)scrollTo(0,y);else scrollTo(0,0);}
function go(page){if(page!=='history')state.lastRunId=null;state.page=page;if(page!=='library'&&page!=='exercise')state.libraryMode=null;if(page==='today')state.session=null;render();if(['today','settings','progress','plan','history'].includes(page))intervals.refresh(today());}
function protectEdit(kind,r,reason){const k=kind+':'+r.id;if(editProtected.has(k))return true;if(!store.audit(kind,r,reason)){toast(store.error);return false;}editProtected.add(k);r.revisedAt=stamp();return true;}
function activeLog(){return store.data.lifts.find(l=>l.id===state.activeLift);}
function findPlan(kind,date,source){return scheduleAt(store.data,kind,date).find(p=>p.source===source);}
function startLift(date,source){state.workoutFrom=state.page==='session'?state.sessionFrom||'plan':state.page==='history'?'history':state.page==='plan'?'plan':'today';const p=findPlan('lift',date,source);if(!p){toast('This workout is no longer scheduled here.');return;}state.selected=date;state.session=p;let l=logFor(store.data,p);if(!l){const phase=blockPhase(source);l={id:uid(),planId:p.id,sourceDate:source,date,session:p.info.name,prepVersion:source>='2027-01-01'?3:2,role:p.info.role,gym:p.info.gym,focus:p.info.focus,coach:p.info.coach||'',created:stamp(),updated:stamp(),finished:false,logMode:date<today()?'backfill':'live',stages:{warmup:[],cooldown:[]},notes:'',exercises:p.info.moves.map(m=>{const preferred=store.data.notes['variant:'+m[0]],e=catalog.find(x=>x.id===preferred)||profile(m[0]),name=preferred?e.name:m[0],prev=priorExercise(store.data,e.id,name,date),unit=m[8]||(/seconds/i.test(m[4])?'sec':/meters/i.test(m[4])?'m':/minutes/i.test(m[4])?'min':e.unit),count=phase.reduce&&['Strength','Muscle','Accessory','Unilateral'].includes(m[5])?Math.max(1,m[1]-1):m[1];return {name,exerciseId:e.id,pattern:e.pattern,equipment:e.equipment,category:m[5],superset:m[6],rest:m[7],tip:m[4],unit,loadBasis:prev?.exercise.loadBasis,repBasis:prev?.exercise.repBasis,target:m[2],sets:Array.from({length:count},(_,j)=>({weight:(m[5]?.startsWith('C')&&p.info.moves.some(q=>q[4]?.startsWith('WOD · ')))?0:(m[8]?priorRound(prev?.exercise,j,unit):prev?.exercise.sets.filter(s=>s.done&&s.kind!=='warmup').at(-1))?.weight??0,reps:m[2],done:false}))};})};store.data.lifts.push(l);if(!save()){store.data.lifts=store.data.lifts.filter(x=>x.id!==l.id);return;}}resetBoard(l);state.activeLift=l.id;state.openExercise=null;state.page='lift';if(hasBlocks(l)&&completedSets(l).length&&!l.finished)showRound();else render();}
function exportJSON(value,filename='training-log-'+today()+'.json'){const blob=new Blob([typeof value==='string'?value:JSON.stringify(value,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);}
function modal(title,body,onAction){document.getElementById('dialog')?.remove();const d=document.createElement('dialog');d.id='dialog';d.className='modal';d.setAttribute('aria-labelledby','modal-title');d.innerHTML=`<div class="modal-head"><h2 id="modal-title">${esc(title)}</h2>${btn(icon('close'),'modal-close','icon-button','aria-label="Close dialog"')}</div>${body}`;document.body.append(d);dialogAction=onAction;d.addEventListener('close',()=>{if(!document.querySelector('dialog[open]'))dialogAction=null;d.remove();});d.addEventListener('click',async e=>{const b=e.target.closest('[data-action]');if(!b)return;if(b.dataset.action==='modal-close')d.close();else try{await dialogAction?.(b,d);}catch(err){toast(err.message);}});d.showModal();}
function guide(name){const e=store.data.customExercises.find(x=>x.name===name)||profile(name);modal(name,`${picture(name)}<div class="compact-summary"><span class="pill orange">${esc(e.pattern.replaceAll('-',' '))}</span><span class="pill blue">${esc(e.equipment)}</span></div><ol class="guide-steps">${instructions(name,e.steps).map((s,i)=>`<li><span>${i+1}</span>${esc(s)}</li>`).join('')}</ol><p class="note">Use a comfortable range and manageable load. This guide is available offline.</p>${btn('Got it','modal-close','button primary full')}`);}
function chooseLibrary(index){const l=activeLog();if(!l)return;state.libraryMode={logId:l.id,replace:index};state.group='All';state.equipment='All';state.query='';state.onlyMatching=true;state.page='library';render();}
function applyExercise(){const intent=state.libraryMode,e=state.exercise,l=store.data.lifts.find(l=>l.id===intent?.logId);if(!intent||!l||!e)return;const previous=intent.replace!==null?l.exercises[intent.replace]:null;if(previous&&previous.pattern!==e.pattern&&!confirm('This changes the movement pattern from '+previous.pattern+' to '+e.pattern+'. Use it anyway?'))return;if(!store.audit('lift',l,previous?'Exercise substitution':'Add exercise'))return toast(store.error);const p=priorExercise(store.data,e.id,e.name,l.date),unit=e.unit,remain=previous?.sets.filter(s=>!s.done).length||3,target=unit==='reps'?(previous?.target||8):unit==='sec'?30:unit==='m'?20:10;const next={rest:previous?.rest,superset:previous?.superset,roundOffset:(previous?.roundOffset||0)+(previous?.sets.filter(s=>s.done).length||0),name:e.name,exerciseId:e.id,pattern:e.pattern,equipment:e.equipment,unit,loadBasis:p?.exercise.loadBasis,repBasis:p?.exercise.repBasis,category:previous?.category||e.group,target,tip:(previous?.tip?.match(/^WOD · [^|]+ \| [^|]+ \| /)?.[0]||'')+e.steps[0],sets:Array.from({length:remain},()=>({weight:p?.exercise.sets.filter(s=>s.done&&s.kind!=='warmup').at(-1)?.weight??0,reps:target,done:false})),...(previous?{substitutionFor:previous.name}:{})};if(previous)store.data.notes['substitution:'+previous.exerciseId]=e.id;if(previous){const done=previous.sets.filter(s=>s.done);if(done.length){previous.sets=done;previous.substitutedRemaining=true;l.exercises.splice(intent.replace+1,0,next);state.openExercise=intent.replace+1;}else{l.exercises[intent.replace]=next;state.openExercise=intent.replace;}}else{l.exercises.push(next);state.openExercise=l.exercises.length-1;}l.updated=stamp();save();state.libraryMode=null;state.activeLift=l.id;state.page='lift';render();}
function updateCounts(){const l=activeLog();if(!l)return;const n=completedSets(l).length,t=l.exercises.reduce((a,e)=>a+e.sets.length,0);const e=document.querySelector('#set-count');if(e)e.textContent=`${n} / ${t} sets`;const bar=document.querySelector('#lift-progress');if(bar)bar.style.width=(t?n/t*100:0)+'%';document.querySelectorAll('.exercise-box').forEach(el=>{const e=l.exercises[+el.dataset.exerciseIndex],done=e.sets.filter(s=>s.done).length,x=el.querySelector('.exercise-status');x.innerHTML=done===e.sets.length?icon('check'):done+'/'+e.sets.length;x.classList.toggle('complete',done===e.sets.length);});}
const runDraftKey=()=>`training-log-run-draft:${state.editRunId||state.session?.id||state.selected}`;
function formDevice(kind){
 const el=document.getElementById((kind==='run'?'r':'c')+'-device');
 try{return el?JSON.parse(el.value):null;}catch{return null;}
}
function matchState(kind){
 const prefix=kind==='run'?'r':'c',record=kind==='lift'?activeLog():kind==='run'?store.data.runs.find(r=>r.id===state.editRunId):store.data.cardio?.find(r=>r.id===state.editCardioId);
 const date=kind==='lift'?record?.date:document.getElementById(prefix+'-date')?.value;
 return {kind,prefix,record,date,linked:kind==='lift'?record?.deviceActivity:formDevice(kind)};
}
function refreshDevicePicker(){
 const el=document.getElementById('device-match');if(!el)return;const m=matchState(el.dataset.kind);
 el.innerHTML=devicePicker({data:store.data,snapshot:intervals.snapshot,date:m.date,kind:m.kind,recordId:m.record?.id,linked:m.linked,connected:!!(cloud.connected&&intervals.connected)});
}
function validateDevice(link,date,kind,recordId,type){
 if(!link)return null;
 const clean=deviceLink(link);
 if(!clean||!linkFits(clean,date,kind))throw Error('Garmin link does not match this activity date or type. Remove the link or restore the date.');
 if(kind==='cardio'&&activityKind(clean.type)!==type)throw Error('Garmin activity type differs from the selected type. Remove the link or choose the matching type.');
 if(usedActivity(store.data,clean.id,recordId))throw Error('This Garmin activity is already linked to another workout.');
 return clean;
}
function saveDeviceDraft(){try{localStorage.setItem(runDraftKey(),JSON.stringify(runValues()));}catch{toast('Run draft could not be saved.');}}
function useDevice(b){
 const kind=b.dataset.kind,m=matchState(kind);
 if(!cloud.connected||!intervals.connected||m.linked)return;
 const row=candidates(store.data,intervals.snapshot,m.date,kind,m.record?.id).find(r=>r.id===b.dataset.id);
 if(!row)return toast('No longer available or already linked.');
 const link=deviceLink(row);
 if(kind==='lift'){
  if(!m.record)return;
  if(m.record.finished&&!protectEdit('lift',m.record,'Link Garmin activity'))return;
  m.record.deviceActivity=link;m.record.updated=stamp();if(!save())return;
 }else{
  const prefix=m.prefix,get=id=>document.getElementById(prefix+'-'+id),values={distance:get('distance').value,minutes:get('minutes').value,seconds:get('seconds').value,avgHR:get('hr').value,type:get('type').value};
  const next=prefillDevice(values,link,kind,kind==='cardio'?get('unit').value:'mi');
  for(const [key,id] of Object.entries({distance:'distance',minutes:'minutes',seconds:'seconds',avgHR:'hr',...(kind==='cardio'?{type:'type'}:{})}))if(next[key]!=null)get(id).value=next[key];
  get('device').value=JSON.stringify(link);
  if(kind==='run'){runPacePreview();saveDeviceDraft();for(const id of ['distance','hr']){const panel=get(id).closest('details');if(panel)panel.open=true;}}
 }
 refreshDevicePicker();toast(kind==='lift'?'Garmin linked · sets unchanged':'Garmin linked · review populated fields');
}
function unlinkDevice(b){
 const kind=b.dataset.kind,m=matchState(kind);if(!m.linked)return;
 if(kind==='lift'){if(m.record.finished&&!protectEdit('lift',m.record,'Remove Garmin link'))return;m.record.deviceActivity=null;m.record.updated=stamp();if(!save())return;}
 else{document.getElementById(m.prefix+'-device').value='null';if(kind==='run')saveDeviceDraft();}
 refreshDevicePicker();toast('Link removed · recorded measurements kept');
}
function runValues(){const get=id=>document.getElementById(id)?.value??'';return {device:formDevice('run'),date:get('r-date'),distance:get('r-distance'),minutes:get('r-minutes'),seconds:get('r-seconds'),runType:get('r-type'),surface:get('r-surface'),...limiterFields(readLimiterBoxes(document.getElementById('r-limiter'))),avgHR:get('r-hr'),cadence:get('r-cad'),effort:get('r-effort'),notes:get('r-notes'),parts:[...document.querySelectorAll('.planned-part')].map(el=>({key:el.dataset.part,time:get('part-time-'+el.dataset.part),distance:get('part-distance-'+el.dataset.part)}))};}
function restoreRunDraft(){try{const d=JSON.parse(localStorage.getItem(runDraftKey())||'null');if(d){if(Object.hasOwn(d,'device'))document.getElementById('r-device').value=JSON.stringify(d.device);for(const [k,id] of Object.entries({date:'r-date',distance:'r-distance',minutes:'r-minutes',seconds:'r-seconds',runType:'r-type',surface:'r-surface',avgHR:'r-hr',cadence:'r-cad',effort:'r-effort',notes:'r-notes'})){const e=document.getElementById(id);if(e&&d[k]!==undefined)e.value=d[k];}restoreLimiterBoxes(document.getElementById('r-limiter'),d);for(const part of d.parts||[]){const t=document.getElementById('part-time-'+part.key),m=document.getElementById('part-distance-'+part.key);if(t)t.value=part.time||'';if(m)m.value=part.distance||'';}runPacePreview();refreshDevicePicker();}}catch{toast('Run draft could not be restored.');}}
function enteredWorkout(v){const el=document.getElementById('planned-parts');if(!el)return null;const old=store.data.runs.find(r=>r.id===state.editRunId),w=partsFromInputs(el.dataset.planId,v.parts,old?.workout);return hasRecordedParts(w)?w:null;}
function runPacePreview(){const v=runValues(),el=document.getElementById('run-pace');if(el)el.textContent=pace(Number(v.distance),Number(v.minutes)*60+Number(v.seconds));const summary=document.getElementById('part-summary');if(summary){try{const w=enteredWorkout(v);summary.innerHTML=w?workoutResult(w):'<p class="note">Completed work will appear here as you enter times.</p>';}catch(e){summary.textContent=e.message;}}}
async function submitRun(form){if(!form.reportValidity())return;const v=runValues();let workout,totals,device;try{device=validateDevice(v.device,v.date,'run',state.editRunId);if(!validDate(v.date))throw Error('Choose a valid training date.');workout=enteredWorkout(v);totals=validateRunTotals(v.distance,v.minutes,v.seconds,workout);}catch(e){const el=document.getElementById('run-error');el.hidden=false;el.textContent=e.message;return;}const old=store.data.runs.find(r=>r.id===state.editRunId);if(old&&!protectEdit('run',old,'Correct run entry'))return;const p=state.session?.kind==='run'?state.session:null,record={...(old||{}),id:old?.id||uid(),date:v.date,...totals,workout,deviceActivity:device,effort:v.effort?Number(v.effort):null,avgHR:v.avgHR?Number(v.avgHR):null,cadence:v.cadence?Number(v.cadence):null,notes:v.notes,runType:v.runType,surface:v.surface==='Outdoor'?'outdoor':v.surface==='Indoor'?'indoor':null,...limiterFields(v.limiters),source:device?'garmin-linked':'garmin-manual',created:old?.created||stamp(),updated:stamp(),...(p?{planId:p.id,sourceDate:p.source,title:p.info[0]}:workout?{planId:workout.planId,title:workout.title}:{})};const samePlan=!old&&record.planId&&store.data.runs.find(r=>r.planId===record.planId);if(samePlan){toast('Already logged · Edit in History');return;}if(record.planId&&record.sourceDate&&record.date!==(store.data.moves.run[record.sourceDate]||record.sourceDate)){if(record.date===record.sourceDate)delete store.data.moves.run[record.sourceDate];else store.data.moves.run[record.sourceDate]=record.date;store.data.moveState.run[record.sourceDate]={target:record.date===record.sourceDate?null:record.date,updated:stamp()};}if(old)store.data.runs[store.data.runs.findIndex(r=>r.id===old.id)]=record;else store.data.runs.push(record);if(save()){localStorage.removeItem(runDraftKey());state.selected=record.date;state.editRunId=null;toast(old?'Run updated':'Run saved');state.lastRunId=record.id;go('history');}}
function moveDialog(){const p=state.session;if(!p)return;modal('Move workout',`${field('New training date','move-date',p.date,'date','required')}<div id="move-warnings"></div><p class="note">Multiple sessions can share a day. Recovery warnings are a planning check, not automatic coaching.</p>${btn('Move session','move-confirm','button primary full')}`,async(b,d)=>{if(b.dataset.action!=='move-confirm')return;const target=d.querySelector('#move-date').value;if(!validDate(target))throw Error('Choose a valid training date.');if(!store.snapshot('Before rescheduling'))throw Error(store.error);moveSession(store.data,p,target);if(save()){d.close();state.selected=target;state.weekShift=0;toast('Workout moved');go('plan');}});const input=document.getElementById('move-date');input.addEventListener('change',()=>{const preview=structuredClone(store.data);try{moveSession(preview,p,input.value);document.getElementById('move-warnings').innerHTML=warningsAt(preview,input.value).map(w=>`<div class="warning">${esc(w)}</div>`).join('');}catch(e){document.getElementById('move-warnings').textContent=e.message;}});}
function customDialog(){modal('Custom exercise',`${field('Exercise name','custom-name','','text','maxlength="100" required')}${select('Movement pattern','custom-pattern',[...new Set(catalog.map(e=>e.pattern))],'horizontal-push')}${select('Measurement','custom-unit',['reps','sec','m','min'],'reps')}${field('Equipment','custom-equipment','','text','maxlength="50"')}<label class="field"><span>Your technique notes</span><textarea id="custom-guide" rows="3" placeholder="Setup, movement, and finish"></textarea></label>${btn('Save exercise','custom-save','button primary full')}`,(b,d)=>{if(b.dataset.action!=='custom-save')return;const name=d.querySelector('#custom-name').value.trim(),steps=d.querySelector('#custom-guide').value.trim();if(!name||!steps)throw Error('Add a name and technique notes.');const e={id:'custom-'+uid(),name,group:'Custom',equipment:d.querySelector('#custom-equipment').value.trim()||'Other',pattern:d.querySelector('#custom-pattern').value,unit:d.querySelector('#custom-unit').value,steps:steps.split('\n').filter(Boolean)};store.data.customExercises.push(e);if(save()){d.close();render();toast('Exercise saved');}});}
function unitsDialog(i){const l=activeLog(),e=l.exercises[i];modal('Set measurement',`<p>Correct the meaning of the recorded number. Existing values stay unchanged; no conversion is assumed.</p>${select('Measurement unit','set-unit',['reps','sec','m','min'],measurementFor(e))}${btn('Save units','units-save','button primary full')}`,(b,d)=>{if(b.dataset.action==='units-save'){if(!store.audit('lift',l,'Correct measurement unit'))return toast(store.error);e.unit=d.querySelector('#set-unit').value;save();d.close();state.openExercise=i;render({keepScroll:true});}});}
function conflictDialog(i){const conflict=store.data.conflicts[i];modal('Review backup conflict',`<p>Choose the record to use. Both versions remain in revision history.</p><h3>This device</h3><pre class="conflict-code">${esc(JSON.stringify(conflict.local,null,2))}</pre><h3>Incoming backup</h3><pre class="conflict-code">${esc(JSON.stringify(conflict.incoming,null,2))}</pre><div class="actions">${btn('Keep this device','conflict-local','button secondary')}${btn('Use incoming','conflict-incoming','button primary')}</div>`,(b,d)=>{if(!['conflict-local','conflict-incoming'].includes(b.dataset.action))return;if(!store.snapshot('Before conflict resolution'))return toast(store.error);resolveConflict(store.data,i,b.dataset.action==='conflict-incoming');save();d.close();render();});}
function measurementDialog(id){const old=store.data.measurements.find(r=>r.id===id),preferred=store.data.notes.profile?.weightUnit||'lb';modal(old?'Correct measurement':'Body measurements',`${field('Training date','measure-date',old?.date||today(),'date','required')}${field('Bodyweight','measure-weight',old?.weight??'','number','min="1" max="2000" step=".1" inputmode="decimal"')}${select('Weight unit','measure-unit',['lb','kg'],old?.weightUnit||preferred)}${field('Waist · inches','measure-waist',old?.waist??'','number','min="1" max="200" step=".1" inputmode="decimal"')}${btn('Save measurements','measure-save','button primary full')}`,(b,d)=>{if(b.dataset.action!=='measure-save')return;const date=d.querySelector('#measure-date').value,weight=d.querySelector('#measure-weight').value,waist=d.querySelector('#measure-waist').value;if(!validDate(date)||(!weight&&!waist)||weight&&!(+weight>0&&+weight<=2000)||waist&&!(+waist>0&&+waist<=200))throw Error('Enter a valid date and at least one positive measurement.');if(old&&!store.audit('measurement',old,'Correct body measurement'))throw Error(store.error);const record={...(old||{}),id:old?.id||uid(),date,weight:weight?+weight:null,weightUnit:d.querySelector('#measure-unit').value,waist:waist?+waist:null,updated:stamp()};if(old)store.data.measurements[store.data.measurements.indexOf(old)]=record;else store.data.measurements.push(record);if(save()){d.close();render();}});}
function profileDialog(){const p=store.data.notes.profile||{};modal('Personal profile',`${field('Name · optional','profile-name',p.name||'','text','maxlength="80" autocomplete="given-name"')}${select('Bodyweight display','profile-unit',['lb','kg'],p.weightUnit||'lb')}${btn('Save profile','profile-save','button primary full')}`,(b,d)=>{if(b.dataset.action!=='profile-save')return;store.data.notes.profile={...p,name:d.querySelector('#profile-name').value.trim(),weightUnit:d.querySelector('#profile-unit').value};if(save()){d.close();render();}});}
function exerciseSetup(i){const l=activeLog(),e=l.exercises[i];modal('Exercise setup',`${e.name==='Goblet or front squat'?select('Squat variation','exercise-variant',['Unspecified','Goblet squat','Front squat'],'Unspecified'):''}${select('Load convention','load-basis',['Default','Total load','Per hand','Landmine plates only','Assistance','Added bodyweight'],({'total':'Total load','per-hand':'Per hand','plates':'Landmine plates only','assistance':'Assistance','bodyweight':'Added bodyweight'})[e.loadBasis]||'Default')}${select('Repetition convention','rep-basis',['Unspecified','Per side','Total repetitions'],e.repBasis==='per-side'?'Per side':e.repBasis==='total'?'Total repetitions':'Unspecified')}${field('Target per set','exercise-target',e.target||e.sets[0]?.reps||8,'number','min="1" max="10000" step="1"')}<p class="note">Clarify what your numbers mean. Existing set values are not converted or overwritten.</p>${btn('Save setup','setup-save','button primary full')}`,(b,d)=>{if(b.dataset.action!=='setup-save')return;const target=+d.querySelector('#exercise-target').value;if(!Number.isInteger(target)||target<1||target>10000)throw Error('Enter a positive target.');if(!store.audit('lift',l,'Clarify exercise setup'))throw Error(store.error);e.loadBasis=({'Total load':'total','Per hand':'per-hand','Landmine plates only':'plates','Assistance':'assistance','Added bodyweight':'bodyweight'})[d.querySelector('#load-basis').value]||null;e.repBasis=({'Per side':'per-side','Total repetitions':'total'})[d.querySelector('#rep-basis').value]||null;e.target=target;const variant=d.querySelector('#exercise-variant')?.value;if(variant&&variant!=='Unspecified'){e.originalName=e.originalName||e.name;e.name=variant;const p=profile(variant);e.exerciseId=p.id;e.equipment=p.equipment;store.data.notes['variant:'+e.originalName]=p.id;}l.updated=stamp();if(save()){d.close();state.openExercise=i;render({keepScroll:true});}});}
function pairDialog(i){const l=activeLog(),e=l.exercises[i],choices=l.exercises.map((x,j)=>j===i?'':`<option value="${j}" ${x.superset&&x.superset===e.superset?'selected':''}>${esc(x.name)}</option>`).join('');modal('Pair a superset',`<label class="field"><span>Alternate with</span><select id="pair-exercise"><option value="">Unpaired</option>${choices}</select></label><p class="note">Complete A1, then A2. The rest timer starts after both sets in the round.</p>${btn('Save pairing','pair-save','button primary full')}`,(b,d)=>{if(b.dataset.action!=='pair-save')return;const value=d.querySelector('#pair-exercise').value,j=value===''?null:+value;if(!store.audit('lift',l,'Change superset pairing'))throw Error(store.error);const oldPair=e.superset;for(const x of l.exercises)if(oldPair&&x.superset===oldPair)x.superset=null;if(j!==null){const other=l.exercises[j],old=other.superset;for(const x of l.exercises)if(old&&x.superset===old)x.superset=null;e.superset=uid();other.superset=e.superset;}else e.superset=null;l.updated=stamp();if(save()){d.close();state.openExercise=i;render({keepScroll:true});}});}
function repeatPrevious(i){const l=activeLog(),e=l.exercises[i],p=priorExercise(store.data,e.exerciseId||profile(e.name).id,e.name,l.date);if(!p)return toast('No previous completed session.');if(e.sets.some(s=>s.done))return toast('Repeat previous sets before completing any sets.');if(!store.audit('lift',l,'Repeat previous sets'))return toast(store.error);e.sets=p.exercise.sets.filter(s=>s.done&&s.kind!=='warmup').map(s=>({weight:s.weight,reps:s.reps,kind:'working',done:false}));e.loadBasis=p.exercise.loadBasis;e.repBasis=p.exercise.repBasis;l.updated=stamp();if(save()){state.openExercise=i;render({keepScroll:true});}}
function exerciseStatus(i){const l=activeLog(),e=l.exercises[i];modal('Exercise status',`<p>${esc(e.name)}</p><div class="actions">${btn('Skipped','status-skipped','button secondary')}${btn('Log later','status-unrecorded','button secondary')}${btn('Continue exercise','status-active','button primary')}</div>`,(b,d)=>{if(!b.dataset.action.startsWith('status-'))return;if(!store.audit('lift',l,'Change exercise status'))throw Error(store.error);e.status=b.dataset.action.slice(7);l.updated=stamp();if(save()){d.close();state.openExercise=i;render({keepScroll:true});}});}
function review(date,span=1){
 const end=span===1?date:plus(date,6);
 const value=report(store.data,date,end);
 modal('Training review',`<p class="note">${date} – ${end} · Only the records shown below are shared.</p>
 <textarea readonly rows="10" style="width:100%" aria-label="Review preview">${esc(value)}</textarea>
 <div class="actions">${btn('Share','share','button primary')}${btn('Copy','copy','button secondary')}${btn('JSON','file','button secondary')}</div><p aria-live="polite" id="feedback"></p>`,async(b,d)=>{
 const out=d.querySelector('#feedback');
 if(b.dataset.action==='file')return exportJSON(JSON.parse(value),'review-'+date+'-'+end+'.json');
 if(b.dataset.action==='share'&&navigator.share){try{await navigator.share({title:'Training review',text:value});return;}catch(e){if(e.name==='AbortError')return;}}
 try{await navigator.clipboard.writeText(value);out.textContent='Copied';}catch{d.querySelector('textarea').select();out.textContent='Select Copy from the text menu.';}
 });
}
function resetBoard(l){
 if(!l.finished&&!l.prepVersion&&!l.stages?.warmup?.length&&!l.stages?.cooldown?.length)l.prepVersion=2;
 state.fullEditor=false;state.blockKey=null;state.roundIndex=null;
 if(hasBlocks(l)){
  const {list}=current(l,state);
  const group=list.find(b=>b.key===l.cursor?.key);
  if(group?.rounds[l.cursor?.round]?.some(pending)){state.blockKey=group.key;state.roundIndex=l.cursor.round;}
 }
 if(hasBlocks(l)&&!timer.until){timer.set(current(l,state).g.rest);state.clockTitle='Rest';}
}
function showRound(){
 render({keepScroll:true});
 document.querySelector('.block-board')?.scrollIntoView({block:'start'});
}
function rememberRound(l){
 if(l.finished)return;
 const {g,r}=current(l,state);
 l.cursor={key:g.key,round:r};
 l.updated=stamp();save();
}
function advance(l,el,checked){
 const {list,g,r}=current(l,state),round=g.rounds[r];
 state.blockKey=g.key;state.roundIndex=r;
 const open=round.some(pending);
 if(checked&&!open&&!l.finished){
  const remaining=g.rounds.findIndex(a=>a.some(pending));
  const next=remaining>=0?g:list.find(b=>b.rounds.some(a=>a.some(pending)));
  if(next){state.blockKey=next.key;state.roundIndex=next.rounds.findIndex(a=>a.some(pending));}
 }
 if(!l.finished&&loggingMode(l)==='live'){
  state.clockTitle='Rest';timer.set(g.rest);
  if(checked&&(g.between||!open)&&list.some(b=>b.rounds.some(a=>a.some(pending))))timer.toggle();
 }
 rememberRound(l);
 if(!open&&checked&&!list.some(b=>b.rounds.some(a=>a.some(pending)))){render({keepScroll:true});document.querySelector('.lift-finish-area')?.scrollIntoView({block:'start',behavior:'smooth'});}else if(!open&&checked)showRound();else{
  render({keepScroll:true});
  if(checked)document.querySelector('.movement.focus')?.scrollIntoView({block:'nearest'});
 }
}
function daily(date){
 const map=readings(),row=map[date]||{};
 modal('Daily readings',`<p class="note">${cloud.connected?'Cloud sync enabled':'This device only'} · ${Object.keys(map).length} days</p>
 ${field('Date','reading-date',date,'date')}
 <div class="reading-grid">${metrics.map(([k,label,max])=>field(label,'reading-'+k,row[k],'number','min="0" max="'+max+'" step="any" inputmode="decimal"')).join('')}</div>
 <p id="reading-status" role="status"></p>
 ${btn('Save','save','button primary full')}
 <div class="actions">${btn('Import JSON','import','button secondary compact')}${Object.keys(map).length?btn('Export readings','download','button secondary compact'):''}</div>
 <input hidden type="file" id="reading-file" accept=".json,application/json">
 <details><summary>History</summary>${Object.keys(map).sort().reverse().map(t=>btn(t+' · '+line(map[t]),'pick','button text full reading-line','data-date="'+t+'"')).join('')}</details>`,(b,d)=>{
 const action=b.dataset.action;
 if(action==='pick')return daily(b.dataset.date);
 if(action==='import')return d.querySelector('#reading-file').click();
 if(action==='download')return exportJSON({format:key,rows:Object.values(readings())},'APEX-readings.json');
 if(action!=='save')return;
 const entry={date};
 for(const [k] of metrics){
  const input=d.querySelector('#reading-'+k);
  if(!input.reportValidity())return;
  if(input.value!=='')entry[k]=input.valueAsNumber;
 }
 try{
  const next=readings();
  if(Object.keys(entry).length===1){
   if(!next[date])throw Error('Enter a reading');
   if(!confirm('Clear readings for '+date+'?'))return;
   delete next[date];
  }else Object.assign(next,parseRows({format:key,rows:[entry]}));
  persist(next);d.close();toast('Saved');
 }catch(e){d.querySelector('#reading-status').textContent=e.message;}
 });
 function persist(next){
  if(Object.keys(next).length)localStorage.setItem(key,JSON.stringify({format:key,rows:Object.values(next)}));
  else localStorage.removeItem(key);
  if(cloud.connected)cloud.message('Local readings pending');cloud.queue();render({keepScroll:true});
 }
 const d=document.querySelector('#dialog');
 d.querySelector('#reading-date').onchange=e=>{if(validDate(e.target.value))daily(e.target.value);else e.target.value=date;};
 d.querySelector('#reading-file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  const status=d.querySelector('#reading-status');
  try{
   const incoming=parseRows(JSON.parse(await file.text())),next=readings();
   for(const [t,v] of Object.entries(incoming))next[t]={...v,...next[t]};
   if(!d.open)return;
   persist(next);daily(date);
   document.querySelector('#reading-status').textContent='Imported · '+Object.keys(incoming).length+' days · Existing values kept';
  }catch(err){status.textContent=err instanceof SyntaxError?'Invalid JSON':err.message;e.target.value='';}
 };
}
function aiReview(date){
 modal('AI review',`<p class="note">${date} · Lifts, runs & notes</p>
 <label><input type="checkbox" id="include-health"> Include readings · last 7 days</label>
 <details class="review-preview"><summary>Preview</summary><textarea class="review-text" readonly rows="8" aria-label="AI review preview">${esc(prompt(store.data,date,false))}</textarea></details>
 ${btn('Copy review','copy','button primary full')}
 <div id="shortcut" role="status"></div>
 <details><summary>iPhone setup</summary><ol><li>Shortcuts → New → APEX Review</li><li>Use Model → On-Device → insert Shortcut Input as the prompt</li><li>Show Result → model response</li></ol><p>Copy review → Run shortcut</p></details>`,async(b,d)=>{
 const area=d.querySelector('textarea'),out=d.querySelector('#shortcut'),value=area.value;
 try{await navigator.clipboard.writeText(value);
 if(value===area.value)out.innerHTML='<a class="button secondary full" href="shortcuts://run-shortcut?name=APEX%20Review&input=clipboard">Run shortcut ↗</a>';
 }catch{area.closest('details').open=true;area.select();out.textContent='Copy selected text manually';}
 });
 const d=document.querySelector('#dialog');
 d.querySelector('#include-health').onchange=e=>{
  d.querySelector('#shortcut').textContent='';
  d.querySelector('textarea').value=prompt(store.data,date,e.target.checked);
 };
}
function openLiftCompletion(){
 const l=activeLog();if(!l||!completedSets(l).length)return toast('Log at least one set first.');
 const completed=completedSets(l).length,total=l.exercises.reduce((n,e)=>n+e.sets.length,0),partial=completed<total;
 const ratings=['Unrated',...Array.from({length:10},(_,i)=>String(i+1))];
 modal(l.finished?'Save workout corrections':'Complete workout',`<div class="finish-summary"><strong>${completed} of ${total} sets recorded</strong><p class="note">${partial?'Only checked sets count. Unrecorded sets stay in your history.':'All planned sets recorded.'}</p></div><section class="finish-feedback"><h3>How did it feel?</h3>${select('Overall effort (RPE)','effort',ratings,String(l.effort||'Unrated'))}<p class="note effort-scale">1 = easy · 10 = maximum</p>${limiterBoxes('limiter',l)}<details class="finish-notes" ${l.notes?'open':''}><summary>Session notes · optional</summary><label class="field"><span>Anything worth remembering?</span><textarea id="lift-notes" rows="3" placeholder="Form, substitutions, fatigue…">${esc(l.notes||'')}</textarea></label></details></section><div class="finish-dialog-actions">${btn(l.finished?'Save corrections':'Save workout','finish-save','button primary full')}${btn('Skip feedback','finish-skip','button text full')}${btn('Back to workout','modal-close','button text full')}</div>`,(b,d)=>{
 if(!['finish-save','finish-skip'].includes(b.dataset.action))return;
 if(l.finished&&!protectEdit('lift',l,'Correct workout feedback'))return;
 const before={effort:l.effort,limiter:l.limiter,limiters:l.limiters,notes:l.notes,finished:l.finished,finishedAt:l.finishedAt,updated:l.updated};
 if(b.dataset.action==='finish-save'){
  l.effort=d.querySelector('#effort').value;Object.assign(l,limiterFields(readLimiterBoxes(d.querySelector('#limiter'))));l.notes=d.querySelector('#lift-notes').value;
 }
 l.finished=true;l.finishedAt=l.finishedAt||stamp();l.updated=stamp();
 if(!save()){for(const [k,v] of Object.entries(before)){if(v===undefined)delete l[k];else l[k]=v;}return;}
 timer.reset();d.close();toast(l.revisedAt?'Corrections saved':'Workout saved');go('history');
 });
}
function finishReview(l){
 modal('Workout review',(hasBlocks(l)?summary(l).map(b=>`<p>Block ${b.block} · ${b.completed}/${b.rounds} rounds${b.partial?' · '+b.partial+' partial':''}</p>`).join(''):'')+
 (hasLimiter(l,'Grip')&&!hasLimiter(l,'Discomfort')?'<p>Grip · Pull-ups before carries next time</p>':'')+(l.deviceActivity?'<p class="note">Garmin linked · '+esc(deviceSummary(l.deviceActivity))+'</p>':'')+debrief(l,store.data)+btn('Done','modal-close','button primary full')+'<details class="compact-disclosure"><summary>Readings & offline sharing</summary><div class="disclosure-content">'+dayTools(l.date)+btn('Export day','export-now','button secondary full')+'</div></details>',(b,d)=>{
 if(b.dataset.action==='export-now')return review(l.date);
 if(b.dataset.action==='readings')return daily(l.date);
 if(b.dataset.action==='ai-review')return aiReview(l.date);
 });
}
let syncing=false;
async function checkAppUpdate(){
 if(!navigator.onLine||!('serviceWorker' in navigator))return false;
 try{
  const reg=swRegistration||await navigator.serviceWorker.getRegistration('./');if(!reg)return false;
  if(!reg.waiting){await reg.update();const worker=reg.installing;if(worker)await new Promise(resolve=>{const cb=()=>{if(['installed','activated','redundant'].includes(worker.state)){worker.removeEventListener('statechange',cb);resolve();}};worker.addEventListener('statechange',cb);cb();setTimeout(()=>{worker.removeEventListener('statechange',cb);resolve();},8000);});}
  if(reg.waiting){if(state.page!=='settings'||cloud.busy||document.querySelector('dialog[open]')){toast('Update ready · sync from Settings when finished');return false;}reg.waiting.postMessage({type:'ACTIVATE_UPDATE'});return true;}
 }catch{toast('App version check unavailable · records remain saved');}
 return false;
}
function logActivity(){
 const date=state.selected,planned=scheduleAt(store.data,'lift',date);
 const option=(name,sub,action,ico,attrs='')=>btn(icon(ico)+'<span><strong>'+esc(name)+'</strong><small>'+esc(sub)+'</small></span>'+icon('chevron'),action,'activity-choice',attrs);
 modal('Log activity',`<p class="activity-date">${esc(pretty(date,{weekday:'long',month:'short',day:'numeric'}))}</p><div class="activity-choices">${planned.map(p=>option(p.info.name,logFor(store.data,p)?.finished?'Review scheduled strength':logFor(store.data,p)?'Resume scheduled strength':'Scheduled strength','choose-lift','lift',`data-source="${esc(p.source)}"`)).join('')}${option('Strength','Build an unplanned workout','choose-free-lift','lift')}${option('Run','Time, distance or planned intervals','choose-run','run')}${option('Cardio','Cycling, walking, rowing & more','choose-cardio','timer')}${option('Mobility & stretching','Choose a recovery routine','choose-mobility','mobility')}</div>`,(b,d)=>{
  const action=b.dataset.action;d.close();
  if(action==='choose-lift')return startLift(date,b.dataset.source);
  if(action==='choose-free-lift'){
   let l=store.data.lifts.find(x=>x.date===date&&x.session==='Unplanned strength'&&!x.finished&&!x.planId);
   if(!l){l={id:uid(),date,session:'Unplanned strength',created:stamp(),updated:stamp(),finished:false,logMode:date<today()?'backfill':'live',stages:{warmup:[],cooldown:[]},notes:'',exercises:[]};store.data.lifts.push(l);if(!save()){store.data.lifts=store.data.lifts.filter(x=>x.id!==l.id);return;}}
   state.workoutFrom='today';state.session=null;state.activeLift=l.id;resetBoard(l);state.openExercise=null;state.page='lift';if(!l.exercises.length)chooseLibrary(null);else render();return;
  }
  if(action==='choose-run')return actions['run-free']();
  if(action==='choose-cardio')return actions['cardio-new']();
  if(action==='choose-mobility')return go('mobility');
 });
}
const actions={
 'athlete-import':()=>document.getElementById('athlete-file').click(),
 'athlete-export':()=>{const a=readArchive(localStorage);if(a)exportJSON(a,'apex-athlete-history.json');},
 'log-activity':logActivity,'open-recovery':()=>{state.progressFocus='Recovery';go('progress');},
 'readings':b=>daily(b.dataset.date||today()),
 'ai-review':b=>aiReview(b.dataset.date||state.selected),
 'pace-toggle':()=>pacerTick('toggle'),'pace-reset':()=>{if(confirm('Reset this running clock? Your logged results stay saved.'))pacerTick('reset');},
 athlete:()=>profileDialog(),
 'coach-preview':()=>{
 const get=()=>adaptiveDecision(store.data,today(),cloud.connected&&intervals.connected?intervals.snapshot:null);
 const initial=get(),target=initial.decision.target,proposal=initial.proposal;
 if(!target||!proposal)return toast('No current lift adjustment to preview.');
 const fingerprint=JSON.stringify({id:target.id,date:target.date,info:target.info,changes:proposal.changes,reason:initial.decision.id});
 const rows=proposal.changes.map(x=>'<div class="list-row"><span>'+esc(x.name)+'</span><strong>'+x.before+' → '+x.after+' sets</strong></div>').join('');
 modal('Preview coach adjustment','<p>'+esc(initial.decision.action)+'</p><h3>'+esc(target.info.name)+' · '+esc(pretty(target.date))+'</h3>'+rows+'<p class="note">Only these set counts and the coaching cue change. The date, movements, weights/repetition targets, completed history and Intervals.icu calendar stay unchanged.</p>'+btn('Apply to APEX plan','coach-confirm','button primary full')+btn('Keep original plan','modal-close','button secondary full'),(button,d)=>{
  if(button.dataset.action!=='coach-confirm')return;
  const current=get(),next=current.decision.target,change=current.proposal;
  if(!next||!change||JSON.stringify({id:next.id,date:next.date,info:next.info,changes:change.changes,reason:current.decision.id})!==fingerprint||logFor(store.data,next))throw Error('Plan or coaching evidence changed. Close and preview the new recommendation.');
  if(!store.snapshot('Before coach adjustment'))throw Error(store.error);
  const old=store.data.overrides[next.source];store.data.overrides[next.source]=change.info;
  if(!save()){if(old===undefined)delete store.data.overrides[next.source];else store.data.overrides[next.source]=old;return;}
  d.close();render();toast('Coach adjustment applied to APEX plan');
 });
 },
 adjust:b=>{
 const {source,date}=b.dataset,p=findPlan('lift',date,source);
 if(!p||logFor(store.data,p))return toast('Edit your active session from the round screen.');
 const base=hybrid(source);
 modal('Adjust session',designer(base),(button,d)=>{
  if(button.dataset.action!=='apply')return;
  const chosen=preview(d,base);
  store.data.overrides[source]=chosen;
  if(save()){d.close();if(state.page==='session')state.session=findPlan('lift',date,source);render();toast('Updated');}
 });
 const d=document.getElementById('dialog');preview(d,base);d.addEventListener('change',()=>preview(d,base));
 },
 'block-go':b=>{state.blockKey=b.dataset.key;state.roundIndex=b.dataset.round===undefined?null:+b.dataset.round;rememberRound(activeLog());if(!timer.until){timer.set(current(activeLog(),state).g.rest);state.clockTitle='Rest';}showRound();},
 'workout-reflection':()=>openLiftCompletion(),
 'all-sets':()=>{state.fullEditor=!state.fullEditor;state.blockKey=null;state.roundIndex=null;render();},
 'work-clock':b=>{const e=activeLog().exercises[+b.dataset.e],s=e.sets[+b.dataset.s];state.clockTitle=e.name;timer.set(Math.round(s.reps));timer.toggle();tickTimer();document.querySelector('.round-clock').scrollIntoView({block:'nearest'});},
 'wrap-up':()=>openLiftCompletion(),
 review:b=>review(b.dataset.date,+b.dataset.span||1),
 'part-planned':b=>{const input=document.getElementById('part-time-'+b.dataset.key);if(input){input.value=timeText(+b.dataset.seconds);input.dispatchEvent(new Event('input',{bubbles:true}));}},
 'set-kind':b=>{const l=activeLog(),s=l.exercises[+b.dataset.e].sets[+b.dataset.s];if(!store.audit('lift',l,'Change set type'))return toast(store.error);s.kind=s.kind==='warmup'?'working':'warmup';l.updated=stamp();if(save()){state.openExercise=+b.dataset.e;render({keepScroll:true});}},
 nav:b=>{if(b.dataset.mainNav&&b.dataset.page==='today'){state.selected=today();state.weekShift=0;}go(b.dataset.page);},'progress-focus':b=>{state.progressFocus=b.dataset.focus;render();},date:b=>{state.selected=b.dataset.date;render();},'week-prev':()=>{state.weekShift--;render();},'week-next':()=>{state.weekShift++;render();},'week-now':()=>{state.selected=today();state.weekShift=0;render();},
 session:b=>{state.sessionFrom=state.page==='today'?'today':'plan';state.session=findPlan(b.dataset.kind,b.dataset.date,b.dataset.source);state.selected=b.dataset.date;state.page='session';render();},lift:b=>startLift(b.dataset.date,b.dataset.source),resume:b=>{state.workoutFrom=state.page==='history'?'history':'today';const l=store.data.lifts.find(l=>l.id===b.dataset.id);if(l){resetBoard(l);state.activeLift=l.id;state.selected=l.date;state.openExercise=null;state.page='lift';render();}},
 'device-link':useDevice,'device-unlink':unlinkDevice,
 'cardio-new':()=>{state.workoutFrom='today';state.editCardioId=null;state.page='cardio';render();},'save-cardio':()=>{const form=document.getElementById('cardio-form');if(!form?.reportValidity())return;const value=id=>document.getElementById(id).value,minutes=Number(value('c-minutes')),seconds=Number(value('c-seconds'));if(!Number.isInteger(minutes)||!Number.isInteger(seconds)||minutes*60+seconds<=0)return toast('Enter a valid elapsed time.');const old=(store.data.cardio||[]).find(r=>r.id===state.editCardioId);let device;try{device=validateDevice(formDevice('cardio'),value('c-date'),'cardio',old?.id,value('c-type'));}catch(e){return toast(e.message);}if(old&&!store.audit('cardio',old,'Correct cardio entry'))return toast(store.error);const entry={id:old?.id||uid(),date:value('c-date'),type:value('c-type'),deviceActivity:device,distance:value('c-distance')===''?null:Number(value('c-distance')),distanceUnit:value('c-unit'),minutes,seconds,avgHR:value('c-hr')===''?null:Number(value('c-hr')),elevationFt:value('c-elevation')===''?null:Number(value('c-elevation')),effort:value('c-effort')===''?null:Number(value('c-effort')),notes:value('c-notes'),created:old?.created||stamp(),updated:stamp()};if(old)Object.assign(old,entry);else{store.data.cardio??=[];store.data.cardio.push(entry);}if(save()){state.editCardioId=null;toast('Cardio saved');go('history');}},
 'run-free':()=>{state.workoutFrom='today';state.session=null;state.editRunId=null;state.page='run';render();},'run-planned':()=>{state.workoutFrom=state.sessionFrom||'plan';const old=logFor(store.data,state.session);state.editRunId=old?.id||null;state.page='run';render();},move:moveDialog,
 'timer-preset':b=>{timer.set(+b.dataset.seconds);render({keepScroll:true});},'timer-toggle':()=>{timer.toggle();tickTimer();},'timer-reset':()=>{timer.reset();tickTimer();},
 guide:b=>guide(b.dataset.name),replace:b=>chooseLibrary(+b.dataset.e),'add-exercise':()=>chooseLibrary(null),'library-cancel':()=>{state.libraryMode=null;state.page='lift';render();},
 'exercise-detail':b=>{state.exercise=[...catalog,...store.data.customExercises].find(e=>e.id===b.dataset.id);state.page='exercise';render();},'apply-exercise':applyExercise,custom:customDialog,units:b=>unitsDialog(+b.dataset.e),
 'add-set':b=>{const l=activeLog(),e=l.exercises[+b.dataset.e];if(e.sets.length>=20)return toast('Maximum 20 sets per exercise.');if(l.finished&&!protectEdit('lift',l,'Correct completed lift'))return;e.sets.push({weight:e.sets.at(-1).weight,reps:e.sets.at(-1).reps,kind:e.sets.at(-1).kind||'working',done:false});l.updated=stamp();save();state.openExercise=+b.dataset.e;render({keepScroll:true});},
 'remove-set':b=>{const l=activeLog(),e=l.exercises[+b.dataset.e];if(e.sets.length<=1)return toast('Keep at least one set.');if(e.sets.at(-1).done&&!confirm('Remove the last completed set? Its previous value stays in revision history.'))return;if(!store.audit('lift',l,'Remove last set'))return toast(store.error);e.sets.pop();l.updated=stamp();save();state.openExercise=+b.dataset.e;render({keepScroll:true});},
 'finish-lift':()=>openLiftCompletion(),
 routine:b=>{if(b.dataset.date)state.selected=b.dataset.date;state.activeMobility=+b.dataset.index;state.page='routine';render();},'save-mobility':()=>{const m=mobility[state.activeMobility],r=store.data.mobility.find(x=>x.date===state.selected&&x.program===m.name);if(r){r.completed=r.checks.length===m.moves.length;r.updated=stamp();if(save()){toast(r.completed?'Mobility completed.':'Partial routine saved.');go('mobility');}}else toast('Check at least one movement first.');},
 'edit-history':b=>{state.workoutFrom='history';if(b.dataset.kind==='cardio'){state.editCardioId=b.dataset.id;state.selected=store.data.cardio.find(r=>r.id===b.dataset.id).date;state.page='cardio';}else if(b.dataset.kind==='lift'){state.activeLift=b.dataset.id;const l=activeLog();if(l.finished&&!protectEdit('lift',l,'Correct completed lift'))return;state.selected=l.date;state.openExercise=null;state.page='lift';}else{state.editRunId=b.dataset.id;state.session=null;state.selected=store.data.runs.find(r=>r.id===b.dataset.id).date;state.page='run';}render();},
 export:()=>exportJSON(store.blocked?localStorage.getItem(KEY):store.data),import:()=>document.getElementById('jsonfile').click(),'original-export':()=>exportJSON(localStorage.getItem('training-log-pre-v3'),'training-log-original.json'),'recovery-export':b=>exportJSON(JSON.parse(localStorage.getItem('training-log-recovery')||'[]')[+b.dataset.index].data,'training-log-recovery.json'),
 connect:async()=>{await backup.connect(document.getElementById('repo').value.trim(),document.getElementById('token').value.trim(),document.getElementById('auto-backup').checked);document.getElementById('token').value='';render();toast('Connected · This session');},disconnect:()=>{backup.disconnect();render();},backup:async()=>{await backup.sync();render();},restore:async()=>{await backup.restore();render();},conflict:b=>conflictDialog(+b.dataset.index),measurement:()=>measurementDialog(),'measurement-edit':b=>measurementDialog(b.dataset.id),'profile-edit':profileDialog,'exercise-setup':b=>exerciseSetup(+b.dataset.e),'pair-exercise':b=>pairDialog(+b.dataset.e),'repeat-previous':b=>repeatPrevious(+b.dataset.e),'exercise-status':b=>exerciseStatus(+b.dataset.e),'session-review':()=>{const l=activeLog();modal('Workout debrief',(hasBlocks(l)?summary(l).map(b=>`<p>Block ${b.block} · ${b.completed}/${b.rounds} rounds${b.partial?' · '+b.partial+' partial':''}</p>`).join('')+btn('Export day','export-now','button primary full'):'')+debrief(l,store.data)+btn('Done','modal-close','button primary full'));},
 'cloud-auth':async b=>{const e=document.getElementById('cloud-email'),p=document.getElementById('cloud-password');if(!e.reportValidity()||!p.reportValidity())return;const email=e.value.trim(),password=p.value;p.value='';await cloud.authenticate(email,password,b.dataset.mode==='signup');render({keepScroll:true});},
 'cloud-sync':async()=>{if(syncing)return;syncing=true;try{if(cloud.busy)return toast('Cloud sync already running. Try again in a moment.');await cloud.sync();await intervals.refresh(today(),true);render({keepScroll:true});if(cloud.conflicts.length||cloud.busy)return toast('Resolve cloud sync before applying an app update.');const changed=await checkAppUpdate();if(!changed)toast(cloud.connected?cloud.status:'App checked · sign in to sync your records');}finally{syncing=false;}},
 'intervals-connect':async()=>{if(!cloud.connected||intervals.busy)return;const field=document.getElementById('intervals-key');if(!field?.reportValidity())return;const secret=field.value.trim();field.value='';field.blur();await intervals.request('connect',today(),secret);render({keepScroll:true});},
 'intervals-disconnect':async()=>{if(!cloud.connected||intervals.busy||!confirm('Disconnect Intervals.icu and delete its saved connection and summaries from APEX? Your original workouts remain.'))return;await intervals.request('disconnect',today());render({keepScroll:true});},
 'cloud-signout':async()=>{await cloud.signOut();intervals.reset();render({keepScroll:true});},
 'cloud-resolve':async b=>{const choice=b.dataset.choice;if(!['local','cloud'].includes(choice)||!cloud.conflicts.length)return;const sig=cloud.signature;modal('Confirm conflicting edits','<p>Use '+(choice==='cloud'?'cloud':'this device')+' versions only for the conflicting records. Unrelated changes are kept. A local recovery copy and previous cloud revision are retained.</p>'+btn('Confirm & sync','cloud-confirm','button primary full'),async(a,d)=>{if(a.dataset.action!=='cloud-confirm')return;d.close();await cloud.sync(choice,sig);render({keepScroll:true});});},
 'cloud-recovery-training':()=>{const r=cloud.recovery();if(r)exportJSON(r.payload.training,'APEX-cloud-recovery-training.json');},
 'cloud-recovery-readings':()=>{const r=cloud.recovery();if(r)exportJSON({format:key,rows:Object.values(r.payload.readings)},'APEX-cloud-recovery-readings.json');},
 'app-update':async()=>{await checkAppUpdate();}
};
app.addEventListener('click',async e=>{const b=e.target.closest('[data-action]');if(!b||b.disabled)return;try{await actions[b.dataset.action]?.(b);}catch(err){toast(err.message);}});
document.addEventListener('input',e=>exclusiveNone(e.target),true);
document.addEventListener('change',e=>exclusiveNone(e.target),true);
app.addEventListener('input',e=>{const el=e.target;if(el.matches('[data-field]')&&el.type!=='checkbox'){const l=activeLog();if(!l)return;if(l.finished&&!protectEdit('lift',l,'Correct completed lift'))return;const s=l.exercises[+el.dataset.e].sets[+el.dataset.s],v=Number(el.value);if(el.value===''||!Number.isFinite(v)||v<0||v>10000){el.setCustomValidity('Enter a number from 0 to 10000.');return;}el.setCustomValidity('');s[el.dataset.field]=v;l.updated=stamp();save();}
 else if(el.matches('[data-block-note]')){const l=activeLog();if(l.finished&&!protectEdit('lift',l,'Correct block notes'))return;l.blockNotes??={};l.blockNotes[el.dataset.blockNote]=el.value;l.updated=stamp();save();}
 else if(el.closest('#run-form')){try{localStorage.setItem(runDraftKey(),JSON.stringify(runValues()));runPacePreview();}catch{toast('Run draft could not be saved.');}}
 else if(el.id==='lib-search'){state.query=el.value;const pos=el.selectionStart;render({keepScroll:true});const input=document.getElementById('lib-search');input.focus();input.setSelectionRange(pos,pos);}
});
app.addEventListener('change',e=>{const el=e.target;if(el.matches('[data-field="done"]')){const l=activeLog(),exercise=l.exercises[+el.dataset.e],s=exercise.sets[+el.dataset.s];if(l.finished&&!protectEdit('lift',l,'Correct completed lift')){el.checked=s.done;return;}if(el.checked&&!(s.reps>0)){el.checked=false;toast('Enter reps, time or distance');return;}const row=el.closest('.set-row');if(el.checked&&[...row.querySelectorAll('input[type=number]')].some(x=>!x.reportValidity())){el.checked=false;return;}s.done=el.checked;s.completedAt=el.checked?stamp():null;l.updated=stamp();if(save()){if(row.closest('.block-board'))return advance(l,el,s.done);row.classList.toggle('done',s.done);updateCounts();if(s.done&&!l.finished){if(loggingMode(l)==='live'){const next=supersetNext(l,+el.dataset.e,+el.dataset.s);if(next!==null){if(l.exercises[+el.dataset.e].rest===90){timer.set(90);timer.toggle();}else timer.reset();state.openExercise=next;render({keepScroll:true});toast('Next: '+l.exercises[next].name);}else {timer.set(l.exercises[+el.dataset.e].rest||timer.preset);timer.toggle();tickTimer();}}}}}
 else if(el.matches('[data-set-kind]')){const l=activeLog();if(!store.audit('lift',l,'Change set type'))return toast(store.error);l.exercises[+el.dataset.e].sets[+el.dataset.s].kind=el.value;l.updated=stamp();save();}
 else if(el.id==='log-mode'){const l=activeLog();if(!store.audit('lift',l,'Change logging mode'))return toast(store.error);l.logMode=el.value==='Retrospective'?'backfill':'live';l.updated=stamp();timer.reset();save();render({keepScroll:true});}
 else if(el.matches('[data-stage]')){const l=activeLog();if(l.finished&&!protectEdit('lift',l,'Correct completed lift'))return;l.stages??={warmup:[],cooldown:[]};const a=l.stages[el.dataset.stage]||[];l.stages[el.dataset.stage]=el.checked?[...new Set([...a,+el.dataset.index])]:a.filter(n=>n!==+el.dataset.index);const panel=el.closest('details');panel.querySelector('summary small').textContent=l.stages[el.dataset.stage].length+'/'+panel.querySelectorAll('[data-stage]').length;l.updated=stamp();save();}
 else if(el.matches('[data-mstep]')){const m=mobility[state.activeMobility];let r=store.data.mobility.find(x=>x.date===state.selected&&x.program===m.name);if(!r){r={id:uid(),date:state.selected,program:m.name,checks:[],completed:false};store.data.mobility.push(r);}r.checks=el.checked?[...new Set([...r.checks,+el.dataset.mstep])]:r.checks.filter(i=>i!==+el.dataset.mstep);r.completed=r.checks.length===m.moves.length;r.updated=stamp();save();}
 else if(el.id==='lib-group'){state.group=el.value;render();}else if(el.id==='lib-equip'){state.equipment=el.value;render();}else if(el.id==='only-matching'){state.onlyMatching=el.checked;render();}else if(el.id==='trend-exercise'){state.trendExercise=el.value;render();}
 else if(el.id==='run-trend-type'){state.runTrendType=el.value;render();}else if(el.id==='run-metric'){state.runMetric=el.value;render();}
 else if(el.id==='apex-theme'){localStorage.setItem('apex-theme',el.value==='Dark'?'dark':'light');applyTheme(localStorage.getItem('apex-theme'));render({keepScroll:true});}
 else if(el.id==='timezone'){zone=el.value;localStorage.setItem('training-log-timezone',zone);state.selected=today();lastToday=today();render();}
 else if(el.id==='athlete-file')handleAthleteImport(el.files?.[0]);
 else if(el.id==='jsonfile')handleImport(el.files?.[0]);
 else if(el.closest('#run-form')){saveDeviceDraft();if(el.id==='r-date')refreshDevicePicker();}else if(el.id==='c-date')refreshDevicePicker();
});
app.addEventListener('submit',e=>{if(e.target.id==='run-form'){e.preventDefault();submitRun(e.target);}});
async function handleAthleteImport(file){if(!file)return;try{if(file.size>10*1024*1024)throw Error('Athlete archive exceeds 10 MB.');const a=validateArchive(JSON.parse(await file.text()));modal('Import private history','<p>'+a.runs.length+' historical runs. This replaces only the private athlete archive, not workout logs or the plan. Stored on this device, not uploaded.</p>'+btn('Import history','athlete-confirm','button primary full'),(b,d)=>{if(b.dataset.action!=='athlete-confirm')return;saveArchive(localStorage,a);d.close();render();toast('Personal history imported');});}catch(e){toast(e.message);}}
async function handleImport(file){if(!file)return;try{if(file.size>20*1024*1024)throw Error('Backup exceeds the 20 MB import limit.');const incoming=JSON.parse(await file.text());validateData(incoming);const preview=mergeData(store.data,incoming);modal('Import & merge',`<p>${preview.added} new records · ${preview.conflicts} conflicts to review. Current records remain unless you resolve a conflict explicitly.</p><p class="note">A recovery copy is saved before merging.</p>${btn('Merge records','import-confirm','button primary full')}`,(b,d)=>{if(b.dataset.action==='import-confirm'){if(store.blocked){const raw=localStorage.getItem(KEY);localStorage.setItem('training-log-pre-v3',raw);store.blocked=false;}const result=store.import(incoming);d.close();render();toast(`Merged ${result.added} records${result.conflicts?' · review conflicts in Settings':''}.`);}});}catch(e){toast(e.message);}}
function tickTimer(){const finished=timer.tick();if(finished){navigator.vibrate?.([80,50,80]);toast(state.clockTitle&&state.clockTitle!=='Rest'?'Interval complete.':'Rest complete.');}const title=document.getElementById('clock-title');if(title)title.textContent=state.clockTitle||'Rest';const e=document.getElementById('timer-value');if(e)e.textContent=`${Math.floor(timer.seconds()/60)}:${pad(timer.seconds()%60)}`;const b=document.getElementById('timer-toggle');if(b)b.innerHTML=icon(timer.until?'pause':'play')+(timer.until?'Pause':timer.seconds()===0?'Restart':'Start');}
backup.listen=savedStatus;
window.addEventListener('online',()=>{savedStatus();if(backup.token&&backup.auto)backup.sync();cloud.queue(100);});window.addEventListener('offline',()=>{savedStatus();if(cloud.connected)cloud.message('Offline · changes stay on this device');});
window.addEventListener('storage',e=>{if(e.key===KEY&&e.newValue){try{const merge=mergeData(store.data,JSON.parse(e.newValue));store.data=merge.data;store.lastRaw=e.newValue;if(state.page!=='lift'&&state.page!=='run')render();else toast('Records changed in another tab; both versions are retained.');}catch{toast('Another tab contains invalid records; your current records remain.');}}});
window.addEventListener('pageshow',()=>{tickTimer();cloud.queue(100);intervals.refresh(today());});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){tickTimer();cloud.queue(100);intervals.refresh(today());}});setInterval(()=>{if(document.visibilityState==='visible'&&cloud.connected&&!cloud.busy){cloud.sync();if(intervals.connected)intervals.refresh(today());}},60000);
setInterval(()=>{if(state.page==='run')pacerTick();tickTimer();clock();const date=today();if(date!==lastToday){if(state.selected===lastToday&&['today','plan'].includes(state.page)){state.selected=date;render();}lastToday=date;}},1000);
render();cloud.init();
if('serviceWorker' in navigator){navigator.serviceWorker.register('./sw.js').then(async r=>{swRegistration=r;state.offlineReady=!!r.active;if(r.waiting){state.updateReady=true;savedStatus();}r.addEventListener('updatefound',()=>{r.installing?.addEventListener('statechange',()=>{if(r.waiting&&navigator.serviceWorker.controller){state.updateReady=true;toast('App update ready. Tap Sync now in Settings after finishing your session.');}});});await navigator.serviceWorker.ready;state.offlineReady=true;}).catch(()=>toast('Offline installation is unavailable in this browser.'));let reloading=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!reloading){reloading=true;location.reload();}});}






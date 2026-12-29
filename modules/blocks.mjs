import {guidance,priorRound} from './coach.mjs';
import {esc,btn,icon} from './ui.mjs';
import {measurementFor,unitLabel} from './exercises.mjs';
import {loadText,repText,loggingMode} from './training.mjs';
import {priorExercise} from './analytics.mjs';
export function blocks(exercises){
 const groups=new Map();
 exercises.forEach((e,i)=>{
  const key=/^[ABC]\d*$/.test(e.category)?e.category[0]:'Extra';
  if(!groups.has(key))groups.set(key,{key,items:[],rounds:[],rest:e.rest||60});
  const group=groups.get(key);
  group.items.push({e,i});
  e.sets.forEach((s,j)=>{
   const r=j+(e.roundOffset||0);
   (group.rounds[r]??=[]).push({e,i,s,j});
  });
 });
 return [...groups.values()].map(g=>{
  g.rounds=g.rounds.filter(Boolean);
  const names=g.items.map(x=>x.e.name).join(' ');
  const wod=g.items.map(({e})=>e.tip?.match(/^WOD · ([^|]+) \| ([^|]+) \| /)).find(Boolean);
  const title=wod?'WOD · '+wod[1]:/90.90|Thoracic open book|Ankle dorsiflexion|hip airplane/.test(names)?'Active mobility':/bound|Broad jump|shuffle|Medicine ball/.test(names)?'Power & control':/Sled|carry|ropes|ergometer|march/i.test(names)?'Work capacity':/pull-up/i.test(names)?'Pull-up strength':/bike/i.test(names)?'Conditioning':g.key==='Extra'?'Additional work':/Side plank/.test(names)?'Core stability':g.key==='A'?'Strength':/Romanian deadlift/.test(names)?'Hinge strength':g.key==='C'?'Legs + core':'Accessory strength';
  const between=g.items.length===1||g.rest>=90;
  return {...g,title,between,rule:g.rest+'s rest '+(between?'between sets':'after each round')+(wod?' · '+wod[2]+' · Use watch for cap':'')};
 });
}
export const pending=x=>!x.s.done&&!['skipped','unrecorded'].includes(x.e.status);
export const complete=r=>r.length>0&&r.every(x=>x.s.done);
export const hasBlocks=l=>l?.exercises?.some(e=>/^[ABC]\d*$/.test(e.category));
export const summary=l=>blocks(l.exercises).map(g=>({block:g.key,rounds:g.rounds.length,completed:g.rounds.filter(complete).length,partial:g.rounds.filter(r=>!complete(r)&&r.some(x=>x.s.done)).length,note:l.blockNotes?.[g.key]||''}));
export function overview(info,compact=false){
 const exercises=info.moves.map(([name,n,target,,tip,category,,rest,unit])=>({name,sets:Array(n).fill({}),target,tip,category,rest,unit}));
 if(!hasBlocks({exercises}))return '';
 return '<div class="route">'+blocks(exercises).map(g=>`<section class="station"><header><b>Block ${g.key} · ${g.title}</b><small>${g.rounds.length} rounds</small></header>${compact?`<p>${g.items.map(({e})=>esc(e.name)).join(' · ')}</p>`:g.items.map(({e})=>`<div class="prescription"><span>${esc(e.category)} · ${esc(e.name)}</span><strong>${e.sets.length} × ${esc(e.target)} ${unitLabel(measurementFor(e))}</strong></div>${e.tip?`<small>${esc(e.tip)}</small>`:''}`).join('')}${compact?'':'<p>'+g.rule+'</p>'}</section>`).join('')+'</div>';
}
export function current(l,c){
 const list=blocks(l.exercises);
 const g=list.find(b=>b.key===c.blockKey)||list.find(b=>b.rounds.some(r=>r.some(pending)))||list.at(-1);
 const first=g.rounds.findIndex(r=>r.some(pending));
 const r=Math.min(c.roundIndex??(first<0?g.rounds.length-1:first),g.rounds.length-1);
 return {list,g,r};
}
function line(x,c,l,active){
 const {e,i,j,s}=x,u=measurementFor(e),label=esc(e.name),attrs=`data-e="${i}" data-s="${j}"`;
 const previous=e.sets[j-1]?.done?e.sets[j-1]:null;
 const last=priorRound(priorExercise(c.data,e.exerciseId,e.name,l.date)?.exercise,j,u);
 const ref=last||previous;
 const isWod=l.exercises.some(q=>q.category?.[0]===e.category?.[0]&&q.tip?.startsWith('WOD · '));
 const cue=active&&j===0&&!isWod?guidance(c,e):'';
 const input=(field,title)=>`<label>${esc(title)}<input type="number" min="0" max="10000" step="${field==='reps'&&u==='reps'?1:0.5}" inputmode="decimal" value="${esc(s[field]??0)}" ${attrs} data-field="${field}" aria-label="${label} round ${j+1} ${esc(title)}"></label>`;
 return `<article class="movement ${active?'focus':''} ${s.done?'logged':''}">
 <header><b>${esc(e.category)} · ${label}</b>${btn('Guide','guide','guide-link',`data-name="${label}" aria-label="Guide for ${label}"`)}</header>
 <small>Target ${esc(e.target)} ${unitLabel(u)}${e.tip?' · '+esc(e.tip):''}</small>
 ${ref?`<small>${last?'Last time · R'+(j+1):'Previous round'} · ${ref.weight?esc(ref.weight)+' '+esc(loadText(e))+' × ':''}${esc(ref.reps)} ${unitLabel(u)}</small>`:''}
 ${cue?`<small class="cue">${esc(cue)}</small>`:''}<div class="set-row round-entry">${u==='sec'?btn('▶ Time','work-clock','work-clock',attrs):input('weight',loadText(e))}${input('reps',u==='reps'?repText(e):unitLabel(u))}
 <label class="tick">Done<input type="checkbox" data-field="done" ${attrs} ${s.done?'checked':''} aria-label="Complete ${label} round ${j+1}"></label></div>
 ${['skipped','unrecorded'].includes(e.status)?'<small>'+esc(e.status)+'</small>':''}
 </article>`;
}
export function board(l,c){
 const {list,g,r}=current(l,c),round=g.rounds[r],focus=round.find(pending);
 const next=list[list.indexOf(g)+1];
 const history=c.data.lifts.filter(h=>h.finished&&h.session===l.session&&h.date<l.date&&h.blockNotes?.[g.key]?.trim?.()).sort((a,b)=>b.date.localeCompare(a.date))[0];
 return `<div class="block-board">
 <div class="switches">${list.map(b=>btn('Block '+b.key+'<small>'+b.rounds.filter(complete).length+' / '+b.rounds.length+' rounds</small>','block-go','',`data-key="${b.key}" aria-pressed="${b===g}"`)).join('')}</div>
 <section class="round-panel"><header><h2>Block ${g.key} · ${g.title}</h2><b>Round ${r+1}/${g.rounds.length}</b></header>
 <p>${g.rule}${!g.between?' · Move straight through':''}</p>
 ${history?`<details class="last-note"><summary>Your last Block ${g.key} note · ${esc(history.date)}</summary><p>${esc(history.blockNotes[g.key])}</p></details>`:''}
 <div class="switches rounds">${g.rounds.map((a,index)=>btn((complete(a)?'✓ ':'')+'R'+(index+1),'block-go','',`data-key="${g.key}" data-round="${index}" aria-pressed="${r===index}"`)).join('')}</div>
 <div class="round-clock"><span id="clock-title">${esc(c.clockTitle||'Rest')}</span><strong id="timer-value"></strong>${btn('Start','timer-toggle','button compact','id="timer-toggle"')}${btn('Reset','timer-reset','button text compact')}</div>
 ${round.map(x=>line(x,c,l,x===focus)).join('')}
 <label class="field"><span>Block ${g.key} notes</span><textarea rows="2" data-block-note="${g.key}" placeholder="Effort, grip, substitutions or time limits">${esc(l.blockNotes?.[g.key]||'')}</textarea></label>
 ${r+1<g.rounds.length?btn('Next round','block-go','button secondary full',`data-key="${g.key}" data-round="${r+1}"`):next?btn('Go to Block '+next.key,'block-go','button secondary full',`data-key="${next.key}"`):btn('Wrap up workout','workout-reflection','button primary full')}
 </section><div class="block-tools">${btn('Edit all sets & exercises','all-sets','button secondary compact')}${!l.finished&&list.some(b=>b.rounds.some(a=>a.some(pending)))?btn('Finish early','wrap-up','button text compact'):''}</div></div>`;
}

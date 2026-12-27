import {btn,esc} from './ui.mjs';
import {expandWorkout,planFor,timeText} from './run-logging.mjs';
export function intervalAt(steps,elapsed){
 for(const [i,s] of steps.entries()){
  if(elapsed<s.durationValue)return {label:s.label,detail:s.description,index:i+1,remaining:Math.ceil(s.durationValue-elapsed)};
  elapsed-=s.durationValue;
 }
 return null;
}
export function pacer(id){
 if(!id?.startsWith('hybrid-'))return '';
 return `<section class="panel pacer" data-pacer="${esc(id)}"><div class="eyebrow">RUN CLOCK</div><h2 id="leg"></h2><strong id="remaining"></strong><p id="cue"></p><div class="actions">${btn('Start','pace-toggle','button primary','id="pace-toggle"')}${btn('Reset','pace-reset','button secondary')}</div><small>Keep this screen open for cues. Enter actual results below.</small></section>`;
}
export function pace(action){
 const panel=document.querySelector('[data-pacer]');if(!panel)return;
 const id=panel.dataset.pacer,steps=expandWorkout(planFor(id)),key='pace:'+id;
 let clock=JSON.parse(localStorage.getItem(key)||'null')||{offset:0,start:0};
 const now=Date.now();
 const total=clock.offset+(clock.start?(now-clock.start)/1000:0);
 if(action==='reset')clock={offset:0,start:0};
 if(action==='toggle')clock=clock.start?{offset:total,start:0}:{offset:intervalAt(steps,total)?total:0,start:now};
 if(action)localStorage.setItem(key,JSON.stringify(clock));
 const current=intervalAt(steps,clock.offset+(clock.start?(now-clock.start)/1000:0));
 const label=current?current.label+' · '+current.index+' / '+steps.length:'Run complete';
 if(panel.dataset.previous&&panel.dataset.previous!==label&&clock.start)navigator.vibrate?.([120,70,120]);
 panel.dataset.previous=label;
 panel.querySelector('#leg').textContent=label;
 panel.querySelector('#remaining').textContent=current?timeText(current.remaining):'0:00';
 panel.querySelector('#cue').textContent=current?.detail||'Log the parts you completed.';
 panel.querySelector('#pace-toggle').textContent=!current?'Restart':clock.start?'Pause':clock.offset?'Resume':'Start';
 if(!current&&clock.start)localStorage.setItem(key,JSON.stringify({offset:total,start:0}));
}

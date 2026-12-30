// Additive schema: limiters is authoritative when present; old records use limiter.
import {esc} from './ui.mjs';
export const LIMITERS=['None','Grip','Breathing','Strength','Legs / calves','Feet','Soreness','Fatigue','Time','Equipment','Discomfort','Other'];
export function limiterValues(record){
 const raw=Array.isArray(record?.limiters)?record.limiters:typeof record?.limiter==='string'?[record.limiter]:[];
 const values=[...new Map(raw.filter(x=>typeof x==='string'&&x.trim()).map(x=>[x.trim().toLowerCase(),LIMITERS.find(v=>v.toLowerCase()===x.trim().toLowerCase())||x.trim()])).values()];
 return values.some(x=>x.toLowerCase()!=='none')?values.filter(x=>x.toLowerCase()!=='none'):values;
}
export const hasLimiter=(record,value)=>limiterValues(record).some(x=>x.toLowerCase()===value.toLowerCase());
export function limiterFields(values){const limiters=limiterValues({limiters:values});return {limiters,limiter:limiters[0]||null};}
export function limiterBoxes(id,record){
 const chosen=limiterValues(record),options=[...new Set([...LIMITERS,...chosen])];
 return '<fieldset class="limiter-boxes" id="'+esc(id)+'"><legend>What limited you? <small>Optional · select all that apply</small></legend><div class="limiter-grid">'+options.map(label=>'<label class="limiter-choice"><input type="checkbox" name="'+esc(id)+'" value="'+esc(label)+'" data-limiter-choice '+(chosen.includes(label)?'checked':'')+'><span>'+esc(label)+'</span></label>').join('')+'</div></fieldset>';
}
export const readLimiterBoxes=group=>limiterValues({limiters:[...(group?.querySelectorAll('input:checked')||[])].map(el=>el.value)});
export function restoreLimiterBoxes(group,record){
 if(!group)return;
 const values=limiterValues(record);
 for(const el of group.querySelectorAll('input[data-limiter-choice]'))el.checked=values.includes(el.value);
 // Preserve legacy-only draft choices not present in the new standard list.
 for(const value of values.filter(v=>![...group.querySelectorAll('input[data-limiter-choice]')].some(el=>el.value===v))){
  const label=group.ownerDocument.createElement('label'),input=group.ownerDocument.createElement('input'),span=group.ownerDocument.createElement('span');
  label.className='limiter-choice';input.type='checkbox';input.name=group.id;input.value=value;input.checked=true;input.setAttribute('data-limiter-choice','');span.textContent=value;label.append(input,span);group.querySelector('.limiter-grid').append(label);
 }
}
export function exclusiveNone(input){
 if(!input?.matches?.('input[data-limiter-choice]')||!input.checked)return;
 for(const el of input.closest('fieldset').querySelectorAll('input[data-limiter-choice]')){
  if(el!==input&&(input.value==='None'||el.value==='None'))el.checked=false;
 }
}

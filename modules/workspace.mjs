// Presentation-only helpers. No training records are mutated.
export function coachParts(value){
 const raw=typeof value==='string'?value.trim():'';
 const at=raw.search(/\bCoach check-in\s*(?:\([^)]*\))?\s*:/i);
 if(at<0)return {cues:raw,note:''};
 return {cues:raw.slice(0,at).trim(),note:raw.slice(at).replace(/^Coach check-in\s*(?:\([^)]*\))?\s*:\s*/i,'').trim()};
}
export function dayProgress(items,logFor,data){
 const total=items.length;
 const completed=items.filter(p=>{const l=logFor(data,p);return !!l&&(p.kind==='run'||!!l.finished);}).length;
 return {total,completed,remaining:total-completed};
}
export const progressFocuses=['Overview','Strength','Running','Recovery'];
export const normalizeFocus=v=>progressFocuses.includes(v)?v:'Overview';
export function inWeek(date,start,end){return typeof date==='string'&&date>=start&&date<=end;}

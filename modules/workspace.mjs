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

export function sleepText(seconds){if(typeof seconds!=='number'||!Number.isFinite(seconds)||seconds<0)return '—';const m=Math.round(seconds/60);return Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m';}
export function wellnessDay(snapshot,date){const s=snapshot?.wellness;return s?.status==='ok'?(s.rows||[]).find(r=>r.date===date)||null:null;}
export function wellnessRows(snapshot,through,limit=7){const s=snapshot?.wellness;return s?.status==='ok'?(s.rows||[]).filter(r=>typeof r.date==='string'&&r.date<=through&&[r.sleepSeconds,r.restingHR,r.hrv,r.hrvSDNN].some(v=>typeof v==='number'&&Number.isFinite(v))).slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,limit):[];}
export function deviceActivities(snapshot,date){const s=snapshot?.activities;return s?.status==='ok'?(s.rows||[]).filter(r=>r.date===date):[];}

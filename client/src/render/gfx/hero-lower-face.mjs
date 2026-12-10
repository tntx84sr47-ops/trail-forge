/** Small paired lower-face expressions in eye-anchored head-local metres.
 * No changes to lips' inner seam, teeth, or existing jaw/blink channels. */
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=v=>{const t=clamp(v);return t*t*(3-2*t);};
const bell=v=>smooth(1-Math.abs(v));
export const lowerNames=['cheek-left-tension','cheek-right-tension','perioral-left-tension','perioral-right-tension'];
export function lowerDelta(p,side,kind,blocked=false){
 if(blocked||p.length!==3||!p.every(Number.isFinite))return [0,0,0];
 const [x,y,z]=p,ax=x*side;
 if(kind==='cheek'){
  const w=bell((ax-.052)/.027)*bell((y+.010)/.033)*smooth((z-.126)/.023);
  return [-side*.00065*w,.0015*w,.0010*w];
 }
 // Only the external lateral mouth surround, not the lip aperture.
 const w=bell((ax-.045)/.015)*bell((y+.052)/.021)*smooth((z-.140)/.018);
 return [-side*.0008*w,.00065*w,.0006*w];
}
export function buildLowerTargets(positions,sourceMap,blockedIds){
 const blocked=new Set(blockedIds),out=lowerNames.map(name=>({name,delta:[]})),cache=new Map();
 for(let i=0;i<sourceMap.length;i++){
  const id=sourceMap[i];let row=cache.get(id);
  if(!row){const p=positions.slice(i*3,i*3+3);row=out.map((_,k)=>lowerDelta(p,k%2===0?-1:1,k<2?'cheek':'perioral',blocked.has(id)));cache.set(id,row);}
  for(let k=0;k<out.length;k++)out[k].delta.push(...row[k]);
 }
 return out;
}
export function lowerGoal(mode,speed,yaw,jaw,time){
 const effort=clamp((Number.isFinite(speed)?speed:0)/3.4),gaze=clamp((Number.isFinite(yaw)?yaw:0)/.14,-1,1);
 const breath=.5+.5*Math.sin((Number.isFinite(time)?time:0)*1.7+.9),open=clamp((Number.isFinite(jaw)?jaw:0)/.22);
 const cheek=mode==='effort'?.20+.25*effort+.035*breath:mode==='focused'?.16:.06+.05*breath;
 const mouth=(mode==='effort'?.18+.17*effort:mode==='focused'?.22:.05)*(1-.65*open);
 return [clamp(cheek*(1-.12*gaze),0,.55),clamp(cheek*(1+.12*gaze),0,.55),clamp(mouth*(1+.15*gaze),0,.55),clamp(mouth*(1-.15*gaze),0,.55)];
}
export function stepLower(previous,target,dt){
 const a=1-Math.exp(-clamp(Number.isFinite(dt)?dt:0,0,.1)*4);
 return previous.map((x,i)=>clamp(x+(target[i]-x)*a,0,.55));
}

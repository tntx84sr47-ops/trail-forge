/** Local original expression study. No extra eyebrow geometry or texture.
 * Compact support avoids eyelids, hairline and UV seams. Metres. */
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
const bell=x=>{const t=clamp(1-Math.abs(x));return t*t*(3-2*t);};
export const browNames=['brow-left-raise','brow-right-raise','brow-left-knit','brow-right-knit'];
export function browDelta(p,side,kind,blocked=false){
 if(blocked||p.length!==3||!p.every(Number.isFinite))return [0,0,0];
 const [x,y,z]=p,ax=x*side;
 const w=smooth((ax-.008)/.018)*smooth((.082-ax)/.023)*smooth((y-.042)/.012)*smooth((.096-y)/.020)*smooth((z-.132)/.023);
 if(!w)return [0,0,0];
 const ridge=bell((y-(.063-.006*smooth((ax-.045)/.035)))/.032);
 const a=w*ridge;
 if(kind==='raise')return [side*.00025*a,.0028*a,.00045*a];
 const inner=1-.55*smooth((ax-.022)/.045);
 return [-side*.00135*a*inner,-.00165*a*inner,.00065*a*inner];
}
export function buildBrowTargets(positions,sourceMap,blockedIds){
 const blocked=new Set(blockedIds),out=browNames.map(name=>({name,delta:[]}));
 // A source ID receives exactly one delta even when split by UV.
 const cached=new Map();
 for(let i=0;i<sourceMap.length;i++){
  const id=sourceMap[i];let row=cached.get(id);
  if(!row){const p=positions.slice(i*3,i*3+3);row=out.map((t,k)=>browDelta(p,k%2===0?-1:1,k<2?'raise':'knit',blocked.has(id)));cached.set(id,row);}
  for(let k=0;k<out.length;k++)out[k].delta.push(...row[k]);
 }
 return out;
}
export function browGoal(mode,speed,yaw,pitch,time){
 const effort=clamp((Number.isFinite(speed)?speed:0)/3.4),gaze=clamp((Number.isFinite(yaw)?yaw:0)/.14,-1,1),up=clamp(-(Number.isFinite(pitch)?pitch:0)/.065);
 const breath=.5+.5*Math.sin((Number.isFinite(time)?time:0)*1.7);
 const raise=mode==='quiet'?.09+.07*up+.035*breath:mode==='focused'?.035+.04*up:.06+.04*breath;
 const knit=mode==='focused'?.35:mode==='effort'?.24+.30*effort:.04;
 return [clamp(raise*(1-.18*gaze)),clamp(raise*(1+.18*gaze)),clamp(knit*(1+.10*gaze)),clamp(knit*(1-.10*gaze))];
}
export function stepBrow(previous,target,dt){
 const a=1-Math.exp(-clamp(Number.isFinite(dt)?dt:0,0,.1)*5.5);
 return previous.map((x,i)=>clamp(x+(target[i]-x)*a));
}

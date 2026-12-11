// M3.3 integrated pose adapter. Existing stance and trunk modules remain owners of their respective algorithms.
import {createHoofContactReference} from './horse-stance-contact.mjs';
import {createHorseTrunkSolver} from './horse-trunk-contact.mjs';
function createIntegrated(contact,trunk){
 const ids=['FL','FR','HL','HR'],mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t),unit=v=>v.map(x=>x/Math.hypot(...v)),valid=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
 function solve({time,epoch,root,yaw,feet,preferredY},options={}){
  if(!valid(root)||!Number.isFinite(yaw)||!Number.isFinite(preferredY)||!Number.isFinite(time)||!Number.isSafeInteger(epoch))return {ok:false,reason:'invalid frame',fallback:'authored'};
  const clean={};for(const id of ids){if(!feet?.[id])return {ok:false,reason:'missing foot',fallback:'authored',leg:id};clean[id]={raw:feet[id].raw,event:feet[id].event};}
  const c=contact.frame({time,epoch,root,yaw,feet:clean},options.contact);
  if(!c.ok)return {...c,fallback:'authored'};
  const weights=[1,.75,.5,.25,0];
  for(const w of weights){
   const targets={};
   for(const id of ids){const a=c.contacts[id],raw=clean[id].raw;
    // Never move a fully locked foot. Relax only partially acquired/releasing targets.
    const t=a.stage==='locked'||a.weight===1?1:w,center=mix(raw.center,a.center,t),normal=unit(mix(unit(raw.normal),a.normal,t));
    targets[id]=contact.toLocal(center,normal,root,yaw);
   }
   const p=trunk.solve(targets,preferredY,options.trunk);
   if(p.ok)return {ok:true,pose:p,contacts:c.contacts,targets,blendRetention:w,quality:w===1?'exact':'partial-release'};
  }
  return {ok:false,reason:'joint-limited pose unavailable',fallback:'authored',contacts:c.contacts};
 }
 return {solve};
}
export const createIntegratedHorsePose=legs=>createIntegrated(createHoofContactReference(),createHorseTrunkSolver(legs));
export {createIntegrated};

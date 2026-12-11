// M3.3 bounded swing-trajectory recovery. Presentation only, not game movement or real collision.
import {createIntegrated} from './horse-integrated-pose.mjs';
import {createHoofContactReference} from './horse-stance-contact.mjs';
import {createHorseTrunkSolver} from './horse-trunk-contact.mjs';
function createSwingRecovery(makeBase,contact,trunk,legs){
 const ids=['FL','FR','HL','HR'],len=v=>Math.hypot(...v),sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),unit=v=>v.map(x=>x/len(v)),valid=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite),base=makeBase(contact,trunk);
 function solve(f,options={}){
  const original=base.solve(f,options);
  if(original.ok||original.reason!=='joint-limited pose unavailable')return original;
  const c=contact.frame(f,options.contact);if(!c.ok)return original;
  const active=ids.filter(id=>{const x=f.feet[id],a=c.contacts[id];return a.weight<1&&valid(x.ground)&&valid(x.raw.normal)&&x.raw.normal[1]>0.5;});
  if(!active.length)return original;
  // Keep original candidates first; only broaden search when those fail.
  for(const retain of [1,.75,.5,.25,0])for(const shift of (retain===1?[.04,.08,.12,.16]:[.04,.08,.12,.16,.19]))for(const lower of (retain===1?[0,.04,.08,.12]:[0,.04,.08,.12,.16])){
   const targets={},adjustments={};let maxShift=0,unsafe=false;
   for(const l of legs){const id=l.id,a=c.contacts[id],raw=f.feet[id].raw,t=contact.toLocal(a.center,a.normal,f.root,f.yaw),before=[...t.center];
    if(active.includes(id)){
     const ground=contact.toLocal(f.feet[id].ground,raw.normal,f.root,f.yaw).center,n=unit(contact.toLocal(f.feet[id].ground,raw.normal,f.root,f.yaw).normal),weight=1-a.weight;
     const originalClear=dot(sub(before,ground),n);
     const free=contact.toLocal(raw.center,raw.normal,f.root,f.yaw).center;
     t.center=t.center.map((x,i)=>x+(free[i]-x)*(1-retain));
     const dx=Math.max(-shift,Math.min(shift,l.hip[0]+l.sole[0]-t.center[0]))*weight;
     const d=[dx,-dx*n[0]/n[1],0],clear=dot(sub(t.center,ground),n),dy=Math.min(lower*weight,Math.max(0,clear-.025))/n[1];
     t.center=t.center.map((x,i)=>x+d[i]-(i===1?dy:0));
     const movement=len(sub(t.center,before)),clearAfter=dot(sub(t.center,ground),n);
     if(movement>.20+1e-9||clearAfter<Math.min(originalClear,.025)-1e-9){unsafe=true;break;}
     maxShift=Math.max(maxShift,movement);adjustments[id]={movement,clearanceBefore:originalClear,clearanceAfter:clearAfter};
    }
    targets[id]=t;
   }
   if(unsafe)continue;
   const p=trunk.solve(targets,f.preferredY,options.trunk);
   if(p.ok)return {ok:true,pose:p,contacts:c.contacts,targets,blendRetention:0,quality:'swing-adjusted',maxShift,adjustments};
  }
  return original;
 }
 return {solve};
}
export {createSwingRecovery};
export const createRecoverableHorsePose=legs=>createSwingRecovery(createIntegrated,createHoofContactReference(),createHorseTrunkSolver(legs),legs);

import {marineCargoStudy} from './marine13-cargo.mjs';
export function reviewCargo(doc,kind,options={}){
 const study=marineCargoStudy(doc,kind,options);let min=Infinity;
 for(let i=0;i<=240;i++){const f=study.sample(i/240);if(!f.ok)return {ok:false,phase:i/240,reason:f.reason};min=Math.min(min,f.clearance);}
 return {ok:true,study,minClearance:min,checked:241};
}
// Review data only: synchronized cargo and hero transforms, no detached-object teleport.
export function cargoReviewSequence(doc,kind,options={}){
 const r=reviewCargo(doc,kind,options);if(!r.ok)return r;
 const duration=3.2+.8*r.study.load,samples=Array.from({length:121},(_,i)=>{const f=r.study.sample(i/120);return {time:duration*i/120,pose:f.pose,object:f.object};});
 return {ok:true,artOnly:true,kind,duration,samples,notInventoryTransfer:true,startsAndEndsGrasped:true};
}

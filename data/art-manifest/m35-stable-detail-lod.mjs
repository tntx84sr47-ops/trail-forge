// V10.7 temporal LOD study. Static terrain snapshot; rebuild cache on terrain revision.
// No runtime hooks or native fade shader. Fixed per-tier instance/triangle budgets.
import {terrainFitDetails} from "./m35-terrain-fit.mjs";
const order=(a,b)=>a<b?-1:a>b?1:0;
export function prepareStableDetails(candidates,sample,fitOptions={}){
 if(!Array.isArray(candidates)||candidates.length>10000||new Set(candidates.map(p=>p.id)).size!==candidates.length)throw Error("invalid candidate set");
 const items=[];
 for(const p of candidates){
  const variants=[0,1,2].map(tier=>{
   const d=[0,5,12][tier];
   const result=terrainFitDetails([p],sample,{...fitOptions,camera:[p.x+d,p.z],near:3,mid:9,far:16,maxTriangles:100000,maxInstances:1,tierShares:[.34,.33,.33]});
   return result.instances[0]??null;
  });
  if(variants.some(Boolean))items.push({id:p.id,x:p.x,z:p.z,variants});
 }
 return items.sort((a,b)=>order(a.id,b.id));
}
export function stableTier(distance,previous=-1,thresholds=[3,9,16],hysteresis=[.35,.65,1]){
 if(!Number.isFinite(distance)||distance<0||![-1,0,1,2,3].includes(previous)||!Array.isArray(thresholds)||thresholds.length!==3||!Array.isArray(hysteresis)||hysteresis.length!==3||!thresholds.every((v,i)=>Number.isFinite(v)&&v>0&&(i===0||v>thresholds[i-1]))||!hysteresis.every((v,i)=>Number.isFinite(v)&&v>=0&&v<thresholds[i]&&(i===0||thresholds[i-1]+hysteresis[i-1]<thresholds[i]-v)))throw Error("invalid LOD boundary");
 if(previous===-1)return thresholds.findIndex(v=>distance<=v)===-1?3:thresholds.findIndex(v=>distance<=v);
 let t=previous;
 while(t<3&&distance>thresholds[t]+hysteresis[t])t++;
 while(t>0&&distance<=thresholds[t-1]-hysteresis[t-1])t--;
 return t;
}
export function stableDetailFrame(items,camera,previous=null,options={}){
 const {triangleCaps=[5400,4200,2400],instanceCaps=[70,150,280],thresholds=[3,9,16],hysteresis=[.35,.65,1],retainMeters=.8}=options;
 if(!Array.isArray(items)||!Array.isArray(camera)||camera.length!==2||!camera.every(Number.isFinite)||![triangleCaps,instanceCaps].every(a=>Array.isArray(a)&&a.length===3&&a.every(v=>Number.isSafeInteger(v)&&v>=0))||!Number.isFinite(retainMeters)||retainMeters<0)throw Error("invalid frame");
 const states=Object.create(null),selected=[],triangles=[0,0,0],counts=[0,0,0],bins=[[],[],[]];
 const prior=previous?.states??Object.create(null),oldSelected=new Map((previous?.selected??[]).map(p=>[p.id,p]));
 for(const item of items.slice().sort((a,b)=>order(a.id,b.id))){
  if(typeof item.id!=="string"||Object.hasOwn(states,item.id)||![item.x,item.z].every(Number.isFinite)||!Array.isArray(item.variants)||item.variants.length!==3)throw Error("invalid prepared item");
  const d=Math.hypot(item.x-camera[0],item.z-camera[1]),t=stableTier(d,Object.hasOwn(prior,item.id)?prior[item.id]:-1,thresholds,hysteresis);
  states[item.id]=t;if(t===3)continue;
  const old=oldSelected.get(item.id);
  bins[t].push({item,d,rank:d-(old?.desiredTier===t?retainMeters:0),old});
 }
 for(let t=0;t<3;t++){
  bins[t].sort((a,b)=>a.rank-b.rank||order(a.item.id,b.item.id));
  for(const {item,old} of bins[t]){
   if(counts[t]>=instanceCaps[t])break;
   // Retain previous quality while in the same desired tier, avoiding budget oscillation.
   // A previously degraded object is upgraded only after crossing a hysteretic tier boundary.
   const start=old?.desiredTier===t?Math.max(t,old.actualTier):t;
   for(let q=start;q<3;q++){
    const v=item.variants[q];if(!v)continue;
    if(!Number.isSafeInteger(v.triangles)||v.triangles<0)throw Error("invalid cached cost");
    if(triangles[t]+v.triangles>triangleCaps[t])continue;
    selected.push({...v,id:item.id,desiredTier:t,actualTier:q});triangles[t]+=v.triangles;counts[t]++;break;
   }
  }
 }
 return {states,selected,triangles,counts};
}

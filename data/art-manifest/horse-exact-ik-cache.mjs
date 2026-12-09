// Experimental per-frame cache for pinned trunkModule (horse-trunk-contact.mjs blob 7ea8a2ff90b245758bd8148ca673a420cb3ef7fb); immutable results assumed. No approximate coordinates.
export function createExactIKCache(trunk){
 const ids=['FL','FR','HL','HR'],rad=Math.PI/180;let cache=new Map(),requests=0,solves=0,maxRequests=0,maxSolves=0,frameRequests=0,frameSolves=0,frames=0;
 function begin(){maxRequests=Math.max(maxRequests,frameRequests);maxSolves=Math.max(maxSolves,frameSolves);cache.clear();frameRequests=0;frameSolves=0;frames++;}
 function solve(feet,y,options={}){
  requests++;frameRequests++;
  // Only this selector's two options are supported. Delegate all others without caching.
  const tilt=options.maxTiltDeg===undefined?20:options.maxTiltDeg,pref=options.rootPreferenceY===undefined?y:options.rootPreferenceY,valid=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
  const supported=Object.keys(options).every(k=>['rootPreferenceY','maxTiltDeg'].includes(k))&&Number.isFinite(y)&&Number.isFinite(pref)&&Number.isFinite(tilt)&&tilt>=0&&tilt<=40&&ids.every(id=>valid(feet?.[id]?.center)&&valid(feet?.[id]?.normal)&&Math.hypot(...feet[id].normal)>=1e-8);
  let key=null;
  if(supported){
   // Mirror pinned trunkModule's normalization and effective maximum tilt exactly.
   // Above the mean terrain slope, a larger tilt cap is the same candidate.
   let sum=[0,0,0];for(const id of ids){const n=feet[id].normal,l=Math.hypot(...n);sum=sum.map((x,i)=>x+n[i]*(1/l));}
   const l=Math.hypot(...sum),ny=sum[1]*(1/l),wanted=Math.min(Math.acos(Math.max(-1,Math.min(1,ny))),tilt*rad);
   if(Number.isFinite(wanted))key=JSON.stringify([y,...ids.map(id=>[feet[id].center,feet[id].normal]),pref,wanted]);
  }
  if(key!==null&&cache.has(key))return cache.get(key);
  const p=trunk.solve(feet,y,options);if(key!==null)cache.set(key,p);solves++;frameSolves++;return p;
 }
 function stats(){return {requests,solves,frames,maxRequests:Math.max(maxRequests,frameRequests),maxSolves:Math.max(maxSolves,frameSolves)};}
 return {solve,begin,stats};
}

// V10.9 offline bounded chunk scheduler. Synchronous preparation callback;
// maxBuilds limits calls, not elapsed CPU time. No production world ownership.
const cmp=(a,b)=>a<b?-1:a>b?1:0;
export function createDetailChunkCache({chunkSize=8,radius=18,maxChunks=40,maxItems=18000,maxBuilds=2}={}){
 if(!Number.isFinite(chunkSize)||chunkSize<1||chunkSize>64||!Number.isFinite(radius)||radius<0||radius>128||!Number.isSafeInteger(maxChunks)||maxChunks<1||!Number.isSafeInteger(maxItems)||maxItems<0||!Number.isSafeInteger(maxBuilds)||maxBuilds<0)throw Error("invalid cache config");
 const cache=new Map();let revision=null,tick=0;
 function bounds(ix,iz){return {minX:ix*chunkSize,minZ:iz*chunkSize,maxX:(ix+1)*chunkSize,maxZ:(iz+1)*chunkSize};}
 function step(camera,nextRevision,build){
  if(!Array.isArray(camera)||camera.length!==2||!camera.every(v=>Number.isFinite(v)&&Math.abs(v)<1e6)||typeof nextRevision!=="string"||!nextRevision.length||typeof build!=="function")throw Error("invalid cache request");
  tick++;let invalidated=0,evicted=0,built=0,hits=0,oversize=0;
  if(revision!==nextRevision){invalidated=cache.size;cache.clear();revision=nextRevision;}
  const wanted=[];
  for(let iz=Math.floor((camera[1]-radius)/chunkSize);iz<=Math.floor((camera[1]+radius)/chunkSize);iz++)for(let ix=Math.floor((camera[0]-radius)/chunkSize);ix<=Math.floor((camera[0]+radius)/chunkSize);ix++){
   const b=bounds(ix,iz),dx=Math.max(b.minX-camera[0],0,camera[0]-b.maxX),dz=Math.max(b.minZ-camera[1],0,camera[1]-b.maxZ),distance=Math.hypot(dx,dz);
   if(distance<=radius)wanted.push({key:ix+":"+iz,ix,iz,b,distance,center:Math.hypot(camera[0]-(b.minX+b.maxX)/2,camera[1]-(b.minZ+b.maxZ)/2)});
  }
  wanted.sort((a,b)=>a.distance-b.distance||a.center-b.center||cmp(a.key,b.key));
  const active=wanted.slice(0,maxChunks),keys=new Set(active.map(p=>p.key));
  let total=[...cache.values()].reduce((s,e)=>s+e.items.length,0);
  function remove(key){total-=cache.get(key).items.length;cache.delete(key);evicted++;}
  for(const p of active)if(cache.has(p.key)){cache.get(p.key).last=tick;hits++;}
  for(const p of active){
   if(cache.has(p.key)||built>=maxBuilds)continue;
   const items=build({...p.b,ix:p.ix,iz:p.iz,revision});built++;
   if(!Array.isArray(items)||new Set(items.map(i=>i.id)).size!==items.length||items.some(i=>!i||typeof i.id!=="string"||!Number.isFinite(i.x)||!Number.isFinite(i.z)||i.x<p.b.minX||i.x>=p.b.maxX||i.z<p.b.minZ||i.z>=p.b.maxZ))throw Error("invalid chunk payload");
   if(items.length>maxItems){oversize++;continue;}
   const victims=[...cache.entries()].filter(([k])=>!keys.has(k)).sort((a,b)=>a[1].last-b[1].last||cmp(a[0],b[0]));
   for(const [key] of victims){if(cache.size<maxChunks&&total+items.length<=maxItems)break;remove(key);}
   if(cache.size>=maxChunks||total+items.length>maxItems)continue;
   cache.set(p.key,{items,last:tick});total+=items.length;
  }
  const items=[],seen=new Set(),loaded=[];
  for(const p of active){const e=cache.get(p.key);if(!e)continue;loaded.push(p.key);for(const item of e.items){if(seen.has(item.id))throw Error("duplicate active detail id");seen.add(item.id);items.push(item);}}
  return {revision,items,loaded,wanted:active.map(p=>p.key),pending:active.length-loaded.length,truncated:wanted.length-active.length,stats:{built,hits,evicted,invalidated,oversize,residentChunks:cache.size,residentItems:total}};
 }
 return {step};
}

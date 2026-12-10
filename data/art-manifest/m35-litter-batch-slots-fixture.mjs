import {streamingScenario} from './m35-litter-streaming-fixture.mjs';
import {updateBatchSlots} from './m35-litter-batch-slots.mjs';
export function slotScenario(anchors,cal,hz,assert){
 let prev={},full=0,writes=0,realloc=0,peakCapacity=0,peakVisible=0,peakGroups=0,releases=0,frames=0,moves=0;
 streamingScenario(anchors,cal,hz,"reserve",assert,(p,f,active,cap)=>{
 const all=Object.fromEntries(active.flatMap(c=>c.anchors.map(a=>[a.id,a]))),desired={};
 for(const [id,v] of Object.entries(p.items)){if(f.ghosts[id])continue;const a=all[id],mesh=a.fixed?"leaf:torn-lod2":a.kind+":"+a.variant+"-lod"+v.lod,key=v.chunk+"/"+mesh;(desired[key]??=[]).push(id)}
 const next={};let capacity=0,visible=0;const ids=new Set();
 for(const key of Object.keys(desired).sort()){const q=updateBatchSlots(desired[key],prev[key]);assert(q.visible===desired[key].length,"batch size");assert(q.capacity>=q.visible,"capacity");assert(JSON.stringify(q)===JSON.stringify(updateBatchSlots([...desired[key]].reverse(),prev[key])),"determinism");for(const id of q.slots){assert(!ids.has(id)&&desired[key].includes(id),"ownership");ids.add(id)}
 capacity+=q.capacity;visible+=q.visible;writes+=q.reallocated?q.visible:q.dirty.length;full+=q.visible;realloc+=+q.reallocated;moves+=q.moved.length;next[key]=q}
 for(const key of Object.keys(prev))if(!next[key])releases++;
 assert(ids.size+Object.keys(f.ghosts).length===Object.keys(p.items).length,"coverage");peakCapacity=Math.max(peakCapacity,capacity);peakVisible=Math.max(peakVisible,visible);peakGroups=Math.max(peakGroups,Object.keys(next).length);prev=next;frames++;
 });
 return {hz,frames,full,writes,realloc,releases,moves,peakCapacity,peakVisible,peakGroups,writeReduction:1-writes/full,rawTransformBytes:peakCapacity*48};
}

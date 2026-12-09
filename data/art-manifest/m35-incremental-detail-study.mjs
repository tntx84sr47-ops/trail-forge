// V10.10 bounded incremental study; no native worker or elapsed-time guarantee.
import {scatterGroundDetails} from "./m35-ground-detail-scatter.mjs";
import {createFitTemplates,incrementalFitCandidate} from "./m35-incremental-fit.mjs";
import {stableDetailFrame} from "./m35-stable-detail-lod.mjs";
import {lodTransitionFrame} from "./m35-lod-transition.mjs";
const cmp=(a,b)=>a<b?-1:a>b?1:0;
export function createIncrementalDetailStudy({chunkSize=8,radius=18,maxChunks=40,maxCandidates=10000,maxNewChunks=2,maxSamples=16384,maxCompletions=96,templateLimit=64,reserve=.2}={}){
 if(![chunkSize,radius,reserve].every(Number.isFinite)||chunkSize<1||chunkSize>16||radius<0||radius>64||reserve<0||reserve>=1||![maxChunks,maxCandidates,maxNewChunks,maxSamples,maxCompletions].every(v=>Number.isSafeInteger(v)&&v>=1)||maxChunks>256)throw Error("invalid incremental configuration");
 const chunks=new Map(),templates=createFitTemplates(templateLimit);
 let revision=null,identity=null,previous=null,fade=null,tick=0,total=0;
 function step({camera,revision:nextRevision,sample,profile="wetland_margin",seed=42,density=.8,dt=1/60}){
  if(!Array.isArray(camera)||camera.length!==2||!camera.every(v=>Number.isFinite(v)&&Math.abs(v)<1e6)||typeof nextRevision!=="string"||!nextRevision||typeof sample!=="function"||!Number.isSafeInteger(seed)||!Number.isFinite(density)||density<0||density>1||!Number.isFinite(dt)||dt<0)throw Error("invalid incremental request");
  const nextIdentity=JSON.stringify([nextRevision,profile,seed,density]),reset=identity!==nextIdentity;
  let invalidated=0,evictions=0,admissions=0,samples=0,completed=0,hits=0;
  if(reset){invalidated=chunks.size;chunks.clear();templates.clear();total=0;previous=null;fade=null;identity=nextIdentity;revision=nextRevision;}
  tick++;
  const desired=[];
  for(let iz=Math.floor((camera[1]-radius)/chunkSize);iz<=Math.floor((camera[1]+radius)/chunkSize);iz++)for(let ix=Math.floor((camera[0]-radius)/chunkSize);ix<=Math.floor((camera[0]+radius)/chunkSize);ix++){
   const b={minX:ix*chunkSize,minZ:iz*chunkSize,maxX:(ix+1)*chunkSize,maxZ:(iz+1)*chunkSize},dx=Math.max(b.minX-camera[0],0,camera[0]-b.maxX),dz=Math.max(b.minZ-camera[1],0,camera[1]-b.maxZ),distance=Math.hypot(dx,dz);
   if(distance<=radius)desired.push({key:ix+":"+iz,b,distance,center:Math.hypot(camera[0]-(b.minX+b.maxX)/2,camera[1]-(b.minZ+b.maxZ)/2)});
  }
  desired.sort((a,b)=>a.distance-b.distance||a.center-b.center||cmp(a.key,b.key));
  const active=desired.slice(0,maxChunks),keys=new Set(active.map(p=>p.key));
  for(const p of active){const e=chunks.get(p.key);if(e){e.last=tick;hits++;}}
  for(const p of active){
   if(chunks.has(p.key)||admissions>=maxNewChunks)continue;
   admissions++;
   const raw=scatterGroundDetails({...p.b,profile,seed,density});
   const victims=[...chunks.entries()].filter(([k])=>!keys.has(k)).sort((a,b)=>a[1].last-b[1].last||cmp(a[0],b[0]));
   for(const [key,e] of victims){if(chunks.size<maxChunks&&total+raw.length<=maxCandidates)break;total-=e.raw.length;chunks.delete(key);evictions++;}
   if(chunks.size>=maxChunks||total+raw.length>maxCandidates)continue;
   // Deterministic order within a chunk, independent of later camera movement.
   raw.sort((a,b)=>Math.hypot(a.x-(p.b.minX+p.b.maxX)/2,a.z-(p.b.minZ+p.b.maxZ)/2)-Math.hypot(b.x-(p.b.minX+p.b.maxX)/2,b.z-(p.b.minZ+p.b.maxZ)/2)||cmp(a.id,b.id));
   chunks.set(p.key,{raw,index:0,items:[],job:null,next:null,last:tick});total+=raw.length;
  }
  // Resume nearest incomplete chunk. Never call the provider after quota exhaustion.
  for(const p of active){
   const e=chunks.get(p.key);if(!e)continue;
   while(e.index<e.raw.length&&samples<maxSamples&&completed<maxCompletions){
    if(!e.job){e.job=incrementalFitCandidate(e.raw[e.index],templates);e.next=e.job.next();}
    while(!e.next.done&&samples<maxSamples){const {x,z}=e.next.value;samples++;e.next=e.job.next(sample(x,z));}
    if(!e.next.done)break;
    if(e.next.value)e.items.push(e.next.value);
    e.index++;completed++;e.job=null;e.next=null;
   }
   if(samples>=maxSamples||completed>=maxCompletions)break;
  }
  const items=[],seen=new Set();let pending=0,ready=0,partial=0;
  for(const p of active){const e=chunks.get(p.key);if(!e){pending++;continue;}if(e.index===e.raw.length)ready++;else{pending++;partial++;}
   for(const item of e.items){if(seen.has(item.id))throw Error("duplicate active id");seen.add(item.id);items.push(item);}
  }
  const target=stableDetailFrame(items,camera,previous,{triangleCaps:[5400,4200,2400].map(v=>Math.floor(v*(1-reserve))),instanceCaps:[70,150,280].map(v=>Math.floor(v*(1-reserve)))});
  fade=lodTransitionFrame(target,fade,{dt,duration:.24});previous=target;
  return {revision,reset,target,fade,stats:{samples,completed,admissions,hits,evictions,invalidated,pending,ready,partial,active:active.length,truncated:desired.length-active.length,residentChunks:chunks.size,residentCandidates:total,residentItems:[...chunks.values()].reduce((s,e)=>s+e.items.length,0),template:templates.stats()}};
 }
 return {step};
}

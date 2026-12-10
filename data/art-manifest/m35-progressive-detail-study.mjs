// V10.11 progressive candidate preparation, offline experiment.
// Two independent passes preserve terrain validation for every submitted variant.
import {scatterGroundDetails} from "./m35-ground-detail-scatter.mjs";
import {createFitTemplates,incrementalFitCandidate} from "./m35-incremental-fit.mjs";
import {stableDetailFrame} from "./m35-stable-detail-lod.mjs";
import {lodTransitionFrame} from "./m35-lod-transition.mjs";
const cmp=(a,b)=>a<b?-1:a>b?1:0;
export function createProgressiveDetailStudy({maxSamples=16384,maxCompletions=192,maxChunks=40,maxCandidates=10000,lookahead=6,coarseShare=.65,upgradeInterval=12}={}){
 if(![maxSamples,maxCompletions,maxChunks,maxCandidates,upgradeInterval].every(v=>Number.isSafeInteger(v)&&v>0)||maxChunks>256||!Number.isFinite(lookahead)||lookahead<0||lookahead>16||!Number.isFinite(coarseShare)||coarseShare<=0||coarseShare>=1)throw Error("invalid progressive config");
 const chunks=new Map(),templates=createFitTemplates();let identity=null,previous=null,fade=null,lastCamera=null,tick=0,total=0;
 function step({camera,revision,sample,profile="wetland_margin",seed=42,density=.35,dt=1/30}){
  if(!Array.isArray(camera)||camera.length!==2||!camera.every(v=>Number.isFinite(v)&&Math.abs(v)<1e6)||typeof revision!=="string"||!revision||typeof sample!=="function"||!Number.isSafeInteger(seed)||!Number.isFinite(density)||density<0||density>1||!Number.isFinite(dt)||dt<0)throw Error("invalid progressive request");
  const token=JSON.stringify([revision,profile,seed,density]),reset=token!==identity;
  if(reset){chunks.clear();templates.clear();total=0;previous=null;fade=null;lastCamera=null;identity=token;}
  tick++;const dx=lastCamera?camera[0]-lastCamera[0]:0,dz=lastCamera?camera[1]-lastCamera[1]:0,speed=Math.hypot(dx,dz),lead=speed>0&&speed<=4?lookahead:0;
  const predicted=[camera[0]+(lead?dx/speed*lead:0),camera[1]+(lead?dz/speed*lead:0)];lastCamera=[...camera];
  const desired=[];
  for(let iz=Math.floor((camera[1]-18)/8);iz<=Math.floor((camera[1]+18)/8);iz++)for(let ix=Math.floor((camera[0]-18)/8);ix<=Math.floor((camera[0]+18)/8);ix++){
   const b={minX:ix*8,minZ:iz*8,maxX:(ix+1)*8,maxZ:(iz+1)*8},distance=Math.hypot(Math.max(b.minX-camera[0],0,camera[0]-b.maxX),Math.max(b.minZ-camera[1],0,camera[1]-b.maxZ));
   if(distance<=18)desired.push({key:ix+":"+iz,b,distance,center:Math.hypot(camera[0]-(b.minX+b.maxX)/2,camera[1]-(b.minZ+b.maxZ)/2),ahead:Math.hypot(predicted[0]-(b.minX+b.maxX)/2,predicted[1]-(b.minZ+b.maxZ)/2)});
  }
  desired.sort((a,b)=>a.distance-b.distance||a.center-b.center||cmp(a.key,b.key));
  const active=desired.slice(0,maxChunks),keys=new Set(active.map(p=>p.key));
  let admissions=0,evictions=0,samples=0,completed=0,coarseDone=0,fineDone=0;
  for(const p of active)if(chunks.has(p.key))chunks.get(p.key).last=tick;
  const admissionOrder=active.slice().sort((a,b)=>Math.min(a.center,a.ahead)-Math.min(b.center,b.ahead)||cmp(a.key,b.key));
  for(const p of admissionOrder){
   if(chunks.has(p.key)||admissions>=2)continue;admissions++;
   const raw=scatterGroundDetails({...p.b,profile,seed,density});
   for(const [key,e] of [...chunks.entries()].filter(([k])=>!keys.has(k)).sort((a,b)=>a[1].last-b[1].last||cmp(a[0],b[0]))){if(chunks.size<maxChunks&&total+raw.length<=maxCandidates)break;total-=e.raw.length;chunks.delete(key);evictions++;}
   if(chunks.size>=maxChunks||total+raw.length>maxCandidates)continue;
   raw.sort((a,b)=>Math.hypot(a.x-camera[0],a.z-camera[1])-Math.hypot(b.x-camera[0],b.z-camera[1])||cmp(a.id,b.id));
   chunks.set(p.key,{raw,items:new Map(),coarse:{index:0,job:null,next:null,served:tick},fine:{index:0,job:null,next:null,served:tick},last:tick});total+=raw.length;
  }
  function work(phase,limit,completionLimit){
   const ranked=active.filter(p=>chunks.has(p.key)).sort((a,b)=>{
    const age=p=>Math.min(18,(tick-chunks.get(p.key)[phase].served)*.15);
    const rank=p=>phase==="coarse"?Math.min(p.center,p.ahead)-age(p):p.center-age(p);
    return rank(a)-rank(b)||cmp(a.key,b.key);
   });
   const startCompleted=completed;
   for(const p of ranked){const e=chunks.get(p.key),s=e[phase],end=phase==="coarse"?e.raw.length:e.coarse.index;
    while(s.index<end&&samples<limit&&completed<maxCompletions&&completed-startCompleted<completionLimit){
     const raw=e.raw[s.index];s.served=tick;
     if(!s.job){s.job=incrementalFitCandidate(raw,templates,{tiers:phase==="coarse"?[2]:[1,0]});s.next=s.job.next();}
     while(!s.next.done&&samples<limit){const {x,z}=s.next.value;samples++;s.next=s.job.next(sample(x,z));}
     if(!s.next.done)break;
     const value=s.next.value;
     if(value){const old=e.items.get(raw.id);e.items.set(raw.id,{...value,variants:value.variants.map((v,i)=>v??old?.variants[i]??null)});}
     s.index++;completed++;if(phase==="coarse")coarseDone++;else fineDone++;s.job=null;s.next=null;
    }
    if(samples>=limit||completed>=maxCompletions||completed-startCompleted>=completionLimit)break;
   }
  }
  const coarseQuota=Math.floor(maxSamples*coarseShare),coarseCompletion=Math.max(1,Math.floor(maxCompletions*coarseShare));
  work("coarse",coarseQuota,coarseCompletion);work("fine",maxSamples,maxCompletions);work("coarse",maxSamples,maxCompletions);
  const items=[];let coarseReady=0,fullReady=0,coarseOnly=0;
  for(const p of active){const e=chunks.get(p.key);if(!e)continue;if(e.coarse.index===e.raw.length)coarseReady++;if(e.fine.index===e.raw.length)fullReady++;
   for(const v of e.items.values()){items.push(v);if(v.variants[2]&&!v.variants[0]&&!v.variants[1])coarseOnly++;}
  }
  // Controlled periodic reevaluation of degraded variants. Prior desired tier is
  // retained for hysteresis; only the prior actual tier floor is relaxed.
  const history=previous&&tick%upgradeInterval===0?{...previous,selected:previous.selected.map(p=>({...p,actualTier:p.desiredTier}))}:previous;
  const target=stableDetailFrame(items,camera,history,{triangleCaps:[4320,3360,1920],instanceCaps:[56,120,224]});
  fade=lodTransitionFrame(target,fade,{dt,duration:.24});previous=target;
  return {reset,target,fade,stats:{samples,completed,coarseDone,fineDone,coarseReady,fullReady,coarseOnly,active:active.length,pending:active.length-fullReady,residentChunks:chunks.size,residentCandidates:total,residentItems:[...chunks.values()].reduce((s,e)=>s+e.items.size,0),admissions,evictions,template:templates.stats()}};
 }
 return {step};
}

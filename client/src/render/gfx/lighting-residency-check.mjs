import assert from 'node:assert/strict';
import {inspectResidency,planResidency} from './lighting-residency-policy.mjs';
import {nextWarmup} from './lighting-resource-preparation.mjs';
let checks=0;const check=(x,m)=>{checks++;assert.ok(x,m);};
const MiB=1048576;
const allocation=(id,n,state='resident')=>({id,bytes:n*MiB,state});
const variant=(key,allocations,lastUse,pinned=false,inUse=false)=>({key,allocations,lastUse,pinned,inUse});
const base={epoch:'e1',capturedAt:1,limitBytes:160*MiB,reserveBytes:16*MiB,maxVariants:4,pressure:'normal',deviceLost:false,
 allocations:[allocation('shared',20),allocation('safe',8),allocation('active',24),allocation('old-a',24),allocation('old-b',16),allocation('pending',12,'retiring')],
 variants:[variant('safe',['shared','safe'],0,true),variant('active',['shared','active'],9,false,true),variant('old-a',['shared','old-a'],1),variant('old-b',['shared','old-b'],2)]};
const req=(key,n,epoch='e1')=>({key,additionalBytes:n*MiB,epoch});
check(inspectResidency(base).usedBytes===104*MiB,'shared counted once; retiring counted');
check(inspectResidency(base).availableBytes===40*MiB,'reserve subtracted');
const r=planResidency(base,req('next',48));
check(r.action==='release-first'&&r.victims.join(',')==='old-a'&&r.reclaimableBytes===24*MiB,'oldest optional, no shared or pinned bytes reclaimed');
const retiring={...base,variants:base.variants.filter(v=>v.key!=='old-a'),allocations:base.allocations.map(a=>a.id==='old-a'?{...a,state:'retiring'}:a)};
check(planResidency(retiring,req('next',48)).action!=='prepare','retiring bytes are not free');
const reclaimed={...retiring,allocations:retiring.allocations.filter(a=>a.id!=='old-a')};
check(planResidency(reclaimed,req('next',48)).action==='prepare','actual reclamation allows preparation');
check(planResidency(base,req('active',0)).action==='reuse','existing zero-byte reuse');
check(planResidency(base,req('active',1)).action==='deny','no ambiguous existing variant growth');
check(planResidency(base,req('next',200)).action==='deny','no destructive eviction for impossible request');
check(planResidency({...base,pressure:'critical'},req('next',0)).action==='restore','critical restore');
check(planResidency({...base,deviceLost:true},req('next',0)).action==='restore','device loss');
check(planResidency({...base,pressure:'unknown'},req('next',0)).action==='restore','unknown pressure');
check(planResidency({...base,pressure:'warning'},req('next',0)).action==='release-first','warning releases optional, never prepare');
check(planResidency(base,req('next',1,'other')).action==='deny','epoch');
for(const bad of [{...base,allocations:[...base.allocations,base.allocations[0]]},{...base,variants:[...base.variants,base.variants[0]]},{...base,allocations:base.allocations.map(a=>a.id==='safe'?{...a,state:'retiring'}:a)},{...base,variants:[variant('bad',['missing'],0)]},{...base,reserveBytes:161*MiB}]){
 check(!inspectResidency(bad).valid,'reject invalid snapshot');
}
const scope={epoch:'e1',backend:'metal/mobile',pipelineRevision:'a',assetRevision:'a',targetSignature:'a'};
const job={key:'next',scope:JSON.stringify(Object.values(scope)),profile:'high'};
const window={authority:'world-quality',safeWindow:true,gameplay:false,thermal:'nominal',memory:'normal',inFlight:false,deviceLost:false,renderFailure:false,batterySaver:false,now:1,expiresAt:5,scope,requireResidency:true,request:req('next',48)};
check(nextWarmup([job],{...window,residency:base})===null,'no prepare before release');
check(nextWarmup([job],{...window,residency:reclaimed})===job,'prepare after confirmed release');
check(nextWarmup([job],{...window,residency:null})===null,'missing required accounting');
check(nextWarmup([job],{...window,residency:reclaimed,request:req('different',48)})===null,'request must match job');
check(nextWarmup([job],{...window,residency:{...reclaimed,epoch:'other'}})===null,'snapshot scope');
check(nextWarmup([job],{...window,now:3,residency:reclaimed})===null,'stale snapshot');
check(nextWarmup([job],{...window,residency:{...reclaimed,capturedAt:2}})===null,'future snapshot');
// Simulate repeated travel: independent synthetic host acknowledges actual reclamation before allocation.
// Not engine allocation, actual GPU memory, time or thermal measurement.
let s={...base,allocations:[allocation('shared',20),allocation('safe',8)],variants:[variant('safe',['shared','safe'],0,true)]};
let peak=inspectResidency(s).usedBytes,evictions=0,prepared=0,maxVariants=1,blockedWhileRetiring=0;
for(let i=1;i<=1200;i++){
 const key='zone-'+i,n=24+(i%3)*8,request=req(key,n);
 let d=planResidency(s,request);
 if(d.action==='release-first'){
  const victims=new Set(d.victims),keep=s.variants.filter(v=>!victims.has(v.key)),refs=new Set(keep.flatMap(v=>v.allocations));
  const release=new Set(s.variants.filter(v=>victims.has(v.key)).flatMap(v=>v.allocations).filter(k=>!refs.has(k)));
  check(!victims.has('safe')&&!release.has('shared')&&!release.has('safe'),'keep safety and shared allocations');
  const pending={...s,variants:keep,allocations:s.allocations.map(a=>release.has(a.id)?{...a,state:'retiring'}:a)};
  check(inspectResidency(pending).usedBytes===inspectResidency(s).usedBytes,'pending still charged');
  if(planResidency(pending,request).action!=='prepare')blockedWhileRetiring++;
  s={...pending,allocations:pending.allocations.filter(a=>!release.has(a.id))};
  evictions+=victims.size;d=planResidency(s,request);
 }
 check(d.action==='prepare','route admission after release');
 s={...s,allocations:[...s.allocations,allocation(key,n)],variants:[...s.variants,variant(key,['shared',key],i)]};prepared++;
 const a=inspectResidency(s);check(a.valid&&!a.overBudget&&a.variantCount<=s.maxVariants,'route bound');
 peak=Math.max(peak,a.usedBytes);maxVariants=Math.max(maxVariants,a.variantCount);
}
console.log(JSON.stringify({suite:'M37 residency',checks,status:'PASS',prepared,evictions,peakMiB:peak/MiB,maxVariants,blockedWhileRetiring,unboundedMiB:28+Array.from({length:1200},(_,i)=>24+((i+1)%3)*8).reduce((a,b)=>a+b,0),scope:'synthetic host accounting only'}));

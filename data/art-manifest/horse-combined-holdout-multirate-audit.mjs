// Run: node data/art-manifest/horse-combined-holdout-multirate-audit.mjs [slope] [maxCalls] [maxLegAttempts]
// Optional slope argument: -.18, -.06, .06, .18; split large audits.
import {readFileSync} from 'node:fs';
import {createCausalPoseExpanded,reSolveRender} from './horse-causal-pose-expanded.mjs';
import {createCausalCadence} from './horse-causal-cadence.mjs';
import {createIntegrated} from './horse-integrated-pose.mjs';
import {createHoofContactReference} from './horse-stance-contact.mjs';
import {createHorseTrunkSolver} from './horse-trunk-contact.mjs';
import {createSwingRecovery} from './horse-swing-recovery.mjs';
import {createBufferedPoseDriver} from './horse-buffered-pose-experiment.mjs';
import {bufferedRenderExpanded} from './horse-buffered-pose-expanded.mjs';
import {createExactIKCache} from './horse-exact-ik-cache.mjs';
import {createPreparedHorseTrunkSolver} from './horse-prepared-trunk.mjs';
import {createBudgetMemoHorseTrunkSolver} from './horse-budget-memo-trunk.mjs';
import {createOptimizedMandatoryHorseRecovery} from './horse-mandatory-recovery.mjs';
import {createCausalPosePrepared,bufferedRenderPrepared} from './horse-prepared-optional-search.mjs';
import {evaluateMotionBudget} from './horse-motion-budget-gate.mjs';
function makeReader(doc){
 const ids=['FL','FR','HL','HR'],dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),assert=(c,m)=>{if(!c)throw Error(m);},add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=v=>mul(v,1/Math.hypot(...v)),wrap=t=>((t%1)+1)%1,cl=t=>Math.max(0,Math.min(1,t)),mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
 const qm=(a,b)=>[...add(add(mul(a.slice(0,3),b[3]),mul(b.slice(0,3),a[3])),cross(a.slice(0,3),b.slice(0,3))),a[3]*b[3]-dot(a.slice(0,3),b.slice(0,3))],rot=(q,v)=>{const u=q.slice(0,3),t=mul(cross(u,v),2);return add(v,add(mul(t,q[3]),cross(u,t)));};
 function slerp(a,b,t){let d=dot(a,b);if(d<0){b=mul(b,-1);d=-d;}if(d>.9995)return unit(mix(a,b,t));const th=Math.acos(Math.max(-1,Math.min(1,d)));return unit(add(mul(a,Math.sin((1-t)*th)/Math.sin(th)),mul(b,Math.sin(t*th)/Math.sin(th))));}
 function decode(s){const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',b=new Uint8Array(Math.floor(s.length*3/4));let acc=0,bits=0,n=0;for(const c of s){if(c==='=')break;const v=alphabet.indexOf(c);assert(v>=0,'base64');acc=(acc<<6)|v;bits+=6;if(bits>=8){bits-=8;b[n++]=(acc>>>bits)&255;}}return b.subarray(0,n);}
 function reader(doc){
  const b=decode(doc.buffers[0].uri.split(',')[1]),dv=new DataView(b.buffer,b.byteOffset,b.byteLength),parent=doc.nodes.map(()=>-1),cache=new Map();doc.nodes.forEach((n,i)=>(n.children||[]).forEach(j=>parent[j]=i));
  function read(i){if(cache.has(i))return cache.get(i);const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],k={SCALAR:1,VEC3:3,VEC4:4}[a.type];assert(k&&a.componentType===5126&&!a.sparse&&v.buffer===0,'accessor');const base=(v.byteOffset||0)+(a.byteOffset||0),stride=v.byteStride||4*k,out=Array.from({length:a.count},(_,j)=>Array.from({length:k},(_,l)=>dv.getFloat32(base+j*stride+l*4,true)));cache.set(i,out);return out;}
  const clips={};for(const a of doc.animations){const channels=a.channels.map(c=>{const s=a.samplers[c.sampler];assert(s.interpolation==='LINEAR','interpolation');return {node:c.target.node,path:c.target.path,t:read(s.input).map(v=>v[0]),v:read(s.output)};});clips[a.name]={duration:channels[0].t.at(-1),speed:a.extras.referenceSpeed,channels};}
  const get=n=>doc.nodes.findIndex(v=>v.name===n),legs=ids.map(id=>{const hip=doc.nodes[get('hip.'+id)].translation,u=doc.nodes[get('knee.'+id)].translation[1],l=doc.nodes[get('ankle.'+id)].translation[1];return {id,hip,u:-u,l:-l,sole:[.0237,-(hip[1]+u+l),0]};});
  function sample(name,time){const a=clips[name],t=wrap(time/a.duration)*a.duration,p=doc.nodes.map(n=>({t:n.translation||[0,0,0],q:n.rotation||[0,0,0,1]}));
   for(const c of a.channels){let l=0,h=c.t.length-1;while(h-l>1){const m=(h+l)>>1;if(c.t[m]<=t)l=m;else h=m;}const u=cl((t-c.t[l])/(c.t[h]-c.t[l]));if(c.path==='rotation')p[c.node].q=slerp(c.v[l],c.v[h],u);else if(c.path==='translation')p[c.node].t=mix(c.v[l],c.v[h],u);else throw Error('track');}
   const globals=[];function global(i){if(globals[i])return globals[i];const j=parent[i],n=p[i];if(j<0)return globals[i]=n;const g=global(j);return globals[i]={t:add(g.t,rot(g.q,n.t)),q:qm(g.q,n.q)};}
   return {rootY:p[get('trunk')].t[1],points:legs.map(l=>{const n=global(get('ankle.'+l.id));return add(n.t,rot(n.q,l.sole));})};
  }
  return {sample,clips,legs};
 }

 return reader(doc);
}



function auditFixed(docs,reader,make,makeContact,makeTrunk,create,selectorFactory,driverFactory,slopes=[-.12,-.03,.09,.15],budget={}){
 const ids=['FL','FR','HL','HR'],dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),assert=(v,m)=>{if(!v)throw Error(m);},rows=[];
 const schedules=[[[0,1],[.17,1.14],[.38,.86],[.57,1.08],[.88,.89],[1.13,1.13],[1.66,.94]],[[0,.93],[.09,1.15],[.33,.85],[.47,1.11],[.82,.87],[1.08,1.15],[1.58,.85]]];
 for(const schedule of schedules)for(const slope of slopes){
  const lods=[];
  for(const doc of docs){
   const rig=reader(doc),clip=rig.clips.Gallop,normal=[-slope,1,0].map(x=>x/Math.hypot(slope,1)),contact=makeContact(),trunk=makeTrunk(rig.legs),solver=make(contact,trunk,rig.legs);
   const raw=(id,p,d)=>{const q=rig.sample('Gallop',p).points[ids.indexOf(id)],x=q[0]+clip.speed*d;return {center:[x,slope*x+Math.max(0,q[1]),q[2]],normal};};
   const anchor=(id,p,d)=>{const q=raw(id,p,d).center;return {center:[q[0],slope*q[0],q[2]],normal};};
   function stream(solver){const clock=create({duration:clip.duration,initial:schedule[0][1],gain:2/3,anchor});let t=0,idx=0;return goal=>{while(t<goal-1e-12){while(idx+1<schedule.length&&schedule[idx+1][0]<=t+1e-12)idx++;const end=Math.min(goal,schedule[idx+1]?.[0]??Infinity);clock.advance(end-t,schedule[idx][1]);t=end;}const s=clock.snapshot(),x=clip.speed*s.distance,feet={};for(const id of ids){const q=raw(id,s.phase,s.distance);feet[id]={raw:q,ground:[q.center[0],slope*q.center[0],q.center[2]],event:s.events[id]};}const f={time:s.phase,epoch:s.epoch,root:[x,slope*x,0],yaw:0,feet,preferredY:rig.sample('Gallop',s.phase).rootY};return {f,s,r:solver.solve(f)};};}
   function run(rate,mode){const fixedPrepared=mode===2?createBudgetMemoHorseTrunkSolver(rig.legs,budget):createPreparedHorseTrunkSolver(rig.legs),renderPrepared=mode===2?createBudgetMemoHorseTrunkSolver(rig.legs,budget):createPreparedHorseTrunkSolver(rig.legs),fixedCache=createExactIKCache(fixedPrepared),renderCache=createExactIKCache(renderPrepared),reference=selectorFactory(trunk,contact);
    const optimized=mode===2,rawFixed=optimized?createOptimizedMandatoryHorseRecovery(rig.legs):solver,rawRender=optimized?createOptimizedMandatoryHorseRecovery(rig.legs):solver;
    let transforms=0;const counted={...contact,toLocal(...args){transforms++;return contact.toLocal(...args);}};
    const sim=stream(rawFixed),render=stream(rawRender),selector=(optimized?createCausalPosePrepared:selectorFactory)(fixedCache,counted),baseline=stream(solver);let steps=0,extra=0;
    const driver=driverFactory({step:t=>{steps++;const {f,s,r}=sim(t);fixedCache.begin();fixedPrepared.begin();const p=selector.select(f,r,t);return {f,s,r:p};},render:(t,left,right,alpha)=>{extra++;const {f,s,r}=render(t);renderCache.begin();renderPrepared.begin();const p=(optimized?bufferedRenderPrepared:bufferedRenderExpanded)(f,r,left,right,alpha,renderCache,counted);return {f,s,r:p};}});
    const ticks=rate==='jitter'?Array.from({length:241},(_,i)=>i/120).flatMap((v,i)=>i===0?[v]:[(i-1)/120+(v-(i-1)/120)*(.21+.13*(i%5)),v]):Array.from({length:2*rate+1},(_,i)=>i/rate);
    let rejected=0,locked=0,peak=0,energy=0,accel=0,last=null,lastV=null,lastDt=0,maxAge=0;const samples=[];
    for(const t of ticks){const z=mode?driver.sample(t):{result:baseline(t),age:0};const {f,s,r}=z.result;maxAge=Math.max(maxAge,z.age);if(!r.ok){rejected++;last=null;lastV=null;}else{assert(Math.abs(r.pose.rootY-f.preferredY)<=.28+1e-8&&r.pose.tiltDeg<=20+1e-8,'root envelope');for(const id of ids){assert(r.pose.jointAngles[id].every((x,j)=>x<=[72,115,100][j]+1e-7),'joint');if(r.contacts[id].weight===1)locked=Math.max(locked,dist(r.pose.contacts[id].center,contact.toLocal(f.feet[id].event.center,normal,f.root,0).center));}if(last){const dt=t-last.t,d=dist(last.p,r.pose.rootTranslation),v=r.pose.rootTranslation.map((x,j)=>(x-last.p[j])/dt);peak=Math.max(peak,d);energy+=d*d;if(lastV)accel=Math.max(accel,dist(v,lastV)/((dt+lastDt)/2));lastV=v;lastDt=dt;}last={t,p:r.pose.rootTranslation};}if(rate!=='jitter'||Math.abs(t*120-Math.round(t*120))<1e-9)samples.push({s,p:r.ok?r.pose.rootTranslation:null});}
    assert(rejected===0&&locked<1e-8,'coverage or anchor');return {n:ticks.length,rejected,locked,peak,energy,accel,maxAge,steps,extra,samples,transforms,mandatory:optimized?{fixed:rawFixed.stats(),render:rawRender.stats()}:null,fixed:fixedCache.stats(),render:renderCache.stats(),fixedGeo:fixedPrepared.stats(),renderGeo:renderPrepared.stats()};
   }
   const rates=[30,45,60,90,120],runs=Object.fromEntries(rates.map(h=>[h,run(h,2)])),baseline=Object.fromEntries(rates.map(h=>[h,run(h,1)]));let poseDelta=0,anchorDelta=0;for(const h of [30,45,60,90])for(let i=0;i<runs[h].samples.length;i++){const tick=i*120/h;if(Math.abs(tick-Math.round(tick))>1e-9)continue;const q=runs[h].samples[i],r=runs[120].samples[Math.round(tick)];poseDelta=Math.max(poseDelta,dist(q.p,r.p));for(const id of ids){assert(q.s.events[id].id===r.s.events[id].id,'event id');anchorDelta=Math.max(anchorDelta,dist(q.s.events[id].center,r.s.events[id].center));}}assert(poseDelta<1e-10&&anchorDelta<1e-10&&rates.every(h=>runs[h].steps===241),'fixed tick regression');lods.push({runs,baseline,poseDelta,anchorDelta});
  }
  let lodDelta=0;for(const h of [30,45,60,90,120])for(let i=0;i<lods[0].runs[h].samples.length;i++)lodDelta=Math.max(lodDelta,dist(lods[0].runs[h].samples[i].p,lods[1].runs[h].samples[i].p));assert(lodDelta<1e-8,'LOD');const clean=x=>Object.fromEntries(Object.entries(x).map(([h,{samples,...m}])=>[h,m]));rows.push({schedule:schedules.indexOf(schedule),slope,rates:clean(lods[0].runs),baseline:clean(lods[0].baseline),poseDelta:Math.max(...lods.map(x=>x.poseDelta)),anchorDelta:Math.max(...lods.map(x=>x.anchorDelta)),lodDelta});
 }return rows;
}

const docs=['near','mid'].map(s=>JSON.parse(readFileSync(new URL('./horse-portable-'+s+'.gltf',import.meta.url),'utf8')));
const make=(c,t,l)=>createSwingRecovery(createIntegrated,c,t,l);
const slopes=process.argv[2]===undefined?[.15]:[Number(process.argv[2])];
if(slopes.some(s=>![-.12,-.03,.09,.15].includes(s)))throw Error('unsupported slope fixture');
const rows=auditFixed(docs,makeReader,make,createHoofContactReference,createHorseTrunkSolver,createCausalCadence,createCausalPoseExpanded,createBufferedPoseDriver,slopes,{maxCalls:Number(process.argv[3]??256),maxLegAttempts:Number(process.argv[4]??1536)});
const gate=evaluateMotionBudget(rows,{slopes,rates:[30,45,60,90,120],maxCalls:Number(process.argv[3]??256),maxLegAttempts:Number(process.argv[4]??1536)});
console.log(JSON.stringify({gate,rows},null,2));
if(!gate.pass)process.exitCode=1;

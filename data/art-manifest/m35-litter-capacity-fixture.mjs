import {streamingScenario} from './m35-litter-streaming-fixture.mjs';
import {composeResidentLitter} from './m35-litter-resident-compose.mjs';
import {viewAdmissionPriority} from './m35-litter-admission-priority.mjs';
import {updateBatchSlots} from './m35-litter-batch-slots.mjs';
export function reserveScenario(anchors,cal,hz,assert){
 let prev=null,states=[8,16,32,"family"].map(policy=>({policy,groups:{},writes:0,reallocations:0,releases:0,peak:0,capacitySum:0,full:0,frames:0}));
 streamingScenario(anchors,cal,hz,"reserve",assert,(p,f,active,cap)=>{
 const t=p.nowMs/1000,x=t<3?.325+.028*Math.sin(2*Math.PI*7*t):t<5?.325-(t-3)*.43:-.535+.025*Math.sin(t*17),camera={x,y:.23,z:.24,targetX:x,targetY:0,targetZ:0,width:1266,height:585,fovY:55};
 const all=Object.fromEntries(active.flatMap(c=>c.anchors.map(a=>[a.id,{...a,shadowPriority:1/Math.max(.05,Math.hypot(a.x-x,a.z-.24))}])));
 const q=composeResidentLitter(p,all,{cap,shadowCap:Math.min(1200,Math.floor(cap*.3)),nowMs:p.nowMs,previous:prev,priority:(_,a)=>viewAdmissionPriority(a,cal,camera)});prev=q;
 const desired={},family={};
 const mesh=(a,l)=>a.fixed?"leaf:torn-lod2":a.kind+":"+a.variant+"-lod"+l;
 for(const c of active)for(const a of c.anchors)for(const key of new Set([0,1,2].map(l=>c.id+"/"+mesh(a,l))))family[key]=(family[key]??0)+1;
 for(const [id,v] of Object.entries(q.admission.items)){if(q.fade.ghosts[id])continue;const key=v.chunk+"/"+mesh(all[id],v.lod);(desired[key]??=[]).push(id)}
 for(const s of states){const next={};let capacity=0;for(const [key,ids] of Object.entries(desired).sort(([a],[b])=>a<b?-1:a>b?1:0)){
 const prior=s.groups[key],slots=updateBatchSlots(ids,prior),need=slots.visible;
 let chosen=prior?.capacity??0;
 if(need>chosen){if(s.policy==="family")chosen=Math.max(need,family[key]);else{chosen=Math.max(s.policy,chosen*2);while(chosen<need)chosen*=2}}
 const realloc=chosen!==(prior?.capacity??0);
 assert(chosen>=need&&need<=family[key],"capacity");
 assert(slots.slots.length===need&&new Set(slots.slots).size===need&&slots.slots.every(id=>ids.includes(id)),"ownership");
 s.writes+=realloc?need:slots.dirty.length;s.reallocations+=+realloc;s.full+=need;capacity+=chosen;next[key]={...slots,capacity:chosen};
 }for(const key of Object.keys(s.groups))if(!next[key])s.releases++;s.groups=next;s.peak=Math.max(s.peak,capacity);s.capacitySum+=capacity;s.frames++}
 });return {hz,rows:states.map(({groups,...s})=>({...s,meanCapacity:s.capacitySum/s.frames,rawPeakBytes:s.peak*48}))};
}

// Run: node data/art-manifest/horse-swing-recovery-audit.mjs
import {readFileSync} from 'node:fs';
import {createIntegrated} from './horse-integrated-pose.mjs';
import {createHoofContactReference} from './horse-stance-contact.mjs';
import {createHorseTrunkSolver} from './horse-trunk-contact.mjs';
import {createSwingRecovery} from './horse-swing-recovery.mjs';
function integratedAudit(make,makeContact,makeTrunk,docs){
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
 const G={Walk:{offset:[.25,.75,0,.5],duty:.65},Trot:{offset:[0,.5,.5,0],duty:.48},Canter:{offset:[.52,.72,.15,0],duty:.43},Gallop:{offset:[.64,.83,.16,0],duty:.34}},R=docs.map(reader),S=R.map(r=>make(makeContact(),makeTrunk(r.legs),r.legs)),stats={frames:0,exact:0,partial:0,rejected:0,lockedIntervals:0,lockedIntervalsWithFallback:0,baselineSlipM:0,outputSlipM:0,maxTargetErrorM:0,maxLODDifferenceM:0,maxCommonTimeDifferenceM:0,maxRootStepM:0,invalidRejected:0,swingRecovered:0,maxSwingShiftM:0,minRetainedClearanceM:null,maxLockedTargetChangeM:0,byGait:{}};
 for(const [name,g] of Object.entries(G)){const clip=R[0].clips[name],duration=clip.duration,row=stats.byGait[name]={frames:0,exact:0,partial:0,rejected:0};
  for(const factor of [.9,1,1.1])for(const slope of [0,.12,-.12]){
   const speed=clip.speed*factor,normal=unit([-slope,1,0]),epoch=7,results={};
   function input(reader,t){const sample=reader.sample(name,t),root=[speed*t,slope*speed*t,0],feet={};
    function rawAt(time,k){const p=reader.sample(name,time).points[k],x=p[0]+speed*time;return {center:[x,slope*x+Math.max(0,p[1]),p[2]],normal};}
    for(let k=0;k<4;k++){const cycle=Math.floor(t/duration-g.offset[k]+1e-9),touchdown=(cycle+g.offset[k])*duration,liftoff=touchdown+g.duty*duration,p=rawAt(touchdown,k).center;feet[ids[k]]={raw:rawAt(t,k),ground:[rawAt(t,k).center[0],slope*rawAt(t,k).center[0],rawAt(t,k).center[2]],event:{id:ids[k]+':'+cycle,epoch,touchdown,liftoff,center:[p[0],slope*p[0],p[2]],normal}};}
    return {time:t,epoch,root,yaw:0,feet,preferredY:sample.rootY};
   }
   for(const hz of [30,60,120]){const frames=[];let prev=null;
    for(let i=0;i<=hz;i++){const t=i/hz,f=input(R[0],t),a=S[0].solve(f),b=S[1].solve(input(R[1],t));stats.frames++;row.frames++;
     assert(a.ok===b.ok,'LOD feasibility mismatch');const quality=a.ok?a.quality==='exact'?'exact':'partial':'rejected';stats[quality]++;row[quality]++;
     const targets=makeContact().frame(f),world={};
     if(a.ok&&a.quality==='swing-adjusted'){stats.swingRecovered++;stats.maxSwingShiftM=Math.max(stats.maxSwingShiftM,a.maxShift);for(const x of Object.values(a.adjustments)){assert(x.clearanceAfter>=Math.min(x.clearanceBefore,.025)-1e-8,'clearance lost');stats.minRetainedClearanceM=stats.minRetainedClearanceM===null?x.clearanceAfter:Math.min(stats.minRetainedClearanceM,x.clearanceAfter);}for(const id of ids)if(targets.contacts[id].weight===1){const d=dist(a.targets[id].center,targets.targets[id].center);stats.maxLockedTargetChangeM=Math.max(stats.maxLockedTargetChangeM,d);assert(d<1e-8,'locked target changed');}}
     for(const id of ids){world[id]=a.ok?add(f.root,a.pose.contacts[id].center):f.feet[id].raw.center;
      if(a.ok){stats.maxTargetErrorM=Math.max(stats.maxTargetErrorM,dist(a.pose.contacts[id].center,a.targets[id].center));stats.maxLODDifferenceM=Math.max(stats.maxLODDifferenceM,dist(a.pose.contacts[id].center,b.pose.contacts[id].center));assert(a.pose.jointAngles[id].every((x,j)=>x<=[72,115,100][j]+1e-7),'joint limit');}
      const c=targets.ok?targets.contacts[id]:null,d=prev?.targets.ok?prev.targets.contacts[id]:null;
      if(c?.stage==='locked'&&d?.stage==='locked'&&c.contactId===d.contactId){stats.lockedIntervals++;if(!a.ok||!prev.a.ok)stats.lockedIntervalsWithFallback++;stats.baselineSlipM+=dist(f.feet[id].raw.center,prev.f.feet[id].raw.center);stats.outputSlipM+=dist(world[id],prev.world[id]);}
     }
     if(a.ok&&prev?.a.ok)stats.maxRootStepM=Math.max(stats.maxRootStepM,dist(a.pose.rootTranslation,prev.a.pose.rootTranslation));
     frames.push({a,world});prev={a,world,f,targets};
    }results[hz]=frames;
   }
   for(let i=0;i<=30;i++)for(const id of ids){const a=results[30][i],b=results[60][2*i],c=results[120][4*i];assert(a.a.ok===b.a.ok&&a.a.ok===c.a.ok,'clock-dependent feasibility');stats.maxCommonTimeDifferenceM=Math.max(stats.maxCommonTimeDifferenceM,dist(a.world[id],b.world[id]),dist(a.world[id],c.world[id]));}
  }
 }
 const bad={time:0,epoch:1,root:[0,0,0],yaw:0,preferredY:0,feet:{}};assert(!S[0].solve(bad).ok,'missing accepted');stats.invalidRejected++;assert(!S[0].solve({...bad,time:NaN}).ok,'NaN accepted');stats.invalidRejected++;
 assert(stats.frames===36*(31+61+121)&&stats.exact+stats.partial+stats.rejected===stats.frames,'lost frames');assert(stats.maxTargetErrorM<1e-8&&stats.maxLODDifferenceM<1e-8&&stats.maxCommonTimeDifferenceM<1e-8,'precision regression');return stats;
}

const docs=['near','mid'].map(s=>JSON.parse(readFileSync(new URL('./horse-portable-'+s+'.gltf',import.meta.url),'utf8')));
const before=integratedAudit(createIntegrated,createHoofContactReference,createHorseTrunkSolver,docs),after=integratedAudit((c,t,l)=>createSwingRecovery(createIntegrated,c,t,l),createHoofContactReference,createHorseTrunkSolver,docs);
if(after.rejected!==0||after.lockedIntervalsWithFallback!==0||after.outputSlipM>1e-8||after.outputSlipM>=before.outputSlipM||after.maxLockedTargetChangeM>1e-8||after.maxSwingShiftM>.200000001)throw Error('recovery regression');
console.log(JSON.stringify({before,after},null,2));

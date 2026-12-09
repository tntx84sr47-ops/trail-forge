// Run node data/art-manifest/horse-mandatory-recovery-audit.mjs
import {readFileSync} from 'node:fs';
import {createHoofContactReference} from './horse-stance-contact.mjs';
import {createHorseTrunkSolver} from './horse-trunk-contact.mjs';
import {createIntegrated} from './horse-integrated-pose.mjs';
import {createSwingRecovery} from './horse-swing-recovery.mjs';
import {createHeightMemoHorseTrunkSolver} from './horse-height-memo-trunk.mjs';
import {createCausalCadence} from './horse-causal-cadence.mjs';
import {createOptimizedMandatoryHorseRecovery} from './horse-mandatory-recovery.mjs';
import {createExactIKCache} from './horse-exact-ik-cache.mjs';
import {createPreparedSwingRecovery} from './horse-prepared-swing-recovery.mjs';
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




function auditRecovery(docs,slopes,reader,makeContact,makeTrunk,makeMemo,makeBase,makeSwing,makePrepared,createClock){
 const ids=['FL','FR','HL','HR'],assert=(v,m)=>{if(!v)throw Error(m);},rows=[];
 const schedules=[[[0,.85],[.23,1.15],[.51,.92],[.78,1.12],[1.04,.85],[1.41,1.15]],[[0,1.15],[.13,.85],[.39,1.15],[.63,.85],[.91,1.15],[1.27,.85]],[[0,1],[.17,1.14],[.38,.86],[.57,1.08],[.88,.89],[1.13,1.13],[1.66,.94]],[[0,.93],[.09,1.15],[.33,.85],[.47,1.11],[.82,.87],[1.08,1.15],[1.58,.85]]];
 for(let si=0;si<schedules.length;si++)for(const slope of slopes[si<2?0:1])for(let di=0;di<docs.length;di++){
 const schedule=schedules[si],rig=reader(docs[di]),clip=rig.clips.Gallop,normal=[-slope,1,0].map(x=>x/Math.hypot(slope,1));let refCalls=0,refTransforms=0,newTransforms=0,peakRefCalls=0,peakNewCalls=0,frames=0,accepted=0,rejected=0,swing=0,maxLocked=0;
 const rc=makeContact(),pc=makeContact(),baseTrunk=makeTrunk(rig.legs),memo=makeMemo(rig.legs),cache=createExactIKCache(memo);
 const refContact={...rc,toLocal(...x){refTransforms++;return rc.toLocal(...x);}},refTrunk={solve(...x){refCalls++;return baseTrunk.solve(...x);}};
 const preparedContact={...pc,toLocal(...x){newTransforms++;return pc.toLocal(...x);}};
 const ref=makeSwing(makeBase,refContact,refTrunk,rig.legs),prepared=createOptimizedMandatoryHorseRecovery(rig.legs);
 const raw=(id,p,d)=>{const q=rig.sample('Gallop',p).points[ids.indexOf(id)],x=q[0]+clip.speed*d;return {center:[x,slope*x+Math.max(0,q[1]),q[2]],normal};};
 const anchor=(id,p,d)=>{const q=raw(id,p,d).center;return {center:[q[0],slope*q[0],q[2]],normal};};
 const clock=createClock({duration:clip.duration,initial:schedule[0][1],gain:2/3,anchor});let time=0,idx=0;
 const ticks=Array.from({length:241},(_,i)=>i/120).flatMap((v,i)=>i===0?[v]:[(i-1)/120+(v-(i-1)/120)*(.21+.13*(i%5)),v]);
 for(const goal of ticks){while(time<goal-1e-12){while(idx+1<schedule.length&&schedule[idx+1][0]<=time+1e-12)idx++;const end=Math.min(goal,schedule[idx+1]?.[0]??Infinity);clock.advance(end-time,schedule[idx][1]);time=end;}
 const s=clock.snapshot(),x=clip.speed*s.distance,feet={};for(const id of ids){const q=raw(id,s.phase,s.distance);feet[id]={raw:q,ground:[q.center[0],slope*q.center[0],q.center[2]],event:s.events[id]};}const f={time:s.phase,epoch:s.epoch,root:[x,slope*x,0],yaw:0,feet,preferredY:rig.sample('Gallop',s.phase).rootY};
 const start=refCalls,startNew=prepared.stats().memo.calls;const b=ref.solve(f),p=prepared.solve(f);assert(JSON.stringify(b)===JSON.stringify(p),'raw recovery mismatch '+JSON.stringify({si,slope,di,goal,b,p}));peakRefCalls=Math.max(peakRefCalls,refCalls-start);peakNewCalls=Math.max(peakNewCalls,prepared.stats().memo.calls-startNew);frames++;if(p.ok){accepted++;if(p.quality==='swing-adjusted')swing++;for(const id of ids)if(p.contacts[id].weight===1)maxLocked=Math.max(maxLocked,Math.hypot(...p.pose.contacts[id].center.map((v,k)=>v-p.targets[id].center[k])));}else rejected++;
 }assert(maxLocked<1e-8,'locked drift');rows.push({si,slope,di,frames,accepted,rejected,swing,refCalls,refTransforms,peakRefCalls,peakNewCalls,maxLocked,prepared:prepared.stats(),memo:prepared.stats().memo,cache:prepared.stats().cache});
 }return rows;
}
const docs=['near','mid'].map(s=>JSON.parse(readFileSync(new URL('./horse-portable-'+s+'.gltf',import.meta.url),'utf8')));
console.log(JSON.stringify(auditRecovery(docs,[[-.18,-.06,.06,.18],[-.12,-.03,.09,.15]],makeReader,createHoofContactReference,createHorseTrunkSolver,createHeightMemoHorseTrunkSolver,createIntegrated,createSwingRecovery,createPreparedSwingRecovery,createCausalCadence),null,2));

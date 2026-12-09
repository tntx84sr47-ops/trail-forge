// Isolated known-profile combined variable cadence and adaptive root planning replay; not runtime.
// Run: node data/art-manifest/horse-variable-cadence-combined.mjs
import {readFileSync} from 'node:fs';
import {createIntegrated} from './horse-integrated-pose.mjs';
import {createHoofContactReference} from './horse-stance-contact.mjs';
import {createHorseTrunkSolver} from './horse-trunk-contact.mjs';
import {createSwingRecovery} from './horse-swing-recovery.mjs';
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

function createProfile(from,to,duration,gain){
 if(![from,to,duration,gain].every(Number.isFinite)||from<=0||to<=0||duration<=0||gain<0||gain>1)throw Error('profile');
 const integral=t=>{const u=Math.max(0,Math.min(1,t/duration));return duration*(u**6-3*u**5+2.5*u**4)+Math.max(0,t-duration);};
 const factor=t=>{const u=Math.max(0,Math.min(1,t/duration));return from+(to-from)*u**3*(10-15*u+6*u*u);};
 const distanceFactor=t=>from*t+(to-from)*integral(t);
 const phase=t=>t+gain*(distanceFactor(t)-t);
 const cadence=t=>1+gain*(factor(t)-1);
 function inverse(p){if(!Number.isFinite(p))throw Error('phase');const min=Math.min(1+gain*(from-1),1+gain*(to-1));let lo=-Math.abs(p)/min-1,hi=Math.abs(p)/min+1;for(let i=0;i<60;i++){const m=(lo+hi)/2;if(phase(m)<p)lo=m;else hi=m;}return (lo+hi)/2;}
 return {factor,distanceFactor,phase,cadence,inverse};
}

import {planRootSequence} from './horse-root-sequence.mjs';
function planExperimental(frames,solver,report,contact,window=9,velocityWeight=8){
 const ids=['FL','FR','HL','HR'], dist2=(a,b)=>a.reduce((s,x,i)=>s+(x-b[i])**2,0),clamp=(v,l,h)=>Math.max(l,Math.min(h,v)); 
 if(!frames.length||frames.some(f=>!f.result.ok))throw Error('unsupported sequence');
 const refs=frames.map(f=>contact.frame(f));
 const triggers=frames.map((f,i)=>i>0&&(f.result.quality!==frames[i-1].result.quality||dist2(f.result.pose.rootTranslation,frames[i-1].result.pose.rootTranslation)>.025**2));
 const active=frames.map((f,i)=>triggers.slice(Math.max(0,i-window),i+window+1).some(Boolean));
 const layers=frames.map((f,i)=>{
  const orig=f.result, base=orig.pose, seen=new Set(),out=[];
  function add(p,targets){if(!p.ok)return;const key=p.rootTranslation.map(x=>x.toFixed(7)).join(',')+'|'+ids.map(id=>targets[id].center.map(x=>x.toFixed(6)).join(',')).join('|');if(seen.has(key))return;seen.add(key);let cost=dist2(p.rootTranslation,base.rootTranslation)+.02*((p.tiltDeg-base.tiltDeg)*Math.PI/180)**2;for(const id of ids)cost+=.35*dist2(targets[id].center,orig.targets[id].center);out.push({p,targets,cost});}
  add(base,orig.targets);for(const bias of [-.24,-.18,-.12,-.06,0,.06])for(const tilt of [20,Math.max(0,base.tiltDeg*.5),0])add(solver.solve(orig.targets,f.preferredY,{maxCorrection:.28,maxTiltDeg:tilt,rootPreferenceY:f.preferredY+bias}),orig.targets);
  for(const radius of [2,4,6])for(const strength of [.5,1]){
   const targets={};let safe=true,changed=false;
   for(const id of ids){
    const t=orig.targets[id],w=orig.contacts[id].weight;let center=t.center;
    if(w<1){
     let avg=[0,0,0],sum=0;for(let j=Math.max(0,i-radius);j<=Math.min(frames.length-1,i+radius);j++){const k=radius+1-Math.abs(j-i),x=frames[j].result.targets[id].center;avg=avg.map((v,l)=>v+k*x[l]);sum+=k;}avg=avg.map(v=>v/sum);
     center=t.center.map((v,l)=>v+(avg[l]-v)*strength*(1-w));
     const nominal=refs[i].targets[id].center,n=t.normal,ground=contact.toLocal(f.feet[id].ground,f.feet[id].raw.normal,f.root,f.yaw).center;
     const clear=x=>x.reduce((s,v,k)=>s+(v-ground[k])*n[k],0);
     if(dist2(center,nominal)>.2**2+1e-9||clear(center)<Math.min(clear(t.center),.025)-1e-9){safe=false;break;}
     changed ||= dist2(center,t.center)>1e-12;
    }
    targets[id]={...t,center};
   }
   if(!safe||!changed)continue;
   for(const bias of [-.18,-.06,.06])for(const tilt of [20,0])add(solver.solve(targets,f.preferredY,{maxCorrection:.28,maxTiltDeg:tilt,rootPreferenceY:f.preferredY+bias}),targets);
  }

  // Transfer correction vectors, not absolute positions, between adjacent phases.
  if(active[i]){
   for(const j of [i-6,i-3,i-1,i+1,i+3,i+6].filter(j=>j>=0&&j<frames.length))for(const alpha of [.5,1])for(const group of [['FL','FR','HL','HR'],['FL','FR'],['HL','HR']]){
    const targets={};let safe=true,changed=false;
    for(const id of ids){
     const t=orig.targets[id],w=orig.contacts[id].weight,nominal=refs[i].targets[id].center,n=t.normal;let center=t.center;
     if(w<1&&group.includes(id)){
      const other=frames[j].result.targets[id].center,nomOther=refs[j].targets[id].center,otherFree=1-frames[j].result.contacts[id].weight;
      const transfer=other.map((v,k)=>(v-nomOther[k])*(1-w)/Math.max(.25,otherFree));
      center=t.center.map((v,k)=>v+(nominal[k]+transfer[k]-v)*alpha);
      const ground=contact.toLocal(f.feet[id].ground,f.feet[id].raw.normal,f.root,f.yaw).center;
      const clear=x=>x.reduce((s,v,k)=>s+(v-ground[k])*n[k],0);
      if(dist2(center,nominal)>.2**2+1e-9||clear(center)<Math.min(clear(t.center),.025)-1e-9){safe=false;break;}
      changed ||= dist2(center,t.center)>1e-12;
     }
     targets[id]={...t,center};
    }
    if(!safe||!changed)continue;
    for(const bias of [-.24,-.12,0,.06])for(const tilt of [20,0])add(solver.solve(targets,f.preferredY,{maxCorrection:.28,maxTiltDeg:tilt,rootPreferenceY:f.preferredY+bias}),targets);
   }
  }
  return out;
 });
 let peaks=layers[0].map(()=>0);
 for(let i=1;i<layers.length;i++)peaks=layers[i].map(p=>Math.min(...layers[i-1].map((q,j)=>Math.max(peaks[j],dist2(p.p.rootTranslation,q.p.rootTranslation)))));
 const min=Math.min(...peaks), cap=min+1e-14;
 const back=[],costs=[];for(let i=0;i<layers.length;i++){let cost=[],links=[];for(const p of layers[i]){let best=i?Infinity:0,idx=-1;if(i)for(let j=0;j<layers[i-1].length;j++){const q=layers[i-1][j],d=dist2(p.p.rootTranslation,q.p.rootTranslation);if(d>cap)continue;const v=costs[i-1][j]+velocityWeight*d;if(v<best){best=v;idx=j;}}cost.push(best+p.cost);links.push(idx);}costs.push(cost);back.push(links);}
 let index=costs.at(-1).indexOf(Math.min(...costs.at(-1))),out=[],changed=0,maxChange=0;
 for(let i=layers.length-1;i>=0;i--){const x=layers[i][index];out[i]=x.p;for(const id of ids){const d=dist2(x.targets[id].center,frames[i].result.targets[id].center);if(d>1e-12)changed++;maxChange=Math.max(maxChange,Math.sqrt(d));}frames[i].result={...frames[i].result,targets:x.targets};index=back[i][index];}
 report({minimumPeakSpeedMps:120*Math.sqrt(min),changed,maxChange,activeFrames:active.filter(Boolean).length});return out;
}

function auditCombined(docs,make,makeContact,makeTrunk,reader,profileFactory,baselinePlan,adaptivePlan){
 const ids=['FL','FR','HL','HR'],offset=[.64,.83,.16,0],duty=.34,check=(v,m)=>{if(!v)throw Error(m);},dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),rows=[];
 function metrics(poses){let peaks={},energy=0,accel=0;for(const hz of [30,60,120]){const stride=120/hz;let peak=0;for(let i=stride;i<poses.length;i++){const d=dist(poses[i].rootTranslation,poses[i-stride].rootTranslation);peak=Math.max(peak,d);if(hz===120)energy+=d*d;}peaks[hz]=peak;}for(let i=2;i<poses.length;i++)accel=Math.max(accel,120**2*Math.hypot(...poses[i].rootTranslation.map((x,j)=>x-2*poses[i-1].rootTranslation[j]+poses[i-2].rootTranslation[j])));return {peaks,energy,accel};}
 for(const [from,to] of [[.85,1.15],[1.15,.85]]){
  const slope=.18,p=profileFactory(from,to,1,2/3),results=[];
  for(const doc of docs){
   const rig=reader(doc),clip=rig.clips.Gallop,D=clip.duration,normal=[-slope,1,0].map(x=>x/Math.hypot(slope,1)),contact=makeContact(),trunk=makeTrunk(rig.legs),solver=make(contact,trunk,rig.legs),eventCache=new Map();
   const rawAt=(t,k)=>{const q=rig.sample('Gallop',p.phase(t)).points[k],x=q[0]+clip.speed*p.distanceFactor(t);return {center:[x,slope*x+Math.max(0,q[1]),q[2]],normal};};
   const frames=[];for(let i=0;i<=240;i++){const t=i/120,x=clip.speed*p.distanceFactor(t),feet={};for(let k=0;k<4;k++){const cycle=Math.floor(p.phase(t)/D-offset[k]+1e-9),id=ids[k]+':'+cycle;if(!eventCache.has(id)){const touchdown=p.inverse((cycle+offset[k])*D),liftoff=p.inverse((cycle+offset[k]+duty)*D),q=rawAt(touchdown,k).center;eventCache.set(id,{id,epoch:7,touchdown,liftoff,center:[q[0],slope*q[0],q[2]],normal});}const raw=rawAt(t,k);feet[ids[k]]={raw,ground:[raw.center[0],slope*raw.center[0],raw.center[2]],event:eventCache.get(id)};}const f={time:t,epoch:7,root:[x,slope*x,0],yaw:0,feet,preferredY:rig.sample('Gallop',p.phase(t)).rootY};frames.push({...f,result:solver.solve(f)});}
   check(frames.every(f=>f.result.ok),'raw coverage');const raw=metrics(frames.map(f=>f.result.pose)),base=baselinePlan(frames,trunk,{peakFirst:true}),baseline=metrics(base),candidates=[];
   const gate=m=>[30,60,120].every(hz=>m.peaks[hz]<=baseline.peaks[hz]+1e-8)&&m.energy<=baseline.energy+1e-8&&m.accel<=baseline.accel+1e-7;
   for(const weight of [8,20,80]){const trial=frames.map(f=>({...f,result:{...f.result}}));let diagnostics;const poses=adaptivePlan(trial,trunk,d=>{diagnostics=d;},contact,9,weight),m=metrics(poses);let locked=0;for(let i=0;i<poses.length;i++){const pose=poses[i],f=frames[i];check(Math.abs(pose.rootY-f.preferredY)<=.28+1e-8&&pose.tiltDeg<=20+1e-8,'root bounds');for(const id of ids){check(pose.jointAngles[id].every((v,j)=>v<=[72,115,100][j]+1e-7),'joint limits');if(f.result.contacts[id].weight===1)locked=Math.max(locked,dist(pose.contacts[id].center,contact.toLocal(f.feet[id].event.center,normal,f.root,0).center));}}check(locked<1e-8,'lock residual');candidates.push({weight,m,poses,locked,pass:gate(m),diagnostics});if(weight===8&&gate(m))break;}
   const selected=candidates.filter(c=>c.pass).sort((a,b)=>a.m.peaks[120]-b.m.peaks[120]||a.m.energy-b.m.energy)[0];results.push({raw,baseline,selected:selected?.m||baseline,weight:selected?.weight??null,poses:selected?.poses||base,locked:selected?.locked??null,attempts:candidates.map(({poses,...rest})=>rest)});
  }
  const lod=Math.max(...results[0].poses.map((p,i)=>dist(p.rootTranslation,results[1].poses[i].rootTranslation)));check(lod<1e-8,'LOD delta');const {poses,...summary}=results[0];rows.push({from,to,slope,frames:241,LODDelta:lod,...summary});
 }
 return rows;
}
const docs=['near','mid'].map(s=>JSON.parse(readFileSync(new URL('./horse-portable-'+s+'.gltf',import.meta.url),'utf8')));
const make=(c,t,l)=>createSwingRecovery(createIntegrated,c,t,l);
console.log(JSON.stringify(auditCombined(docs,make,createHoofContactReference,createHorseTrunkSolver,makeReader,createProfile,planRootSequence,planExperimental),null,2));

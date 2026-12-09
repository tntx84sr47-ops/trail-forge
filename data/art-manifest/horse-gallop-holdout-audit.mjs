// Isolated P0 held-out gallop audit; NOT production. Derived replay from horse-root-peak-audit.mjs.
// Every phase offset at 30/60Hz is measured on the 120Hz path; no independent low-rate solver.
// Experimental planner mutates replay frames only; never call on game state. Do not promote.
// Run: node data/art-manifest/horse-gallop-holdout-audit.mjs
import {readFileSync} from 'node:fs';
import {createIntegrated} from './horse-integrated-pose.mjs';
import {createHoofContactReference} from './horse-stance-contact.mjs';
import {createHorseTrunkSolver} from './horse-trunk-contact.mjs';
import {createSwingRecovery} from './horse-swing-recovery.mjs';
import {planRootSequence} from './horse-root-sequence.mjs';
function sequenceAudit(make,makeContact,makeTrunk,docs,plan,factorFixture=1.1,slopeFixture=.12,gaitFixture='Gallop'){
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

 const G={Walk:{offset:[.25,.75,0,.5],duty:.65},Trot:{offset:[0,.5,.5,0],duty:.48},Canter:{offset:[.52,.72,.15,0],duty:.43},Gallop:{offset:[.64,.83,.16,0],duty:.34}},R=docs.map(reader),stats={sequences:0,frames:0,accepted:0,rejected:0,changed:0,maxTargetErrorM:0,maxLockedChangeM:0,maxLODDeltaM:0,before:{},after:{},worstRootSpeedBefore:0,worstRootSpeedAfter:0,sumSquaredStepBefore:0,sumSquaredStepAfter:0,invalidRejected:0,scenarioBottlenecks:[],maxRootAccelMps2:0,maxPivotStepM:0,scenariosAbove3Mps:0,byGait:{},finiteGraphMinimumMaxMps:0};
 for(const [name,g] of Object.entries(G).filter(([n])=>n===gaitFixture))for(const factor of [factorFixture])for(const slope of [slopeFixture]){
  const seqs=R.map(reader=>{
   const clip=reader.clips[name],duration=clip.duration,speed=clip.speed*factor,normal=unit([-slope,1,0]),epoch=7,solver=makeTrunk(reader.legs),S=make(makeContact(),solver,reader.legs),frames=[];
   for(let i=0;i<=120;i++){const t=i/120,sample=reader.sample(name,t),root=[speed*t,slope*speed*t,0],feet={};
    function rawAt(time,k){const p=reader.sample(name,time).points[k],x=p[0]+speed*time;return {center:[x,slope*x+Math.max(0,p[1]),p[2]],normal};}
    for(let k=0;k<4;k++){const cycle=Math.floor(t/duration-g.offset[k]+1e-9),touchdown=(cycle+g.offset[k])*duration,liftoff=touchdown+g.duty*duration,p=rawAt(touchdown,k).center,raw=rawAt(t,k);feet[ids[k]]={raw,ground:[raw.center[0],slope*raw.center[0],raw.center[2]],event:{id:ids[k]+':'+cycle,epoch,touchdown,liftoff,center:[p[0],slope*p[0],p[2]],normal}};}
    const f={time:t,epoch,root,yaw:0,feet,preferredY:sample.rootY};frames.push({...f,result:S.solve(f)});
   }let diagnostics;const poses=plan(frames,solver,d=>{diagnostics=d;});return {frames,poses,diagnostics};
  });
  const {frames,poses,diagnostics}=seqs[0];stats.sequences++;const trace={name,factor,slope,minimumPeakSpeedMps:diagnostics.minimumPeakSpeedMps,worst:null};stats.scenarioBottlenecks.push(trace);const gait=stats.byGait[name]||=( {scenarios:0,above3Mps:0,maxGraphMinimumMps:0});gait.scenarios++;if(diagnostics.minimumPeakSpeedMps>3){stats.scenariosAbove3Mps++;gait.above3Mps++;}gait.maxGraphMinimumMps=Math.max(gait.maxGraphMinimumMps,diagnostics.minimumPeakSpeedMps);stats.finiteGraphMinimumMaxMps=Math.max(stats.finiteGraphMinimumMaxMps,diagnostics.minimumPeakSpeedMps);
  for(let i=0;i<frames.length;i++){const f=frames[i],a=f.result,p=poses[i],other=seqs[1].poses[i];stats.frames++;assert(!!p===a.ok&&!!p===!!other,'coverage mismatch');
   if(!p){stats.rejected++;continue;}stats.accepted++;if(dist(p.rootTranslation,a.pose.rootTranslation)>1e-7)stats.changed++;stats.maxLODDeltaM=Math.max(stats.maxLODDeltaM,dist(p.rootTranslation,other.rootTranslation));
   assert(Math.abs(p.rootY-f.preferredY)<=.28+1e-8&&p.tiltDeg<=20+1e-8,'root envelope');
   for(const id of ids){const d=dist(p.contacts[id].center,a.targets[id].center);stats.maxTargetErrorM=Math.max(stats.maxTargetErrorM,d);if(a.contacts[id].weight===1)stats.maxLockedChangeM=Math.max(stats.maxLockedChangeM,d);assert(p.jointAngles[id].every((x,j)=>x<=[72,115,100][j]+1e-7),'joint limit');}
  }
  for(let i=1;i<poses.length;i++){const a=poses[i],b=poses[i-1];if(a&&b){const step=dist(a.rootTranslation,b.rootTranslation);if(!trace.worst||step>trace.worst.stepM){const f=frames[i],g=frames[i-1];trace.worst={time:f.time,stepM:step,rootBefore:b.rootTranslation,rootAfter:a.rootTranslation,qualityBefore:g.result.quality,qualityAfter:f.result.quality,feet:ids.map(id=>({id,weightBefore:g.result.contacts[id].weight,weightAfter:f.result.contacts[id].weight,stageBefore:g.result.contacts[id].stage,stageAfter:f.result.contacts[id].stage,targetStepM:dist(f.result.targets[id].center,g.result.targets[id].center),jointBefore:b.jointAngles[id],jointAfter:a.jointAngles[id]}))};}const pivot=[0,1.25,0],pa=add(a.rootTranslation,rot(a.rootRotation,pivot)),pb=add(b.rootTranslation,rot(b.rootRotation,pivot));stats.maxPivotStepM=Math.max(stats.maxPivotStepM,dist(pa,pb));if(i>1&&poses[i-2]){const c=poses[i-2];stats.maxRootAccelMps2=Math.max(stats.maxRootAccelMps2,120**2*Math.hypot(...a.rootTranslation.map((x,j)=>x-2*b.rootTranslation[j]+c.rootTranslation[j])));}}}
  for(const hz of [30,60,120]){const stride=120/hz;for(let i=stride;i<frames.length;i++){const j=i-stride,a=frames[i],b=frames[j],rawA=a.result.ok?a.result.pose.rootTranslation:[0,a.preferredY,0],rawB=b.result.ok?b.result.pose.rootTranslation:[0,b.preferredY,0],newA=poses[i]?.rootTranslation||[0,a.preferredY,0],newB=poses[j]?.rootTranslation||[0,b.preferredY,0],d1=dist(rawA,rawB),d2=dist(newA,newB);stats.before[hz]=Math.max(stats.before[hz]||0,d1);stats.after[hz]=Math.max(stats.after[hz]||0,d2);if(hz===120){stats.sumSquaredStepBefore+=d1*d1;stats.sumSquaredStepAfter+=d2*d2;stats.worstRootSpeedBefore=Math.max(stats.worstRootSpeedBefore,d1*hz);stats.worstRootSpeedAfter=Math.max(stats.worstRootSpeedAfter,d2*hz);}}}
 }
 for(const frames of [[],[{time:NaN,preferredY:0,result:{ok:false}}],[{time:0,preferredY:0,result:{ok:false}},{time:1/60,preferredY:0,result:{ok:false}}]]){let failed=false;try{plan(frames,null);}catch{failed=true;}assert(failed,'invalid sequence accepted');stats.invalidRejected++;}
 assert(stats.frames===121&&stats.rejected===0&&stats.maxTargetErrorM<1e-8&&stats.maxLockedChangeM<1e-8&&stats.maxLODDeltaM<1e-8,'sequence regression');
 
 return stats;
}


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
const docs=['near','mid'].map(s=>JSON.parse(readFileSync(new URL('./horse-portable-'+s+'.gltf',import.meta.url),'utf8')));
const make=(c,t,l)=>createSwingRecovery(createIntegrated,c,t,l);
function runMatrix(docs){
 const results=[];
 for(const gait of ['Gallop'])for(const factor of [.85,.95,1.05,1.15])for(const slope of [-.18,-.06,.06,.18]){
  try{
  const baseline=sequenceAudit(make,createHoofContactReference,createHorseTrunkSolver,docs,(f,t,report)=>planRootSequence(f,t,{report,peakFirst:true}),factor,slope,gait);
  const candidates=[];
  const gate=c=>[30,60,120].every(hz=>c.after[hz]<=baseline.after[hz]+1e-8)&&c.maxRootAccelMps2<=baseline.maxRootAccelMps2+1e-7&&c.sumSquaredStepAfter<=baseline.sumSquaredStepAfter+1e-8;
  for(const velocityWeight of [8,20,40,80]){
   const window=9;
   const diag=[];
   const candidate=sequenceAudit(make,createHoofContactReference,createHorseTrunkSolver,docs,(f,t,report)=>planExperimental(f,t,d=>{diag.push(d);report(d);},createHoofContactReference(),window,velocityWeight),factor,slope,gait);
   candidates.push({window,velocityWeight,candidate,diag,pass:gate(candidate)});
   if(velocityWeight===8&&candidates.at(-1).pass)break;
  }
  const selected=candidates.filter(x=>x.pass).sort((a,b)=>a.candidate.after[120]-b.candidate.after[120]||a.candidate.sumSquaredStepAfter-b.candidate.sumSquaredStepAfter)[0];
  const c=selected?.candidate||baseline;
  if(!gate(c))throw Error('selection regression');
  results.push({gait,factor,slope,baseline:baseline.after,candidate:c.after,accepted:c.accepted,maxLockedChangeM:c.maxLockedChangeM,maxLODDeltaM:c.maxLODDeltaM,energyBefore:baseline.sumSquaredStepAfter,energyAfter:c.sumSquaredStepAfter,peakAccel:c.maxRootAccelMps2,baselineAccel:baseline.maxRootAccelMps2,above3Mps:c.worstRootSpeedAfter>3,selectedWindow:selected?.window??null,selectedWeight:selected?.velocityWeight??null,attempts:candidates.map(x=>({window:x.window,velocityWeight:x.velocityWeight,pass:x.pass,peak:x.candidate.after,accel:x.candidate.maxRootAccelMps2,diag:x.diag}))});
  }catch(e){results.push({gait,factor,slope,error:String(e.message)});}
 }
 return results;
}
console.log(JSON.stringify(runMatrix(docs),null,2));

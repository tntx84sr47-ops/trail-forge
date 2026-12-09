// M3.3 offline known-profile variable-cadence replay; not a causal runtime scheduler.
// Run: node data/art-manifest/horse-variable-cadence-audit.mjs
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
function auditMotion(docs,make,makeContact,makeTrunk,reader,profileFactory){
 const ids=['FL','FR','HL','HR'],offset=[.64,.83,.16,0],duty=.34,check=(v,m)=>{if(!v)throw Error(m);},dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),rows=[];
 const rigs=docs.map(reader);
 for(const [from,to] of [[.85,1.15],[1.15,.85]])for(const slope of [-.18,-.06,.06,.18])for(const gain of [0,2/3,1]){
  const p=profileFactory(from,to,1,gain),results=[];
  for(const rig of rigs){
   const clip=rig.clips.Gallop,D=clip.duration,normal=[-slope,1,0].map(x=>x/Math.hypot(slope,1)),contact=makeContact(),solver=make(contact,makeTrunk(rig.legs),rig.legs);
   const eventCache=new Map(),rawAt=(t,k)=>{const q=rig.sample('Gallop',p.phase(t)).points[k],x=q[0]+clip.speed*p.distanceFactor(t);return {center:[x,slope*x+Math.max(0,q[1]),q[2]],normal};};
   function event(k,cycle){const id=ids[k]+':'+cycle;if(!eventCache.has(id)){const touchdown=p.inverse((cycle+offset[k])*D),liftoff=p.inverse((cycle+offset[k]+duty)*D),q=rawAt(touchdown,k).center;eventCache.set(id,{id,epoch:7,touchdown,liftoff,center:[q[0],slope*q[0],q[2]],normal});}return eventCache.get(id);}
   const frame=t=>{const x=clip.speed*p.distanceFactor(t),feet={};for(let k=0;k<4;k++){const cycle=Math.floor(p.phase(t)/D-offset[k]+1e-9),raw=rawAt(t,k);feet[ids[k]]={raw,ground:[raw.center[0],slope*raw.center[0],raw.center[2]],event:event(k,cycle)};}return {time:t,epoch:7,root:[x,slope*x,0],yaw:0,feet,preferredY:rig.sample('Gallop',p.phase(t)).rootY};};
   const rates={};for(const hz of [30,60,120]){let accepted=0,rejected=0,locked=0,maxPeak=0,prior=null,reasons={},timeline=[];for(let i=0;i<=hz*2;i++){const f=frame(i/hz),r=solver.solve(f);timeline.push({t:f.time,ids:ids.map(id=>f.feet[id].event.id),anchors:ids.map(id=>f.feet[id].event.center),pose:r.ok?r.pose.rootTranslation:null});if(!r.ok){rejected++;reasons[r.reason]=(reasons[r.reason]||0)+1;prior=null;continue;}accepted++;for(const id of ids){check(r.pose.jointAngles[id].every((v,j)=>v<=[72,115,100][j]+1e-7),'joint limits');if(r.contacts[id].weight===1)locked=Math.max(locked,dist(r.pose.contacts[id].center,contact.toLocal(f.feet[id].event.center,normal,f.root,0).center));}if(prior)maxPeak=Math.max(maxPeak,dist(prior,r.pose.rootTranslation));prior=r.pose.rootTranslation;}rates[hz]={accepted,rejected,locked,maxPeak,reasons,timeline};}
   let anchorMismatch=0,poseMismatch=0;for(const hz of [30,60])for(let i=0;i<rates[hz].timeline.length;i++){const q=rates[hz].timeline[i],r=rates[120].timeline[i*120/hz];check(JSON.stringify(q.ids)===JSON.stringify(r.ids),'event id mismatch');for(let j=0;j<4;j++)anchorMismatch=Math.max(anchorMismatch,dist(q.anchors[j],r.anchors[j]));check(!!q.pose===!!r.pose,'coverage mismatch');if(q.pose)poseMismatch=Math.max(poseMismatch,dist(q.pose,r.pose));}
   const inverseError=Math.max(...Array.from(eventCache.values()).flatMap(e=>{const [id,c]=e.id.split(':'),k=ids.indexOf(id),cycle=Number(c);return [Math.abs(p.phase(e.touchdown)-(cycle+offset[k])*D),Math.abs(p.phase(e.liftoff)-(cycle+offset[k]+duty)*D)];}));
   check(anchorMismatch===0&&poseMismatch===0&&inverseError<1e-12&&Object.values(rates).every(x=>x.locked<1e-8),'contact regression');
   results.push({rates,anchorMismatch,poseMismatch,inverseError,events:eventCache.size});
  }
  let lod=0;for(const hz of [30,60,120])for(let i=0;i<results[0].rates[hz].timeline.length;i++){const q=results[0].rates[hz].timeline[i],r=results[1].rates[hz].timeline[i];check(!!q.pose===!!r.pose,'LOD coverage');if(q.pose)lod=Math.max(lod,dist(q.pose,r.pose));}check(lod<1e-8,'LOD pose');
  rows.push({from,to,slope,gain,rates:Object.fromEntries([30,60,120].map(hz=>{const {timeline,...rest}=results[0].rates[hz];return [hz,rest];})),lod,anchorMismatch:Math.max(...results.map(x=>x.anchorMismatch)),poseMismatch:Math.max(...results.map(x=>x.poseMismatch)),inverseError:Math.max(...results.map(x=>x.inverseError)),events:results[0].events});
 }
 return rows;
}
const docs=['near','mid'].map(s=>JSON.parse(readFileSync(new URL('./horse-portable-'+s+'.gltf',import.meta.url),'utf8')));
const make=(c,t,l)=>createSwingRecovery(createIntegrated,c,t,l);
console.log(JSON.stringify(auditMotion(docs,make,createHoofContactReference,createHorseTrunkSolver,makeReader,createProfile),null,2));

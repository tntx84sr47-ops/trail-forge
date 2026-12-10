import {readFileSync} from 'node:fs';
import {createGaitPresentation} from './horse-gait-presentation.mjs';
import {createReplantGaitContactLifecycle} from './horse-gait-replant-lifecycle.mjs';
import {createHoofContactReference} from './horse-stance-contact.mjs';
import {createHorseTrunkSolver} from './horse-trunk-contact.mjs';
import {createIntegrated} from './horse-integrated-pose.mjs';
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





function auditGaitContacts(docs,reader,makeGait,makeLifecycle,makeContact,makeTrunk,makeBase,makeSwing){
 const ids=['FL','FR','HL','HR'],hz=120,assert=(v,m)=>{if(!v)throw Error(m)},schedules=[[[0,0],[1,.72],[3,2.1],[5,3.3],[7,5.9],[9,3.3],[11,2.1],[13,.72],[15,0],[18,.72],[20,0]],[[0,0],[.5,5.9],[1.2,.72],[1.7,5.9],[3.5,0],[5.5,3.3],[6,0],[8,2.1],[10,0]]],rows=[];
 for(let di=0;di<docs.length;di++){const rig=reader(docs[di]),idle={rootY:0,points:rig.legs.map(l=>[l.hip[0]+l.sole[0],0,l.hip[2]+l.sole[2]])};
 for(let si=0;si<schedules.length;si++){const schedule=schedules[si],g=makeGait({clips:rig.clips,sample:rig.sample,idle,hz}),contact=makeContact(),solver=makeSwing(makeBase,contact,makeTrunk(rig.legs),rig.legs),anchor=(id,input)=>{const p=input.pose.points[ids.indexOf(id)];return {center:[input.x+p[0],0,p[2]],normal:[0,1,0]};},life=makeLifecycle({hz,anchor,initial:{pose:idle,x:0}});let actual=0,x=0,idx=0,prev=life.snapshot(),maxAnchorDrift=0,frames=0,accepted=0,rejected=0,reasons={},locked=0,restFrames=0,restAccepted=0,maxWeightJump=0,weights={},starts=0;
 for(let k=1;k<=(schedule.at(-1)[0]+4)*hz;k++){const t=k/hz;while(idx+1<schedule.length&&schedule[idx+1][0]<=t)idx++;const requested=schedule[idx][1],dv=requested-actual;actual+=Math.sign(dv)*Math.min(Math.abs(dv),3.5/hz);x+=actual/hz;const s=g.step(actual),c=life.step(s,{pose:s.pose,x,speed:actual}),feet={};
 for(let j=0;j<4;j++){const id=ids[j],e=c.events[id],old=prev.events[id],p=s.pose.points[j],raw={center:c.rawOverrides[id]||[x+p[0],Math.max(0,p[1]),p[2]],normal:[0,1,0]};
 if(old&&e&&e.id===old.id){assert(e.touchdown===old.touchdown,'touchdown rewritten');maxAnchorDrift=Math.max(maxAnchorDrift,Math.hypot(...e.center.map((v,i)=>v-old.center[i])));if(e.liftoff!==old.liftoff)assert(t>=e.touchdown+.05&&e.liftoff===t,'premature release');}
 if(old&&(!e||old.id!==e.id))assert(t>=old.liftoff+.075,'forced contact replacement');
 if(c.repair&&actual===0&&s.gait==='Idle'&&!s.transition)assert(ids.filter(i=>i!==c.repair.id&&c.events[i]&&c.events[i].liftoff===Number.MAX_SAFE_INTEGER&&t>=c.events[i].touchdown+.05).length===3,'replant lost support');
 // Unbounded diagnostic weight evaluation isolates event lifecycle from reach failure; real solver below keeps default .24 m limit.
 const w=contact.evaluate({time:t,epoch:c.epoch,raw,event:e},{...life.options,maxCorrection:1e6});assert(w.ok,'invalid contact event');if(weights[id]!==undefined)maxWeightJump=Math.max(maxWeightJump,Math.abs(w.weight-weights[id]));weights[id]=w.weight;
 feet[id]={raw,ground:[raw.center[0],0,raw.center[2]],event:e};
 }
 const f={time:t,epoch:c.epoch,root:[x,0,0],yaw:0,feet,preferredY:s.pose.rootY},r=solver.solve(f,{contact:life.options});frames++;
 if(r.ok){accepted++;for(const id of ids)if(r.contacts[id].weight===1)locked=Math.max(locked,Math.hypot(...r.pose.contacts[id].center.map((v,i)=>v-r.targets[id].center[i])));}else{rejected++;reasons[r.reason]=(reasons[r.reason]||0)+1;}
 if(actual===0&&s.gait==='Idle'&&!s.transition){restFrames++;if(r.ok)restAccepted++;}
 prev=c;
 }
 assert(maxAnchorDrift===0&&locked<1e-8,'anchor drift');
 rows.push({di,si,frames,accepted,rejected,reasons,restFrames,restAccepted,maxAnchorDrift,locked,maxWeightJump,started:prev.started,released:prev.released,replants:prev.replants,finalGait:g.snapshot().gait,finalActive:ids.filter(id=>prev.events[id]&&prev.events[id].liftoff===Number.MAX_SAFE_INTEGER).length});
 }}
 return rows;
}
const docs=['near','mid'].map(s=>JSON.parse(readFileSync(new URL('./horse-portable-'+s+'.gltf',import.meta.url),'utf8')));
console.log(JSON.stringify(auditGaitContacts(docs,makeReader,createGaitPresentation,createReplantGaitContactLifecycle,createHoofContactReference,createHorseTrunkSolver,createIntegrated,createSwingRecovery),null,2));

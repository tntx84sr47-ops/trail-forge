import {readFileSync} from 'node:fs';
import {createGaitPresentation} from './horse-gait-presentation.mjs';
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




function auditGaitPresentation(docs,reader,create){
 const hz=120,assert=(x,m)=>{if(!x)throw Error(m)},dist=(a,b)=>Math.hypot(...a.points.flatMap((v,k)=>v.map((x,j)=>x-b.points[k][j])),a.rootY-b.rootY),schedules=[
 [[0,0],[1,.72],[3,2.1],[5,3.3],[7,5.9],[9,3.3],[11,2.1],[13,.72],[15,0],[18,.72],[20,0]],
 [[0,0],[.5,5.9],[1.2,.72],[1.7,5.9],[3.5,0],[5.5,3.3],[6,0],[8,2.1],[10,0]],
 [[0,0],[.5,.72],[2,1.4],[2.2,1.45],[2.4,1.37],[2.6,1.43],[2.8,1.39],[3,2.1],[5,2.66],[5.2,2.74],[5.4,2.6],[5.6,2.7],[6,3.3],[8,4.5],[8.2,4.7],[8.4,4.4],[8.6,4.6],[9,5.9],[11,0]]
 ];
 const rows=[],traces=[];
 for(let di=0;di<docs.length;di++){const rig=reader(docs[di]),idle={rootY:0,points:rig.legs.map(l=>[l.hip[0]+l.sole[0],0,l.hip[2]+l.sole[2]])};
 for(let si=0;si<schedules.length;si++){
 const schedule=schedules[si],g=create({clips:rig.clips,sample:rig.sample,idle,hz}),samples=[g.snapshot()];let index=0,actual=0,lastStart=0,matched=0,zero=0,maxStartStep=0,maxStep=0,edges={},starts=0,atRest=0,restDrift=0;
 // Synthetic smoothed authoritative speed feed, not gameplay motion.
 for(let k=1;k<=(schedule.at(-1)[0]+4)*hz;k++){
 const t=k/hz;while(index+1<schedule.length&&schedule[index+1][0]<=t)index++;
 const requested=schedule[index][1],dv=requested-actual;actual+=Math.sign(dv)*Math.min(Math.abs(dv),3.5/hz);
 const s=g.step(actual),prev=samples.at(-1);assert(s.tick===k&&Number.isFinite(s.phase)&&s.phase>=0&&s.phase<1,'phase');
 const d=dist(s.pose,prev.pose);maxStep=Math.max(maxStep,d);if(s.lastStart&&s.lastStart.tick!==lastStart){lastStart=s.lastStart.tick;starts++;matched+=s.lastStart.matchedCost;zero+=s.lastStart.zeroCost;assert(s.lastStart.matchedCost<=s.lastStart.zeroCost+1e-12&&s.transition.alpha===0,'phase match or blend start');maxStartStep=Math.max(maxStartStep,d);const edge=s.lastStart.from+'>'+s.lastStart.to;edges[edge]=(edges[edge]||0)+1;}
 if(actual===0&&s.gait==='Idle'&&!s.transition){atRest++;restDrift=Math.max(restDrift,dist(s.pose,idle));}
 samples.push(s);
 }
 assert(samples.at(-1).gait==='Idle'&&!samples.at(-1).transition&&restDrift===0,'stop settle');
 if(si===0)for(const e of ['Idle>Walk','Walk>Trot','Trot>Canter','Canter>Gallop','Gallop>Canter','Canter>Trot','Trot>Walk','Walk>Idle'])assert(edges[e]>0,'missing edge '+e);
 rows.push({di,si,n:samples.length,starts,edges,matched,zero,maxStartStep,maxStep,atRest,restDrift});
 if(di===0)traces[si]=samples;else assert(JSON.stringify(traces[si])===JSON.stringify(samples),'LOD gait mismatch');
 }}
 return rows;
}
const docs=['near','mid'].map(s=>JSON.parse(readFileSync(new URL('./horse-portable-'+s+'.gltf',import.meta.url),'utf8')));
console.log(JSON.stringify(auditGaitPresentation(docs,makeReader,createGaitPresentation),null,2));

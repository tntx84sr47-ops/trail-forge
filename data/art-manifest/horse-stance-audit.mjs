// Run: node data/art-manifest/horse-stance-audit.mjs
import {readFileSync} from 'node:fs';
import {createHoofContactReference} from './horse-stance-contact.mjs';
function audit(make,docs){
 const api=make(),assert=(x,msg)=>{if(!x)throw Error(msg);},ids=['FL','FR','HL','HR'],dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),wrap=x=>((x%1)+1)%1,cl=x=>Math.max(0,Math.min(1,x)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,s)=>a.map(x=>x*s),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.hypot(...a));
 const qm=(a,b)=>[...add(add(mul(a.slice(0,3),b[3]),mul(b.slice(0,3),a[3])),cross(a.slice(0,3),b.slice(0,3))),a[3]*b[3]-dot(a.slice(0,3),b.slice(0,3))],rotate=(q,v)=>{const u=q.slice(0,3),t=mul(cross(u,v),2);return add(v,add(mul(t,q[3]),cross(u,t)));},lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
 function slerp(a,b,t){let d=dot(a,b);if(d<0){b=mul(b,-1);d=-d;}if(d>.9995)return unit(lerp(a,b,t));const th=Math.acos(Math.max(-1,Math.min(1,d)));return unit(add(mul(a,Math.sin((1-t)*th)/Math.sin(th)),mul(b,Math.sin(t*th)/Math.sin(th))));}
 const G={Walk:{offset:[.25,.75,0,.5],duty:.65},Trot:{offset:[0,.5,.5,0],duty:.48},Canter:{offset:[.52,.72,.15,0],duty:.43},Gallop:{offset:[.64,.83,.16,0],duty:.34}};
 function decode(b64){const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',bytes=new Uint8Array(Math.floor(b64.length*3/4));let acc=0,bits=0,n=0;for(const c of b64){if(c==='=')break;const v=alphabet.indexOf(c);if(v<0)throw Error('invalid base64');acc=(acc<<6)|v;bits+=6;if(bits>=8){bits-=8;bytes[n++]=(acc>>>bits)&255;}}return bytes.subarray(0,n);}
 function reader(doc){
  const bytes=decode(doc.buffers[0].uri.split(',')[1]),dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),parent=doc.nodes.map(()=>-1),cache=new Map();
  doc.nodes.forEach((n,i)=>(n.children||[]).forEach(j=>parent[j]=i));
  function read(i){if(cache.has(i))return cache.get(i);const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],k={SCALAR:1,VEC3:3,VEC4:4}[a.type];assert(k&&a.componentType===5126&&!a.sparse&&v.buffer===0,'unexpected animation accessor');const start=(a.byteOffset||0)+(v.byteOffset||0),stride=v.byteStride||4*k,out=Array.from({length:a.count},(_,j)=>Array.from({length:k},(_,l)=>dv.getFloat32(start+j*stride+l*4,true)));cache.set(i,out);return out;}
  const clips={};for(const a of doc.animations){const channels=a.channels.map(c=>{const s=a.samplers[c.sampler];assert(s.interpolation==='LINEAR','unexpected interpolation');return {node:c.target.node,path:c.target.path,t:read(s.input).map(v=>v[0]),v:read(s.output)};});clips[a.name]={duration:channels[0].t.at(-1),speed:a.extras.referenceSpeed,channels};}
  const indices=ids.map(id=>doc.nodes.findIndex(n=>n.name==='ankle.'+id));assert(indices.every(x=>x>=0),'missing ankle');
  function sample(name,time){const a=clips[name],t=wrap(time/a.duration)*a.duration,p=doc.nodes.map(n=>({t:n.translation||[0,0,0],q:n.rotation||[0,0,0,1]}));
   for(const c of a.channels){let l=0,h=c.t.length-1;while(h-l>1){const m=(h+l)>>1;if(c.t[m]<=t)l=m;else h=m;}const u=cl((t-c.t[l])/(c.t[h]-c.t[l]));if(c.path==='rotation')p[c.node].q=slerp(c.v[l],c.v[h],u);else if(c.path==='translation')p[c.node].t=lerp(c.v[l],c.v[h],u);else throw Error('unsupported track');}
   const global=[];function get(i){if(global[i])return global[i];const j=parent[i],n=p[i];if(j<0)return global[i]=n;const g=get(j);return global[i]={t:add(g.t,rotate(g.q,n.t)),q:qm(g.q,n.q)};}
   return indices.map(i=>{const n=get(i);return add(n.t,rotate(n.q,[.0237,-.1106,0]));});
  }
  return {sample,clips};
 }
 const R=docs.map(reader),stats={replays:0,frames:0,fullLockIntervals:0,baselineSlipM:0,lockedSlipM:0,maxCorrectionM:0,maxRateDifferenceM:0,maxLODDifferenceM:0,maxBoundaryJumpM:0,invalidRejected:0,byGait:{}};
 for(const name of Object.keys(G)){const gs=stats.byGait[name]={intervals:0,baselineM:0,lockedM:0};const g=G[name],clip=R[0].clips[name],duration=clip.duration;
  for(const factor of [.9,1.1])for(const slope of [0,.12]){
   const speed=clip.speed*factor,normal=unit([-slope,1,0]),epoch=1,framesByRate={};
   function rawAt(reader,t,k){const p=reader.sample(name,t)[k],x=p[0]+speed*t;return {center:[x,slope*x+Math.max(0,p[1]),p[2]],normal};}
   function eventAt(reader,t,k){const cycle=Math.floor(t/duration-g.offset[k]+1e-9),touchdown=(cycle+g.offset[k])*duration,liftoff=touchdown+g.duty*duration,p=rawAt(reader,touchdown,k).center;return {id:ids[k]+':'+cycle,epoch,touchdown,liftoff,center:[p[0],slope*p[0],p[2]],normal};}
   for(const hz of [30,60,120]){
    stats.replays++;let prev=null;const list=[];
    for(let i=0;i<=hz*2;i++){
     const t=i/hz,raw=ids.map((_,k)=>rawAt(R[0],t,k)),events=ids.map((_,k)=>eventAt(R[0],t,k)),feet=Object.fromEntries(ids.map((id,k)=>[id,{raw:raw[k],event:events[k]}])),root=[speed*t,slope*speed*t,0],a=api.frame({time:t,epoch,root,yaw:0,feet});
     assert(a.ok,'unexpected rejection '+name+' '+t+' '+a.reason);stats.frames++;
     for(let k=0;k<4;k++){const id=ids[k],c=a.contacts[id],b=api.evaluate({time:t,epoch,raw:rawAt(R[1],t,k),event:eventAt(R[1],t,k)});
      assert(b.ok,'LOD rejection');stats.maxLODDifferenceM=Math.max(stats.maxLODDifferenceM,dist(c.center,b.center));stats.maxCorrectionM=Math.max(stats.maxCorrectionM,dist(c.center,raw[k].center));
      if(c.stage==='locked'&&prev?.a.contacts[id].stage==='locked'&&c.contactId===prev.a.contacts[id].contactId){const u=dist(raw[k].center,prev.raw[k].center),v=dist(c.center,prev.a.contacts[id].center);stats.fullLockIntervals++;gs.intervals++;stats.baselineSlipM+=u;stats.lockedSlipM+=v;gs.baselineM+=u;gs.lockedM+=v;}
      assert(dist(add(a.targets[id].center,root),c.center)<1e-8,'world-to-local mismatch');
     }
     list.push(a);prev={a,raw};
    }framesByRate[hz]=list;
   }
   for(let i=0;i<=60;i++)for(const id of ids){const p=framesByRate[30][i].contacts[id].center;stats.maxRateDifferenceM=Math.max(stats.maxRateDifferenceM,dist(p,framesByRate[60][i*2].contacts[id].center),dist(p,framesByRate[120][i*4].contacts[id].center));}
   // Sample both sides of exact contact-window boundaries, not display frames.
   for(let k=0;k<4;k++){const event=eventAt(R[0],duration*(1+g.offset[k])+.0001,k);
    for(const t of [event.touchdown,event.touchdown+Math.min(.05,(event.liftoff-event.touchdown)*.5),event.liftoff,event.liftoff+.075]){
     const a=api.evaluate({time:t-1e-6,epoch,raw:rawAt(R[0],t-1e-6,k),event}),b=api.evaluate({time:t+1e-6,epoch,raw:rawAt(R[0],t+1e-6,k),event});assert(a.ok&&b.ok,'boundary rejection');stats.maxBoundaryJumpM=Math.max(stats.maxBoundaryJumpM,dist(a.center,b.center));
    }
   }
  }
 }
 const e={id:'FL:1',epoch:2,touchdown:0,liftoff:.5,center:[0,0,0],normal:[0,1,0]},raw={center:[.05,0,0],normal:[0,1,0]};
 for(const x of [{time:.2,epoch:3,raw,event:e},{time:.2,epoch:2,raw,event:{...e,liftoff:-1}},{time:.2,epoch:2,raw,event:{...e,center:[4,0,0]}},{time:.2,epoch:2,raw:{...raw,normal:[0,-1,0]},event:e},{time:.2,epoch:2,raw,event:{...e,center:[NaN,0,0]}}]){assert(!api.evaluate(x).ok,'invalid accepted');stats.invalidRejected++;}
 const local=api.toLocal([1,2,3],[1,0,0],[1,1,2],Math.PI/2);assert(dist(local.center,[-1,1,0])<1e-8&&dist(local.normal,[0,0,1])<1e-8,'yaw convention');
 assert(stats.fullLockIntervals>1000&&stats.baselineSlipM>1&&stats.lockedSlipM<1e-8&&stats.maxRateDifferenceM<1e-8&&stats.maxLODDifferenceM<1e-8&&stats.maxBoundaryJumpM<.001,'regression');
 return stats;
}
const docs=['near','mid'].map(s=>JSON.parse(readFileSync(new URL('./horse-portable-'+s+'.gltf',import.meta.url),'utf8')));
console.log(JSON.stringify(audit(createHoofContactReference,docs),null,2));

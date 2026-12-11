// Run: node data/art-manifest/horse-standing-shift-audit.mjs
import {readFileSync} from 'node:fs';
import {createHorseSecondaryBaker} from './horse-secondary-bake.mjs';
import {createManeBaker} from './horse-mane-bake.mjs';
import {createHorseBodyMorph} from './horse-body-morph.mjs';
import {createHorseIdleBaker} from './horse-idle-bake.mjs';
import {createHorseReachBaker} from './horse-raised-reach.mjs';
import {createHorseWeightShift} from './horse-standing-shift.mjs';
function auditShift(make,mane,body,idle,reach,create,docs){
 const api=make(),baker=create(api),assert=(x,m)=>{if(!x)throw Error(m);},add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],rot=(q,v)=>{const u=q.slice(0,3),t=mul(cross(u,v),2);return add(v,add(mul(t,q[3]),cross(u,t)));},qm=(a,b)=>[...add(add(mul(a.slice(0,3),b[3]),mul(b.slice(0,3),a[3])),cross(a.slice(0,3),b.slice(0,3))),a[3]*b[3]-dot(a.slice(0,3),b.slice(0,3))],dist=(a,b)=>Math.hypot(...sub(a,b)),unit=q=>mul(q,1/Math.hypot(...q));
 function slerp(a,b,t){let d=dot(a,b);if(d<0){b=mul(b,-1);d=-d;}if(d>.9995)return unit(add(mul(a,1-t),mul(b,t)));const h=Math.acos(Math.min(1,d));return unit(add(mul(a,Math.sin((1-t)*h)/Math.sin(h)),mul(b,Math.sin(t*h)/Math.sin(h))));}
 const stats={variants:0,clips:0,frames:0,hoofVertexStates:0,maxHoofDisplacementM:0,minHoofYM:Infinity,maxRootDisplacementM:0,maxRootStepM:0,maxJointDeg:[0,0,0],maxLODTrackDelta:0,maxAddedBytes:0,invalidRejected:0,groundReach:{}},cache={};
 for(const raw of docs){const source=reach(api).bake(idle(api).bake(body(api).bake(mane(api).bake(api.bake(raw,{preset:'unmounted'}))),{mounted:false})),o=baker.bake(source),b=api.bytes(source),bb=api.bytes(o),skin=o.skins[0],detail=raw.asset.extras.detail;stats.variants++;stats.maxAddedBytes=Math.max(stats.maxAddedBytes,bb.length-b.length);assert(b.every((x,i)=>x===bb[i]),'source bytes');for(const k of ['nodes','meshes','skins','materials','scenes'])assert(JSON.stringify(o[k])===JSON.stringify(source[k]),'base structure');assert(JSON.stringify(source.animations)===JSON.stringify(o.animations.slice(0,source.animations.length)),'old clips');
  const parent=o.nodes.map(()=>-1);o.nodes.forEach((n,i)=>(n.children||[]).forEach(j=>parent[j]=i));const ids=Object.fromEntries(o.nodes.map((n,i)=>[n.name,i])),rest=o.nodes.map(n=>({t:n.translation||[0,0,0],q:n.rotation||[0,0,0,1]}));
  function globals(p){const out=[];function get(i){if(out[i])return out[i];const x=p[i],j=parent[i];if(j<0)return out[i]=x;const y=get(j);return out[i]={t:add(y.t,rot(y.q,x.t)),q:qm(y.q,x.q)};}return p.map((_,i)=>get(i));}
  const g0=globals(rest),ia=o.accessors[skin.inverseBindMatrices],iv=o.bufferViews[ia.bufferView],dv=new DataView(bb.buffer,bb.byteOffset,bb.byteLength),offset=(iv.byteOffset||0)+(ia.byteOffset||0),bind=skin.joints.map((_,i)=>[-dv.getFloat32(offset+(16*i+12)*4,true),-dv.getFloat32(offset+(16*i+13)*4,true),-dv.getFloat32(offset+(16*i+14)*4,true)]);
  const prim=o.meshes[0].primitives[3],vs=api.read(o,bb,prim.attributes.POSITION),js=api.read(o,bb,prim.attributes.JOINTS_0),ws=api.read(o,bb,prim.attributes.WEIGHTS_0);
  function deform(i,g){let p=[0,0,0];for(let k=0;k<4;k++){if(!ws[i][k])continue;const j=js[i][k],x=g[skin.joints[j]];p=add(p,mul(add(x.t,rot(x.q,sub(vs[i],bind[j]))),ws[i][k]));}return p;}
  const before=vs.map((_,i)=>deform(i,g0));
  for(const a of o.animations.slice(source.animations.length)){stats.clips++;const ch=a.channels.map(c=>{const s=a.samplers[c.sampler],q=api.read(o,bb,s.output),key=a.name+':'+c.target.node+':'+c.target.path;if(detail==='near')cache[key]=q;else for(let i=0;i<q.length;i++)stats.maxLODTrackDelta=Math.max(stats.maxLODTrackDelta,dist(q[i],cache[key][i]));return {node:c.target.node,path:c.target.path,q};});let prior=null;
   for(let i=0;i<=720;i++){const f=i/4,j=Math.min(179,Math.floor(f)),u=f-j,p=rest.map(x=>({...x}));for(const c of ch)p[c.node][c.path==='rotation'?'q':'t']=c.path==='rotation'?slerp(c.q[j],c.q[j+1],u):add(mul(c.q[j],1-u),mul(c.q[j+1],u));const g=globals(p),root=g[ids.trunk].t;stats.frames++;stats.maxRootDisplacementM=Math.max(stats.maxRootDisplacementM,Math.hypot(...root));if(prior)stats.maxRootStepM=Math.max(stats.maxRootStepM,dist(root,prior));prior=root;
    for(let k=0;k<vs.length;k++){const x=deform(k,g);stats.hoofVertexStates++;stats.maxHoofDisplacementM=Math.max(stats.maxHoofDisplacementM,dist(x,before[k]));stats.minHoofYM=Math.min(stats.minHoofYM,x[1]);}
    for(const id of ['FL','FR','HL','HR'])for(const [k,name] of ['hip','knee','ankle'].entries()){const q=p[ids[name+'.'+id]].q;stats.maxJointDeg[k]=Math.max(stats.maxJointDeg[k],2*Math.acos(Math.min(1,Math.abs(q[3])))*180/Math.PI);}
   }
  }
  const legs=baker.rig(source),m=reach(api).inspect(source),bounds={};for(const maxDrop of [.10,.28]){let lowest=Infinity,best=null;for(let drop=0;drop<=maxDrop+1e-9;drop+=.01)for(const x of [-.06,0,.06])for(const pitchDeg of [-3,0,3]){const p=baker.pose(legs,{x,drop,pitchDeg});if(!p.ok)continue;for(let n=-90;n<=-55;n+=5)for(let h=-25;h<=25;h+=5){const point=m.lowest(n,h),world=add(p.T,rot(p.rotations.trunk,point));if(world[0]<.85||world[0]>1.65)continue;if(world[1]<lowest){lowest=world[1];best={x,drop,pitchDeg,neckDeg:n,headDeg:h,muzzle:world};}}}bounds[maxDrop]={lowestSampleM:lowest,best};}stats.groundReach[detail]=bounds;
  for(const req of [{x:1},{drop:-1},{pitchDeg:10}]){assert(!baker.pose(legs,req).ok,'invalid envelope');stats.invalidRejected++;}
 }
 assert(stats.maxHoofDisplacementM<.001&&stats.minHoofYM>-.001&&stats.maxLODTrackDelta===0&&stats.maxJointDeg.every((x,i)=>x<[72,115,100][i]),'shift regression');return stats;
}
const docs=['near','mid'].map(s=>JSON.parse(readFileSync(new URL('./horse-portable-'+s+'.gltf',import.meta.url),'utf8')));
console.log(JSON.stringify(auditShift(createHorseSecondaryBaker,createManeBaker,createHorseBodyMorph,createHorseIdleBaker,createHorseReachBaker,createHorseWeightShift,docs),null,2));

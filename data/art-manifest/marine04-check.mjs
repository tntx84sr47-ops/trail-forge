import assert from 'node:assert/strict';
import {buildSailingHull,buildSail,sailingSpec} from './marine04-sailing.mjs';
import {sailingGltf,sailingKinds} from './marine04-export.mjs';
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m);};
const bounds=(a,k)=>{let l=Infinity,h=-Infinity;for(let i=k;i<a.length;i+=3){l=Math.min(l,a[i]);h=Math.max(h,a[i]);}return [l,h]};
function decode(s){const abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',out=[];for(let i=0;i<s.length;i+=4){const v=(abc.indexOf(s[i])<<18)|(abc.indexOf(s[i+1])<<12)|((abc.indexOf(s[i+2])&63)<<6)|(abc.indexOf(s[i+3])&63);out.push(v>>16&255);if(s[i+2]!=='=')out.push(v>>8&255);if(s[i+3]!=='=')out.push(v&255);}return new DataView(Uint8Array.from(out).buffer);}
function auditMesh(m){const n=m.positions.length/3;check(n%3===0&&n>0&&m.normals.length===n*3&&m.colors.length===n*3&&m.uv.length===n*2,'attributes');check(m.colors.every(x=>x>=0&&x<=1),'color range');
 for(let i=0;i<n;i+=3){const a=m.positions.slice(i*3,i*3+3),b=m.positions.slice(i*3+3,i*3+6),c=m.positions.slice(i*3+6,i*3+9),u=b.map((x,k)=>x-a[k]),v=c.map((x,k)=>x-a[k]),cr=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],d=Math.hypot(...cr);check(d>1e-10,'area');for(let j=0;j<3;j++){const q=m.normals.slice((i+j)*3,(i+j)*3+3);check(Math.abs(Math.hypot(...q)-1)<1e-9&&q.reduce((s,x,k)=>s+x*cr[k]/d,0)>.999999,'winding');}const [a0,a1,b0,b1,c0,c1]=m.uv.slice(i*2,i*2+6);check(Math.abs((b0-a0)*(c1-a1)-(b1-a1)*(c0-a0))>1e-12,'UV area');}
}
const stats=[];for(const kind of sailingKinds){
 const spec=sailingSpec(kind),near=buildSailingHull(kind,'near'),mid=buildSailingHull(kind,'mid');check(JSON.stringify(near.sockets)===JSON.stringify(mid.sockets)&&JSON.stringify(near.rig)===JSON.stringify(mid.rig),'stable sockets/rig');check(JSON.stringify(near)===JSON.stringify(buildSailingHull(kind,'near')),'deterministic hull');
 for(const lod of ['near','mid']){
  const h=buildSailingHull(kind,lod),g=sailingGltf(kind,lod),meshes=[h,...h.rig.map(r=>buildSail(r,lod))],count=meshes.reduce((s,m)=>s+m.positions.length/9,0);
  check(bounds(h.positions,1)[0]<0&&bounds(h.positions,1)[1]>spec.deck+spec.masts[0].h*.9,'waterline and mast');check(g.extras.artOnly&&g.extras.triangleCount===count&&g.meshes.length===meshes.length,'assembled contract');check(g.materials.length===2&&!g.materials[0].doubleSided&&g.materials[1].doubleSided,'cloth material');check(count<=(lod==='near'?6300:1800),'triangle cap');check(g.buffers.length===meshes.length,'buffer cardinality');
  const decoded=g.buffers.map(b=>decode(b.uri.split(',')[1]));for(let i=0;i<decoded.length;i++)check(decoded[i].byteLength===g.buffers[i].byteLength,'buffer size');
  for(let i=0;i<meshes.length;i++){const m=meshes[i],p=g.meshes[i].primitives[0];auditMesh(m);if(i){const r=h.rig[i-1],node=g.nodes.find(n=>n.mesh===i);check(JSON.stringify(node.translation)===JSON.stringify(r.origin)&&node.name===r.id,'sail origin exactly once');check(p.material===1,'cloth material ref');}
   for(const [key,arr] of Object.entries({POSITION:m.positions,NORMAL:m.normals,COLOR_0:m.colors,TEXCOORD_0:m.uv})){const a=g.accessors[p.attributes[key]],v=g.bufferViews[a.bufferView],d=decoded[v.buffer];check(a.count===m.positions.length/3&&v.byteLength===arr.length*4,'accessor shape');for(let j=0;j<arr.length;j++)check(Number.isFinite(arr[j])&&Math.fround(arr[j])===d.getFloat32((v.byteOffset||0)+j*4,true),'float roundtrip');}}
  stats.push({kind,lod,triangles:count,bytes:g.buffers.reduce((s,b)=>s+b.byteLength,0)});
 }
 for(const r of near.rig)for(const lod of ['near','mid']){
  const calm=buildSail(r,lod,0,0),full=buildSail(r,lod,1,0),reverse=buildSail(r,lod,-1,0),reef=buildSail(r,lod,1,.5),axis=r.type==='square'?2:0;
  check(calm.positions.length===full.positions.length&&full.positions.length===reef.positions.length,'cloth topology fixed');
  check(Math.abs(bounds(full.positions,1)[0]+r.height)<1e-9&&Math.abs(bounds(reef.positions,1)[0]+r.height*.5)<1e-9,'reef raises foot');
  for(let i=0;i<full.positions.length/3;i++){const at=i*3,u=full.uv[i*2],v=full.uv[i*2+1];check(Math.abs(full.positions[at+axis]+reverse.positions[at+axis]-2*calm.positions[at+axis])<1e-9,'opposite wind');if(u===0||u===1||v===0||v===1)check(Math.abs(full.positions[at+axis]-calm.positions[at+axis])<1e-9,'anchored cloth edge');}
  check(JSON.stringify(full)===JSON.stringify(buildSail(r,lod,1,0)),'deterministic cloth');
 }
}
for(const bad of [()=>buildSailingHull('bad','near'),()=>buildSailingHull('brig','bad'),()=>buildSail(buildSailingHull('sloop','near').rig[0],'near',2,0)]){let threw=false;try{bad();}catch{threw=true;}check(threw,'invalid request');}
console.log('MARINE-04 PASS',checks,stats);

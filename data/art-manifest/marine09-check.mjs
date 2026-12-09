import assert from 'node:assert/strict';
import {buildHarborProp} from './marine09-harbor.mjs';
import {harborBounds,harborLayout,harborKinds} from './marine09-layout.mjs';
import {harborAssets,harborGltf} from './marine09-export.mjs';
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m);};
function decode(s){const a='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',out=[];for(let i=0;i<s.length;i+=4){const v=(a.indexOf(s[i])<<18)|(a.indexOf(s[i+1])<<12)|((a.indexOf(s[i+2])&63)<<6)|(a.indexOf(s[i+3])&63);out.push(v>>16&255);if(s[i+2]!=='=')out.push(v>>8&255);if(s[i+3]!=='=')out.push(v&255);}return new DataView(Uint8Array.from(out).buffer);}
const stats=[];for(const [name,m] of harborAssets()){
 const g=harborGltf(name,m),n=m.positions.length/3,dv=decode(g.buffers[0].uri.split(',')[1]);check(n%3===0&&n>0&&m.normals.length===3*n&&m.colors.length===3*n&&m.uv.length===2*n,'attributes');
 check(g.meshes[0].primitives.length===1&&g.nodes[0].extras.artOnly&&dv.byteLength===44*n,'portable contract');
 for(const [k,arr] of [m.positions,m.normals,m.colors,m.uv].entries())for(let i=0;i<arr.length;i++)check(Number.isFinite(arr[i])&&dv.getFloat32(g.bufferViews[k].byteOffset+i*4,true)===Math.fround(arr[i]),'exact float');
 for(let i=0;i<n;i+=3){const a=m.positions.slice(i*3,i*3+3),b=m.positions.slice(i*3+3,i*3+6),c=m.positions.slice(i*3+6,i*3+9),u=b.map((x,k)=>x-a[k]),v=c.map((x,k)=>x-a[k]),cr=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],d=Math.hypot(...cr);check(d>1e-10,'triangle area');for(let j=0;j<3;j++){const q=m.normals.slice((i+j)*3,(i+j)*3+3);check(Math.abs(Math.hypot(...q)-1)<1e-9&&q.reduce((s,x,k)=>s+x*cr[k]/d,0)>.999999,'normal orientation');}const [x,y,a0,a1,b0,b1]=m.uv.slice(i*2,i*2+6);check(Math.abs((a0-x)*(b1-y)-(a1-y)*(b0-x))>1e-12,'UV area');}
 check(m.colors.every(x=>x>=0&&x<=1),'color bounds');stats.push({name,triangles:n/3,bytes:dv.byteLength});
}
for(const k of harborKinds){const a=buildHarborProp(k,'near'),b=buildHarborProp(k,'mid');check(JSON.stringify(a.sockets)===JSON.stringify(b.sockets),'LOD anchor');check(b.positions.length<=a.positions.length,'LOD budget');check(JSON.stringify(a)===JSON.stringify(buildHarborProp(k,'near')),'deterministic mesh');}
const layouts=[];for(const kind of ['ferry-landing','fisher-jetty','repair-yard']){
 const a=harborLayout(kind,{x:0,z:0},{x:0,z:-5},()=>({dry:true,height:2}));check(a.accepted.length===3&&a.rejected.length===0,kind+' all flat candidates');
 for(const p of a.accepted){check(p.box.minX>=3||p.box.maxX<=-3,'lane outside');check(p.box.minZ>=.5,'shore margin');check(p.position[1]===2,'ground elevation');const b=harborBounds(p.kind);for(const x of [b.min[0],b.max[0]])check(Math.abs(p.position[0]+x)>=3.5,'mesh lane clearance');}
 const wet=harborLayout(kind,{x:0,z:0},{x:0,z:-5},()=>({dry:false,height:0}));check(wet.accepted.length===0,'wet reject');
 const slope=harborLayout(kind,{x:0,z:0},{x:0,z:-5},(x,z)=>({dry:true,height:x*.4+z*.3}));check(slope.accepted.length===0,'slope reject');
 const blocked=harborLayout(kind,{x:0,z:0},{x:0,z:-5},()=>({dry:true,height:0}),{exclude:[{x:0,z:0,radius:100}]});check(blocked.accepted.length===0,'obstacle reject');
 const missing=harborLayout(kind,{x:0,z:0},{x:0,z:-5},()=>null);check(missing.accepted.length===0,'unknown reject');
 for(let j=0;j<36;j++){const theta=j*Math.PI/18,shore={x:500,z:300},moor={x:500-5*Math.sin(theta),z:300-5*Math.cos(theta)},rot=harborLayout(kind,shore,moor,()=>({dry:true,height:2}));check(rot.accepted.length===a.accepted.length,'rotation invariance');for(let i=0;i<rot.accepted.length;i++){const p=rot.accepted[i],q=a.accepted[i],dx=p.position[0]-shore.x,dz=p.position[2]-shore.z;check(Math.abs(dx*Math.cos(theta)-dz*Math.sin(theta)-q.position[0])<1e-8&&Math.abs(dx*Math.sin(theta)+dz*Math.cos(theta)-q.position[2])<1e-8,'world local transform');}}
 layouts.push({kind,accepted:a.accepted.length});
}
console.log('MARINE-09 PASS',checks,stats,layouts);

import assert from 'node:assert/strict';
import {buildFishingArt,fishingLoadout} from './marine03-fishing.mjs';
import {fishingAssets,fishingGltf,fishingKinds} from './marine03-export.mjs';
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m);};
const stats=[];
for(const [name,m] of fishingAssets()){
 const g=fishingGltf(name,m),n=m.positions.length/3;
 check(n%3===0&&n>0&&m.normals.length===3*n&&m.uv.length===2*n&&m.colors.length===3*n,name+' attributes');
 check(g.meshes[0].primitives.length===1&&g.nodes[0].extras.artOnly&&g.accessors.every(a=>a.count===n),name+' glTF contract');
 const s=g.buffers[0].uri.split(',')[1],abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',bytes=[];
 for(let i=0;i<s.length;i+=4){const v=(abc.indexOf(s[i])<<18)|(abc.indexOf(s[i+1])<<12)|((abc.indexOf(s[i+2])&63)<<6)|(abc.indexOf(s[i+3])&63);bytes.push(v>>16&255);if(s[i+2]!=='=')bytes.push(v>>8&255);if(s[i+3]!=='=')bytes.push(v&255);}
 const dv=new DataView(Uint8Array.from(bytes).buffer);check(dv.byteLength===44*n,name+' byte count');
 for(const [k,arr] of [m.positions,m.normals,m.colors,m.uv].entries())for(let i=0;i<arr.length;i++)check(Number.isFinite(arr[i])&&dv.getFloat32(g.bufferViews[k].byteOffset+i*4,true)===Math.fround(arr[i]),name+' binary roundtrip');
 for(let i=0;i<n;i+=3){
 const a=m.positions.slice(i*3,i*3+3),b=m.positions.slice(i*3+3,i*3+6),c=m.positions.slice(i*3+6,i*3+9),u=b.map((x,j)=>x-a[j]),v=c.map((x,j)=>x-a[j]),cr=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],d=Math.hypot(...cr);
 check(d>1e-10,name+' nondegenerate');
 for(let j=0;j<3;j++){const q=m.normals.slice((i+j)*3,(i+j)*3+3);check(Math.abs(Math.hypot(...q)-1)<1e-9&&q.reduce((s,x,k)=>s+x*cr[k]/d,0)>.999999,name+' winding');}
 const [x0,y0,x1,y1,x2,y2]=m.uv.slice(i*2,i*2+6);check(Math.abs((x1-x0)*(y2-y0)-(y1-y0)*(x2-x0))>1e-12,name+' noncollapsed UV');
 }
 check(m.colors.every(x=>x>=0&&x<=1),name+' color range');
 if(m.kind.endsWith('skiff')){check(n/3<=(m.lod==='near'?1900:750),name+' body budget');for(let i=0;i<m.tags.hull*9;i+=36){const a=m.normals.slice(i,i+3),b=m.normals.slice(i+18,i+21);check(a.reduce((s,x,k)=>s+x*b[k],0)<-.5,name+' inner/outer wall orientation');}}
 stats.push({name,triangles:n/3,bytes:dv.byteLength});
}
for(const kind of fishingKinds){const a=buildFishingArt(kind,'near'),b=buildFishingArt(kind,'mid');check(JSON.stringify(a.sockets)===JSON.stringify(b.sockets),kind+' LOD sockets');check(b.positions.length<=a.positions.length,kind+' LOD budget');check(JSON.stringify(a)===JSON.stringify(buildFishingArt(kind,'near')),kind+' deterministic');}
for(const kind of fishingKinds.slice(0,2)){const m=buildFishingArt(kind,'near');for(const mode of ['net','line','empty']){const rows=fishingLoadout(kind,mode);check(rows.length===(mode==='empty'?0:4),kind+' layout length');check(new Set(rows.map(r=>r.socket)).size===rows.length,kind+' unique sockets');for(const r of rows)check(JSON.stringify(r.translation)===JSON.stringify(m.sockets[r.socket])&&Number.isFinite(r.yaw),kind+' anchor');check(!rows.some(r=>r.asset==='net-bundle')||!rows.some(r=>r.asset==='float-line'),kind+' mutually exclusive layouts');}}
console.log('MARINE-03 PASS',checks,stats);

import assert from 'node:assert/strict';
import {buildRiverCraft} from './marine02-rivercraft.mjs';
import {riverAssets,riverGltf} from './marine02-export.mjs';
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m);};
const budgets={dugout:[2300,600],'ribbed-canoe':[2650,700],'log-raft':[3500,1500],paddle:[200,100],pole:[100,50]};
const bounds=(a,k)=>{let l=Infinity,h=-Infinity;for(let i=k;i<a.length;i+=3){l=Math.min(l,a[i]);h=Math.max(h,a[i]);}return [l,h]};
function decode(s){const abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',out=[];for(let i=0;i<s.length;i+=4){const v=(abc.indexOf(s[i])<<18)|(abc.indexOf(s[i+1])<<12)|((abc.indexOf(s[i+2])&63)<<6)|(abc.indexOf(s[i+3])&63);out.push(v>>16&255);if(s[i+2]!=='=')out.push(v>>8&255);if(s[i+3]!=='=')out.push(v&255);}return new DataView(Uint8Array.from(out).buffer);}
for(const [name,m] of riverAssets()){
 const n=m.positions.length/3,tri=n/3,g=riverGltf(name,m),b=decode(g.buffers[0].uri.split(',')[1]);
 check(tri<=budgets[m.kind][m.lod==='near'?0:1],name+' triangle budget');
 check(g.meshes[0].primitives.length===1&&g.nodes[0].extras.artOnly&&g.accessors.every(x=>x.count===n),name+' glTF contract');
 check(b.byteLength===44*n&&b.byteLength===g.buffers[0].byteLength,name+' buffer size');
 for(const [k,v] of [m.positions,m.normals,m.colors,m.uv].entries())for(let i=0;i<v.length;i++)check(Number.isFinite(v[i])&&b.getFloat32(g.bufferViews[k].byteOffset+i*4,true)===Math.fround(v[i]),name+' exact binary');
 for(let i=0;i<m.positions.length;i+=9){
  const p=m.positions.slice(i,i+3),q=m.positions.slice(i+3,i+6),r=m.positions.slice(i+6,i+9),u=q.map((x,j)=>x-p[j]),v=r.map((x,j)=>x-p[j]),cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],d=Math.hypot(...cross);
  check(d>1e-10,name+' nondegenerate');
  for(let j=0;j<3;j++){const normal=m.normals.slice(i+j*3,i+j*3+3);check(Math.abs(Math.hypot(...normal)-1)<1e-9&&normal.reduce((s,x,k)=>s+x*cross[k]/d,0)>.999999,name+' winding');}
 }
 check(m.colors.every(x=>x>=0&&x<=1),name+' linear color range');
 const x=bounds(m.positions,0),y=bounds(m.positions,1),z=bounds(m.positions,2);
 if(m.kind==='dugout'||m.kind==='ribbed-canoe'){
  check(Math.abs(z[1]-z[0]-m.L)<1e-9&&Math.abs(x[1]-x[0]-m.W)<1e-9&&y[0]<0&&y[1]>.3,name+' envelope');
  for(const k of ['seatA','seatB']){const [sx,sy,sz]=m.sockets[k];check(sx===0&&Math.abs(sy-.2325)<.001&&Math.abs(sz)<m.L/2,name+' seat');}
  const R=m.lod==='near'?16:8;
  // Four triangles per cell: two outward, two inward. Their normals must oppose.
  for(let i=0;i<m.tags.hull*9;i+=36){const a=m.normals.slice(i,i+3),b=m.normals.slice(i+18,i+21);check(a.reduce((s,v,k)=>s+v*b[k],0)<-.5,name+' hollow walls');}
  check(m.tags.rim>0&&m.tags.endwalls>0&&m.tags.seats===24&&R>=8,name+' structure');
 }else if(m.kind==='log-raft'){
  check(y[0]<0&&y[1]>.26&&z[1]-z[0]>3.6&&x[1]-x[0]<=m.W+.02,name+' envelope');
  check(m.tags.logs>0&&m.tags.endgrain>0&&m.tags.crossbeams===24&&m.tags.lashings>0,name+' structural members');
  check(m.sockets.standing[1]===.264,name+' standing deck');
 }else{check(Math.abs(y[1]-y[0]-m.L)<1e-9&&m.sockets.tip[1]===-m.L/2,name+' tool reach');}
}
for(const k of Object.keys(budgets)){const a=buildRiverCraft(k,'near'),b=buildRiverCraft(k,'mid');check(JSON.stringify(a.sockets)===JSON.stringify(b.sockets),k+' LOD anchor consistency');check(b.positions.length<=a.positions.length*.55,k+' LOD reduction');check(JSON.stringify(a)===JSON.stringify(buildRiverCraft(k,'near')),k+' deterministic');}
for(const pair of [['bad','near'],['dugout','bad']]){let threw=false;try{buildRiverCraft(...pair);}catch{threw=true;}check(threw,'invalid recipe rejected');}
console.log('MARINE-02 PASS',checks);

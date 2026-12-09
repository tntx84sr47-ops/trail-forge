import assert from 'node:assert/strict';
import {buildMarine} from './marine01-geometry.mjs';
import {marineAssets,marineGltf,marineVisualMotion} from './marine01-export.mjs';
let checks=0;
const check=(v,m)=>{checks++;assert.ok(v,m)};
const bounds=(arr,k)=>{let min=Infinity,max=-Infinity;for(let i=k;i<arr.length;i+=3){min=Math.min(min,arr[i]);max=Math.max(max,arr[i]);}return [min,max]};
for(const [name,m] of marineAssets()){
 const g=marineGltf(m,name),n=m.positions.length/3;
 check(n%3===0&&n>0,name+' triangles');
 check(m.normals.length===n*3&&m.colors.length===n*3&&m.uv.length===n*2,name+' attributes');
 check(m.positions.every(Number.isFinite)&&m.uv.every(Number.isFinite),name+' finite');
 check(m.colors.every(x=>Number.isFinite(x)&&x>=0&&x<=1),name+' colors');
 check(g.accessors.every(a=>a.count===n)&&g.meshes[0].primitives.length===1,name+' accessor/primitive');
 const encoded=g.buffers[0].uri.split(',')[1],abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
 const bytes=[];for(let i=0;i<encoded.length;i+=4){const v=(abc.indexOf(encoded[i])<<18)|(abc.indexOf(encoded[i+1])<<12)|((abc.indexOf(encoded[i+2])&63)<<6)|(abc.indexOf(encoded[i+3])&63);bytes.push(v>>16&255);if(encoded[i+2]!=='=')bytes.push(v>>8&255);if(encoded[i+3]!=='=')bytes.push(v&255);}
 check(bytes.length===g.buffers[0].byteLength&&bytes.length===n*44,name+' buffer');
 const view=new DataView(Uint8Array.from(bytes).buffer);
 for(const [k,values] of [m.positions,m.normals,m.colors,m.uv].entries())for(let i=0;i<values.length;i++)check(view.getFloat32(g.bufferViews[k].byteOffset+i*4,true)===Math.fround(values[i]),name+' binary roundtrip');
 for(let i=0;i<n;i+=3){const a=m.positions.slice(i*3,i*3+3),b=m.positions.slice(i*3+3,i*3+6),c=m.positions.slice(i*3+6,i*3+9),u=b.map((x,k)=>x-a[k]),v=c.map((x,k)=>x-a[k]),cr=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],len=Math.hypot(...cr);
  check(len>1e-9,name+' nondegenerate');
  for(let j=0;j<3;j++){const normal=m.normals.slice((i+j)*3,(i+j)*3+3);check(Math.abs(Math.hypot(...normal)-1)<1e-9&&normal.reduce((s,x,k)=>s+x*cr[k]/len,0)>.999999,name+' winding/normal');}}
 if(m.kind){const bx=bounds(m.positions,0),by=bounds(m.positions,1),bz=bounds(m.positions,2);check(Math.abs(bz[1]-bz[0]-m.L)<1e-8&&Math.max(...bx.map(Math.abs))<=m.W/2+.06&&by[0]<0&&by[1]>0,name+' envelope');
  if(m.kind==='ferry'){check(m.sockets.cart[1]===.35&&m.sockets.horse0[1]===.35&&m.sockets.horse1[0]===.5&&m.sockets.rider2[1]===.45,name+' shared slots');
   const start=(m.tags.hull+m.tags.endwalls)*9,p=m.positions.slice(start,start+m.tags.deck*9);
   for(const key of ['horse0','horse1','horse2','cart']){const [x,y,z]=m.sockets[key];let found=false;for(let i=0;i<p.length;i+=108){const q=p.slice(i,i+108),bx=bounds(q,0),by=bounds(q,1),bz=bounds(q,2);if(x>=bx[0]&&x<=bx[1]&&z>=bz[0]-.002&&z<=bz[1]+.002&&Math.abs(by[1]-y)<1e-9)found=true;}check(found,key+' deck support '+name);}
  }else check(m.sockets.rower[2]===.35&&m.sockets.passenger[2]===-.9&&m.sockets.rower[1]===.45,name+' seat anchors');}}
for(const k of ['rowboat','ferry']){const a=buildMarine(k,'near'),b=buildMarine(k,'mid');check(JSON.stringify(a.sockets)===JSON.stringify(b.sockets),k+' LOD sockets');check(b.positions.length<a.positions.length*.6,k+' reduction');check(JSON.stringify(a)===JSON.stringify(buildMarine(k,'near')),k+' deterministic');}
for(let i=0;i<=1000;i++)for(const kind of ['rowboat','ferry']){const phase=i/1000,m=marineVisualMotion({kind,speed:4.2,phase,occupied:true});check(m.heave===0&&m.roll===0&&Math.abs(m.oarSweep)<=.5&&m.oarLift>=0&&m.oarLift<=.27&&m.wake<=1,'motion bounds');for(const flag of ['docked','teleport']){const a=marineVisualMotion({kind,speed:4.2,phase,occupied:true,[flag]:true});check(a.wake===0&&a.foam===0&&a.oarSweep===0&&a.oarLift===0,'suppression');}const idle=marineVisualMotion({kind,speed:0,phase,occupied:true});check(idle.wake===0&&idle.oarSweep===0,'idle');}
for(const phase of [0,.56,1]){const a=marineVisualMotion({speed:4.2,occupied:true,phase:phase-1e-7}),b=marineVisualMotion({speed:4.2,occupied:true,phase:phase+1e-7});check(Math.abs(a.oarSweep-b.oarSweep)<1e-5&&Math.abs(a.oarLift-b.oarLift)<1e-5,'phase seam');}
console.log('MARINE-01 PASS',checks);

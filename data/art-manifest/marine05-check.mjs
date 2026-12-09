import assert from 'node:assert/strict';
import {buildWreck} from './marine05-wreck.mjs';
import {wreckAssets,wreckGltf,wreckKinds,wreckLayout} from './marine05-export.mjs';
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m);};
const bounds=(a,k)=>{let l=Infinity,h=-Infinity;for(let i=k;i<a.length;i+=3){l=Math.min(l,a[i]);h=Math.max(h,a[i]);}return [l,h]};
function decode(s){const abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',out=[];for(let i=0;i<s.length;i+=4){const v=(abc.indexOf(s[i])<<18)|(abc.indexOf(s[i+1])<<12)|((abc.indexOf(s[i+2])&63)<<6)|(abc.indexOf(s[i+3])&63);out.push(v>>16&255);if(s[i+2]!=='=')out.push(v>>8&255);if(s[i+3]!=='=')out.push(v&255);}return new DataView(Uint8Array.from(out).buffer);}
const stats=[];for(const [name,m] of wreckAssets()){
 const g=wreckGltf(name,m),n=m.positions.length/3,dv=decode(g.buffers[0].uri.split(',')[1]);
 check(n%3===0&&n>0&&m.normals.length===3*n&&m.colors.length===3*n&&m.uv.length===2*n,name+' attributes');
 check(g.meshes[0].primitives.length===1&&g.nodes[0].extras.artOnly&&!('waterline' in g.nodes[0].extras),name+' origin contract');check(dv.byteLength===n*44,name+' buffer size');
 for(const [k,arr] of [m.positions,m.normals,m.colors,m.uv].entries())for(let i=0;i<arr.length;i++)check(Number.isFinite(arr[i])&&Math.fround(arr[i])===dv.getFloat32(g.bufferViews[k].byteOffset+i*4,true),name+' exact float');
 for(let i=0;i<n;i+=3){const p=m.positions.slice(i*3,i*3+3),q=m.positions.slice(i*3+3,i*3+6),r=m.positions.slice(i*3+6,i*3+9),u=q.map((x,k)=>x-p[k]),v=r.map((x,k)=>x-p[k]),c=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],d=Math.hypot(...c);check(d>1e-10,name+' triangle area');for(let j=0;j<3;j++){const a=m.normals.slice((i+j)*3,(i+j)*3+3);check(Math.abs(Math.hypot(...a)-1)<1e-9&&a.reduce((s,x,k)=>s+x*c[k]/d,0)>.999999,name+' winding');}const [a,b,e,f,h,j]=m.uv.slice(i*2,i*2+6);check(Math.abs((e-a)*(j-b)-(f-b)*(h-a))>1e-12,name+' UV area');}
 check(m.colors.every(x=>x>=0&&x<=1),name+' color range');
 const x=bounds(m.positions,0),y=bounds(m.positions,1),z=bounds(m.positions,2);check(y[0]>=0,name+' above local floor');if(m.kind.startsWith('galleon-'))check(n/3<=(m.lod==='near'?3700:1250)&&m.tags.frames>0&&m.tags.shell>0&&m.tags.splinters>0,name+' fragment budget and fracture detail');
 if(m.kind==='cargo_barrel')check(x[1]-x[0]<=.72&&z[1]-z[0]<=.72&&y[1]<=.9,name+' barrel legacy envelope');
 if(m.kind==='hull_rib')check(x[0]>=-1&&x[1]<=1&&y[1]<=2.2,name+' module envelope');
 if(m.kind==='rope_net')check(x[0]>=-.61&&x[1]<=.61&&y[1]<=1.4,name+' proposed net envelope');
 stats.push({name,triangles:n/3,bytes:dv.byteLength});
}
for(const k of wreckKinds){const a=buildWreck(k,'near'),b=buildWreck(k,'mid');check(JSON.stringify(a.sockets)===JSON.stringify(b.sockets),k+' LOD sockets');check(b.positions.length<a.positions.length,k+' mid reduction');check(JSON.stringify(a)===JSON.stringify(buildWreck(k,'near')),k+' deterministic');}
const l=wreckLayout();let minGap=Infinity,maxRadius=0;
for(const p of l.parts)for(const lod of ['near','mid']){const m=buildWreck(p.asset,lod);for(let i=0;i<m.positions.length;i+=3){const x=m.positions[i]+p.translation[0],z=m.positions[i+2]+p.translation[2];check(x>=l.keepout.maxX,'entire triangle lies outside proposed approach strip');check(Math.hypot(x,z)<=l.radius,'entire triangle inside candidate radius');minGap=Math.min(minGap,x-l.keepout.maxX);maxRadius=Math.max(maxRadius,Math.hypot(x,z));}}
console.log('MARINE-05 PASS',checks,stats,{minGap,maxRadius});

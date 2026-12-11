import assert from 'node:assert/strict';
import {buildMarine,buildOar} from './marine16-geometry.mjs';
import {marine23Smooth} from './marine23-smooth.mjs';
import {marine19MapMesh} from './marine19-mapping.mjs';
import {marine20Index} from './marine20-surface.mjs';
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m)},dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),stats=[];
for(const kind of ['rowboat','ferry'])for(const lod of ['near','mid']){
 const m=buildMarine(kind,lod),s=marine23Smooth(m),a=marine19MapMesh(s),b=marine20Index(m),c=marine20Index(s);let max=0,retained=0,changed=0,shared=0;const uv=new Map();
 check(s.positions===m.positions&&s.colors===m.colors&&s.sockets===m.sockets&&s.tags===m.tags,'same topology and sockets');
 for(let i=0;i<m.positions.length/3;i++){
 const n=s.normals.slice(i*3,i*3+3),old=m.normals.slice(i*3,i*3+3),t=a.tangents.slice(i*4,i*4+3),d=dot(n,old);check(Math.abs(Math.hypot(...n)-1)<1e-8,'unit normal');check(Math.abs(dot(n,t))<1e-8&&Math.abs(Math.hypot(...t)-1)<1e-8,'orthogonal tangent');
 if(i<m.tags.hull*3){check(d>=Math.cos(Math.PI/6)-1e-9,'30 degree cap');max=Math.max(max,Math.acos(Math.min(1,d))*180/Math.PI);if(d<1-1e-9)changed++;else retained++;
 const inner=kind==='rowboat'&&Math.floor(i/3)%4>=2,key=inner+':'+m.positions.slice(i*3,i*3+3).map(x=>Math.round(x*1e8)).join(','),value=a.uv.slice(i*2,i*2+2);check(a.tangents[i*4+3]===(inner?-1:1),'handedness');if(uv.has(key)){check(value.every((v,j)=>Math.abs(v-uv.get(key)[j])<1e-8),'continuous duplicate UV');shared++;}else uv.set(key,value);
 }else check(JSON.stringify(n)===JSON.stringify(old),'hard non-hull faces retained');
 }
 for(let i=0;i<a.uv.length;i+=6){const [x,y,p,q,u,v]=a.uv.slice(i,i+6);check(Math.abs((p-x)*(v-y)-(q-y)*(u-x))>1e-10,'nonzero UV area');}
 check(b.indices.length===c.indices.length&&JSON.stringify(b.groups)===JSON.stringify(c.groups),'same material groups and triangles');check(c.bytes<b.bytes,'lower indexed buffer cost');stats.push({kind,lod,triangles:m.positions.length/9,max,changed,retained,shared,before:b.bytes,after:c.bytes});
}
const o=buildOar('mid');check(JSON.stringify(marine23Smooth(o).normals)===JSON.stringify(o.normals),'oar unchanged');
console.log('MARINE-23 PASS',checks,stats);

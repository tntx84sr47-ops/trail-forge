/** node data/art-manifest/m34-roof-junction-check.mjs */
import assert from 'node:assert/strict';
import {ROOF_PATCH} from './m34-slate-roof.mjs';
import {RIDGE,buildRoofJunction} from './m34-roof-junction.mjs';
const d=ROOF_PATCH,c=RIDGE,sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
let checks=0;const ck=(v,m)=>{assert.ok(v,m);checks++},rows=[];
for(const pitch of [.25,.42,.65]){
 const near=buildRoofJunction({pitch}),edge=buildRoofJunction({pitch,detail:'edge'}),bare=buildRoofJunction({pitch,trim:false});
 ck(near.triangles===1176&&edge.triangles===864&&bare.triangles===940,'triangle budgets');
 ck(near.parts.ridge===116&&near.parts.fascia===24&&near.parts.rafter===96,'trim budgets');
 const clear=c.offset-.004-(d.baseOffset+d.thickness+d.lift*(c.wing+c.offset*Math.tan(pitch)));ck(clear>0,'conservative cap clearance');
 for(const m of [near,edge]){
  ck(m.groups.length===3,'material count');
  for(const g of m.groups)for(let i=0;i<g.position.length;i+=9){
   const p=g.position.slice(i,i+3),q=g.position.slice(i+3,i+6),z=g.position.slice(i+6,i+9),n=cross(sub(q,p),sub(z,p)),N=g.normal.slice(i,i+3),role=g.triangleFaces[i/9];
   ck(dot(n,N)>1e-12,'winding');
   const t=g.uv.slice(i/3*2,i/3*2+6),uvArea=(t[2]-t[0])*(t[5]-t[1])-(t[3]-t[1])*(t[4]-t[0]);ck(Math.abs(uvArea)>1e-12,'UV area');
   if(role==='ridge')ck(Math.abs(dot(n,N)/Math.hypot(...n)-1)<1e-10,'ridge normal');
   if(g.material.startsWith('oak'))ck(uvArea>1e-12,'timber UV handedness');
  }
 }
 for(const g of near.groups){
  const h=edge.groups.find(x=>x.material===g.material),ix=[];
  for(let i=0;i<g.triangleFaces.length;i++)if(!['head','bottom'].includes(g.triangleFaces[i]))ix.push(i);
  ck(ix.length===h.triangleFaces.length,'retained count');
  for(const [j,i] of ix.entries()){
   ck(g.triangleTiles[i]===h.triangleTiles[j]&&g.triangleFaces[i]===h.triangleFaces[j],'retained identity');
   for(const [key,n] of [['position',9],['normal',9],['uv',6]])ck(g[key].slice(i*n,(i+1)*n).every((v,k)=>v===h[key][j*n+k]),'exact '+key);
  }
 }
 const ridge=near.groups.find(g=>g.material==='slate'),apex=new Map();
 for(let i=0;i<ridge.triangleFaces.length;i++)if(ridge.triangleFaces[i]==='ridge')for(let j=0;j<3;j++){
  const p=ridge.position.slice(i*9+j*3,i*9+j*3+3);
  if(Math.abs(p[2])<1e-12){const key=p.join(',');apex.set(key,(apex.get(key)||0)+1);}
 }
 ck(apex.size>0&&[...apex.values()].every(v=>v>=2),'shared ridge apex vertices');
 rows.push({pitch,clearance:clear,near:near.triangles,edge:edge.triangles,apexVertices:apex.size});
}
console.log(JSON.stringify({checks,rows}));

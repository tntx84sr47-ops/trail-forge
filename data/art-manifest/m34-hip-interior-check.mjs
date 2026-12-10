/** node data/art-manifest/m34-hip-interior-check.mjs */
import assert from 'node:assert/strict';
import {INTERIOR,buildHipInterior} from './m34-hip-interior.mjs';
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],key=p=>p.map(v=>Math.round(v*1e8)).join(',');
let checks=0;const ck=(v,m)=>{assert.ok(v,m);checks++},rows=[],near=buildHipInterior(),mid=buildHipInterior({detail:'mid'});
const triangleKey=(g,i)=>JSON.stringify([g.material,g.triangleTiles[i],g.position.slice(i*9,i*9+9),g.normal.slice(i*9,i*9+9),g.uv.slice(i*6,i*6+6)]);
const full=new Set(near.groups.flatMap(g=>g.triangleTiles.map((_,i)=>triangleKey(g,i))));
for(const model of [near,mid]){
 const solids=new Map(),d=INTERIOR,eave=Math.min(...model.faces.flatMap(f=>f.vertices.map(p=>p[1])));let maxRafterPlaneError=0;
 ck(model.groups.length===3,'material count');ck(model.triangles===(model.detail==='near'?1144:616),'triangle budget');
 for(const g of model.groups)for(let i=0;i<g.triangleTiles.length;i++){
  const id=g.triangleFaces[i]==='deck'?'deck':g.triangleTiles[i],p=[0,1,2].map(j=>g.position.slice(i*9+j*3,i*9+j*3+3)),N=g.normal.slice(i*9,i*9+3),n=cross(sub(p[1],p[0]),sub(p[2],p[0])),uv=g.uv.slice(i*6,i*6+6);
  ck(dot(n,N)>1e-12,'winding');ck((uv[2]-uv[0])*(uv[5]-uv[1])-(uv[3]-uv[1])*(uv[4]-uv[0])>1e-12,'UV handedness');
  ck(full.has(triangleKey(g,i)),'exact retained triangle '+id);
  const s=solids.get(id)??{edges:new Map(),volume:0};solids.set(id,s);s.volume+=dot(p[0],cross(p[1],p[2]))/6;
  for(let j=0;j<3;j++){const a=key(p[j]),b=key(p[(j+1)%3]),k=[a,b].sort().join('|'),e=s.edges.get(k)??[0,0];e[0]++;e[1]+=a<b?1:-1;s.edges.set(k,e);}
 }
 for(const [id,s] of solids){ck(s.volume>0,'positive volume '+id);for(const [count,sign] of s.edges.values())ck(count===2&&sign===0,'paired directed edge '+id);}
 const deckVolume=solids.get('deck').volume;
 ck(Math.abs(deckVolume-5.88*6.48*(d.deckBottom-d.deckTop))<1e-8,'deck analytic volume');
 const bearings=model.members.filter(m=>m.part==='bearing'),rafters=model.members.filter(m=>m.part==='rafter');
 for(const b of bearings){
  const a=rafters.find(r=>r.id+':bearing'===b.id);ck(!!a,'bearing parent');
  const f=model.faces[b.index],{origin,U,V}=f.basis;
  for(const [i,p] of b.top.entries()){
   const uv=b.polygon[i],w=origin.map((v,k)=>v+U[k]*uv[0]+V[k]*uv[1]-(k===1?d.deckBottom+d.rafterDepth:0));const err=Math.hypot(...sub(p,w));maxRafterPlaneError=Math.max(maxRafterPlaneError,err);ck(err<1e-9&&p[1]>eave,'bearing top at rafter underside');
   ck(a.polygon.every((q,j)=>{const r=a.polygon[(j+1)%a.polygon.length];return (r[0]-q[0])*(uv[1]-q[1])-(r[1]-q[1])*(uv[0]-q[0])>=-1e-8;}),'bearing footprint inside rafter');
  }
 }
 rows.push({detail:model.detail,triangles:model.triangles,solids:solids.size,deckVolume,rafters:rafters.length,bearings:bearings.length,maxRafterPlaneError});
}
console.log(JSON.stringify({checks,rows}));

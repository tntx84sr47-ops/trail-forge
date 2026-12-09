/** node data/art-manifest/m34-hip-joinery-check.mjs */
import assert from 'node:assert/strict';
import {INTERIOR,buildHipInterior} from './m34-hip-interior.mjs';
import {clipHalf,polygonArea} from './m34-hip-roof.mjs';
import {auditHipContacts} from './m34-hip-contact-audit.mjs';
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],key=p=>p.map(v=>Math.round(v*1e8)).join(',');
let checks=0;const ck=(v,m)=>{assert.ok(v,m);checks++},rows=[],near=buildHipInterior({joinery:true}),mid=buildHipInterior({detail:'mid',joinery:true});
const tk=(g,i)=>JSON.stringify([g.material,g.triangleTiles[i],g.position.slice(i*9,i*9+9),g.normal.slice(i*9,i*9+9),g.uv.slice(i*6,i*6+6)]);
const full=new Set(near.groups.flatMap(g=>g.triangleTiles.map((_,i)=>tk(g,i))));
const planar=m=>{const p=m.top.map(v=>[v[0],v[2]]);return polygonArea(p)<0?p.reverse():p;};
for(const model of [near,mid]){
 const solids=new Map(),d=INTERIOR;
 ck(model.groups.length===3,'material count');ck(model.triangles===(model.detail==='near'?1168:640),'triangle budget');
 for(const g of model.groups)for(let i=0;i<g.triangleTiles.length;i++){
  const id=g.triangleFaces[i]==='deck'?'deck':g.triangleTiles[i],p=[0,1,2].map(j=>g.position.slice(i*9+j*3,i*9+j*3+3)),N=g.normal.slice(i*9,i*9+3),n=cross(sub(p[1],p[0]),sub(p[2],p[0])),uv=g.uv.slice(i*6,i*6+6);
  ck(dot(n,N)>1e-12,'winding');ck((uv[2]-uv[0])*(uv[5]-uv[1])-(uv[3]-uv[1])*(uv[4]-uv[0])>1e-12,'UV handedness');ck(full.has(tk(g,i)),'exact LOD retention');
  const s=solids.get(id)??{edges:new Map(),volume:0};solids.set(id,s);s.volume+=dot(p[0],cross(p[1],p[2]))/6;
  for(let j=0;j<3;j++){const a=key(p[j]),b=key(p[(j+1)%3]),k=[a,b].sort().join('|'),e=s.edges.get(k)??[0,0];e[0]++;e[1]+=a<b?1:-1;s.edges.set(k,e);}
 }
 for(const [id,s] of solids){ck(s.volume>0,'positive volume '+id);for(const [n,sign] of s.edges.values())ck(n===2&&sign===0,'closed solid '+id);}
 const beams=model.members.filter(m=>['hip','ridge'].includes(m.part));let shared=0,minOverlap=Infinity,maxArea=0;
 for(let i=0;i<beams.length;i++)for(let j=i+1;j<beams.length;j++){
  const a=beams[i],b=beams[j],p=planar(a),q=planar(b);let poly=p;
  for(let k=0;k<q.length&&poly.length;k++)poly=clipHalf(poly,q[k],q[(k+1)%q.length]);
  const area=poly.length?polygonArea(poly):0;maxArea=Math.max(maxArea,area);ck(area<1e-9,'beam footprints do not overlap');
  const common=[];for(const x of a.top)for(const y of b.top)if(Math.hypot(x[0]-y[0],x[2]-y[2])<1e-8)common.push([x,y]);
  if(common.length>=2){shared++;for(const [x,y] of common){const overlap=d.hipDepth-Math.abs(x[1]-y[1]);minOverlap=Math.min(minOverlap,overlap);ck(overlap>0,'miter vertical contact');}}
 }
 ck(shared===6,'all six ridge endpoint interfaces');
 const audit=auditHipContacts({detail:model.detail,joinery:true});ck(audit.contacts===audit.samples&&audit.outside===0&&audit.verticalMiss===0,'all sampled rafter contacts');ck(audit.maxGap<1e-8,'horizontal contact');
 rows.push({detail:model.detail,triangles:model.triangles,solids:solids.size,sharedBeamInterfaces:shared,minBeamVerticalOverlap:minOverlap,maxBeamFootprintIntersection:maxArea,contacts:audit.contacts,samples:audit.samples,maxGap:audit.maxGap,area:audit.area});
}
console.log(JSON.stringify({checks,rows}));

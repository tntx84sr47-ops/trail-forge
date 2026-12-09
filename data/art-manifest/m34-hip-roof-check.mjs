/** node data/art-manifest/m34-hip-roof-check.mjs */
import assert from 'node:assert/strict';
import {buildHipRoof,clipHalf,polygonArea,HIP_CAP} from './m34-hip-roof.mjs';
import {ROOF_PATCH} from './m34-slate-roof.mjs';
let checks=0,largestOutside=0,minClearance=Infinity,maxReconstruction=0;const ck=(v,m)=>{assert.ok(v,m);checks++};
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],side=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
const inside=(p,poly)=>poly.every((q,i)=>side(q,poly[(i+1)%poly.length],p)>=-1e-8);
const rows=[];
for(const seed of [0,42,2026]){
 const near=buildHipRoof({detail:'near',seed}),edge=buildHipRoof({detail:'edge',seed}),bare=buildHipRoof({detail:'edge',seed,trim:false});
 ck(near.faces.length===4&&near.caps.length===10,'face/cap count');
 ck(near.tiles.length===edge.tiles.length,'tile count invariant');ck(JSON.stringify(near.tiles)===JSON.stringify(edge.tiles),'tile identity');
 const ids=new Set(near.tiles.map(t=>t.id));ck(ids.size===near.tiles.length,'unique tile IDs');
 for(const t of near.tiles){
  ck(t.area>0&&t.area<=t.rawArea+1e-9,'clipped area');
  const f=near.faces[t.index];
  for(const p of t.polygon)for(let i=0;i<f.poly.length;i++){const v=side(f.poly[i],f.poly[(i+1)%f.poly.length],p);largestOutside=Math.max(largestOutside,-v);ck(v>=-1e-8,'clipped bounds');}
 }
 for(const f of near.faces){
  for(const [i,p] of f.poly.entries()){
   const b=f.basis,w=b.origin.map((v,k)=>v+b.U[k]*p[0]+b.V[k]*p[1]),err=Math.hypot(...sub(w,f.vertices[i]));maxReconstruction=Math.max(maxReconstruction,err);ck(err<1e-9,'actual 3D face reconstruction');
  }
  const caps=near.caps.filter(c=>c.index===f.index),eave=Math.min(...f.vertices.map(p=>p[1]));
  const clear=HIP_CAP.raise-(ROOF_PATCH.baseOffset+ROOF_PATCH.thickness+ROOF_PATCH.tileLength*ROOF_PATCH.lift)/f.basis.N[1];minClearance=Math.min(minClearance,clear);ck(clear>0,'cap clearance bound');
  for(let i=0;i<f.poly.length;i++){
   const j=(i+1)%f.poly.length;
   if(f.vertices[i][1]<=eave+1e-10&&f.vertices[j][1]<=eave+1e-10)continue;
   for(let k=0;k<=32;k++){const p=f.poly[i].map((v,l)=>v+(f.poly[j][l]-v)*k/32);ck(caps.some(c=>inside(p,c.polygon)),'internal seam coverage');}
  }
  for(let i=0;i<caps.length;i++)for(let j=i+1;j<caps.length;j++){let q=caps[i].polygon;for(let k=0;k<caps[j].polygon.length&&q.length;k++)q=clipHalf(q,caps[j].polygon[k],caps[j].polygon[(k+1)%caps[j].polygon.length]);ck(!q.length||polygonArea(q)<1e-9,'no coplanar cap overlap');}
 }
 const a=near.groups[0],b=edge.groups[0],z=bare.groups[0];
 for(const g of [a,b])for(let i=0;i<g.position.length;i+=9){
  const p=g.position.slice(i,i+3),q=g.position.slice(i+3,i+6),s=g.position.slice(i+6,i+9),n=cross(sub(q,p),sub(s,p));ck(dot(n,g.normal.slice(i,i+3))>1e-12,'winding');
  const uv=g.uv.slice(i/3*2,i/3*2+6);ck(Math.abs((uv[2]-uv[0])*(uv[5]-uv[1])-(uv[3]-uv[1])*(uv[4]-uv[0]))>1e-12,'UV area');
 }
 const cmp=(g,h,filter)=>{
  const ix=g.triangleFaces.map((f,i)=>filter(f)?i:-1).filter(i=>i>=0);ck(ix.length===h.triangleFaces.length,'retained count');
  for(const [j,i] of ix.entries()){ck(g.triangleTiles[i]===h.triangleTiles[j]&&g.triangleFaces[i]===h.triangleFaces[j],'retained ID');for(const [key,n] of [['position',9],['normal',9],['uv',6]])ck(g[key].slice(i*n,(i+1)*n).every((v,k)=>v===h[key][j*n+k]),'exact '+key);}
 };
 // Edge omits underside AND head edges. Filter by actual ordered face identity
 // plus vertex equality, since head and other cut edges share the edge role.
 let cursor=0;
 for(let j=0;j<b.triangleFaces.length;j++){
  while(cursor<a.triangleFaces.length&&!(a.triangleFaces[cursor]===b.triangleFaces[j]&&a.triangleTiles[cursor]===b.triangleTiles[j]&&a.position.slice(cursor*9,cursor*9+9).every((v,k)=>v===b.position[j*9+k])))cursor++;
  ck(cursor<a.triangleFaces.length,'retained triangle');for(const [key,n] of [['normal',9],['uv',6]])ck(a[key].slice(cursor*n,(cursor+1)*n).every((v,k)=>v===b[key][j*n+k]),'retained '+key);cursor++;
 }
 cmp(b,z,f=>f!=='cap');
 rows.push({seed,tiles:near.tiles.length,clipped:near.tiles.filter(t=>t.area<t.rawArea-1e-9).length,near:near.triangles,edge:edge.triangles,bare:bare.triangles});
}
console.log(JSON.stringify({checks,largestOutside,minClearance,maxReconstruction,rows}));

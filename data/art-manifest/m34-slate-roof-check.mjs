/** node data/art-manifest/m34-slate-roof-check.mjs */
import assert from 'node:assert/strict';
import {ROOF_PATCH,slateTiles,buildSlateRoof} from './m34-slate-roof.mjs';
const d=ROOF_PATCH,ts=slateTiles(),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
let checks=0,overlaps=0;const ck=(v,m)=>{assert.ok(v,m);checks++};
ck(ts.length===39,'tile count');
for(const t of ts){ck(t.u0>=0&&t.u1<=d.width&&t.v0>=0&&t.v1<=d.length,'patch bounds');ck(t.u1>t.u0&&t.v1>t.v0,'positive tile area');}
for(let i=0;i<ts.length;i++)for(let j=i+1;j<ts.length;j++){
 const a=ts[i],b=ts[j],u=Math.min(a.u1,b.u1)-Math.max(a.u0,b.u0),v=Math.min(a.v1,b.v1)-Math.max(a.v0,b.v0);
 if(u>1e-10&&v>1e-10){ck(a.row!==b.row,'same row separation');ck(Math.abs(a.row-b.row)*d.exposure*d.lift-d.thickness>0,'overlap clearance');overlaps++;}
}
ck(overlaps===60,'overlap pairs');
const samples=[];
for(const pitch of [.25,.42,.65]){
 const near=buildSlateRoof({pitch}),mid=buildSlateRoof({detail:'mid',pitch});
 ck(near.triangles===470&&mid.triangles===158,'triangle budgets');
 const full=near.groups[0],proxy=mid.groups[0],selected=[];
 for(let i=0;i<full.triangleFaces.length;i++)if(['deck','top','butt'].includes(full.triangleFaces[i]))selected.push(i);
 ck(selected.length===mid.triangles,'visible face count');
 for(const [j,i] of selected.entries()){
  ck(full.triangleFaces[i]===proxy.triangleFaces[j]&&full.triangleTiles[i]===proxy.triangleTiles[j],'face identity');
  for(const [key,n] of [['position',9],['normal',9],['uv',6]])ck(full[key].slice(i*n,(i+1)*n).every((v,k)=>v===proxy[key][j*n+k]),'exact shared '+key);
 }
 for(const model of [near,mid])for(const g of model.groups)for(let i=0;i<g.position.length;i+=9){
  const p=g.position.slice(i,i+3),q=g.position.slice(i+3,i+6),r=g.position.slice(i+6,i+9);
  ck(dot(cross(sub(q,p),sub(r,p)),g.normal.slice(i,i+3))>1e-12,'positive winding');
  const t=g.uv.slice(i/3*2,i/3*2+6);ck(Math.abs((t[2]-t[0])*(t[5]-t[1])-(t[3]-t[1])*(t[4]-t[0]))>1e-12,'UV area');
 }
}
for(const size of [120,240,480]){
 let covered=0,multiple=0;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)/size*d.width,v=(y+.5)/size*d.length;
  const n=ts.reduce((s,t)=>s+(u>=t.u0&&u<t.u1&&v>=t.v0&&v<t.v1?1:0),0);
  covered+=n>0;multiple+=n>1;
 }
 const coverage=covered/(size*size);ck(coverage>.97,'sampled tile coverage; exposed gaps use deck');
 samples.push({size,coverage,multiple:multiple/(size*size)});
}
console.log(JSON.stringify({checks,tiles:ts.length,overlaps,samples}));

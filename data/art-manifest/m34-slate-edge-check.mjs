/** node data/art-manifest/m34-slate-edge-check.mjs */
import assert from 'node:assert/strict';
import {ROOF_PATCH,slateTiles,buildSlateRoof} from './m34-slate-roof.mjs';
import {compareSlateVisibility} from './m34-slate-roof-visibility.mjs';
const d=ROOF_PATCH;let checks=0,minGap=Infinity,minOverlap=Infinity;const ck=(v,m)=>{assert.ok(v,m);checks++};
for(const seed of [0,1,42,97,2026]){
 const tiles=slateTiles({irregular:true,seed});
 ck(tiles.length===39,'tile count');ck(JSON.stringify(tiles)===JSON.stringify(slateTiles({irregular:true,seed})),'determinism');
 for(const t of tiles){ck(t.u0>=0&&t.u1<=d.width&&t.u1>t.u0,'width bounds');ck(t.vLeft>t.v0&&t.vRight>t.v0&&Math.max(t.vLeft,t.vRight)<=d.length,'length bounds');
 if(t.row<5){const overlap=Math.min(t.vLeft,t.vRight)-t.v0-d.exposure;minOverlap=Math.min(minOverlap,overlap);ck(overlap>=.112-1e-10,'overlap');}
 if(t.v1===d.length)ck(t.vLeft===d.length&&t.vRight===d.length,'flush eave');}
 for(let row=0;row<6;row++){const q=tiles.filter(t=>t.row===row).sort((a,b)=>a.u0-b.u0);for(let i=1;i<q.length;i++){const gap=q[i].u0-q[i-1].u1;minGap=Math.min(minGap,gap);ck(Math.abs(gap-d.gap)<1e-9,'shared lateral joint');}}
 for(const pitch of [.25,.42,.65]){
  const near=buildSlateRoof({detail:'near',pitch,irregular:true,seed}),edge=buildSlateRoof({detail:'edge',pitch,irregular:true,seed});
  ck(near.triangles===470&&edge.triangles===314,'budget');ck(edge.clearance>0,'layer clearance');
  const a=near.groups[0],b=edge.groups[0],ix=[];
  for(let i=0;i<a.triangleFaces.length;i++)if(!['head','bottom'].includes(a.triangleFaces[i]))ix.push(i);
  ck(ix.length===edge.triangles,'retained faces');
  for(const [j,i] of ix.entries()){
   ck(a.triangleFaces[i]===b.triangleFaces[j]&&a.triangleTiles[i]===b.triangleTiles[j],'identity');
   for(const [key,n] of [['position',9],['normal',9],['uv',6]])ck(a[key].slice(i*n,(i+1)*n).every((v,k)=>v===b[key][j*n+k]),'exact '+key);
  }
 }
}
const rows=compareSlateVisibility();ck(rows.length===24,'visibility views');
for(const row of rows)if(row.detail==='edge'){ck(row.sameFraction>=.985,'edge visibility floor');ck(row.sideRetained===row.side,'all sampled side pixels retained');}
const summary=['edge','mid'].map(detail=>{const q=rows.filter(v=>v.detail===detail);return {detail,min:Math.min(...q.map(v=>v.sameFraction)),mean:q.reduce((s,v)=>s+v.sameFraction,0)/q.length,side:q.reduce((s,v)=>s+v.side,0),sideRetained:q.reduce((s,v)=>s+v.sideRetained,0)};});
console.log(JSON.stringify({checks,minGap,minOverlap,summary}));

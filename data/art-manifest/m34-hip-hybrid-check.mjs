/** node data/art-manifest/m34-hip-hybrid-check.mjs */
import assert from 'node:assert/strict';
import {buildHipRoof} from './m34-hip-roof.mjs';
import {buildHybridHipRoof} from './m34-hip-hybrid.mjs';
import {bakeHipFace} from './m34-hip-face-bake.mjs';
let checks=0;const ck=(v,m)=>{assert.ok(v,m);checks++},rows=[];
for(const seed of [0,42,2026]){
 const full=buildHipRoof({seed}),g=full.groups[0],index=new Map();
 for(let i=0;i<g.triangleTiles.length;i++){const id=g.triangleTiles[i];if(!index.has(id))index.set(id,[]);index.get(id).push(i);}
 for(const mode of ['seams','eaves','allEdges']){
  const m=buildHybridHipRoof({seed,mode,band:.2,budget:3500}),sel=new Set(m.selected),seen=new Map();
  ck(m.triangles<=3500,'budget');ck(m.groups.length===5,'five material groups');
  for(const q of m.groups)for(let j=0;j<q.triangleTiles.length;j++){
   const id=q.triangleTiles[j],role=q.triangleFaces[j],k=seen.get(id)||0,i=index.get(id)[k];seen.set(id,k+1);
   ck(role===g.triangleFaces[i],'source role');
   for(const key of ['position','normal'])ck(q[key].slice(j*9,j*9+9).every((v,z)=>v===g[key][i*9+z]),'source '+key);
   if(role==='deck')ck(q.uv.slice(j*6,j*6+6).every(v=>v>=-1e-9&&v<=1+1e-9),'face UV bounds');
   else ck(q.uv.slice(j*6,j*6+6).every((v,z)=>v===g.uv[i*6+z]),'exact tile UV');
  }
  for(const [id,ix] of index)ck((seen.get(id)||0)===(sel.has(id)||['deck','cap'].includes(g.triangleFaces[ix[0]])?ix.length:0),'whole tile retention');
  ck(m.triangles===m.groups.reduce((s,q)=>s+q.position.length/9,0),'actual triangle count');
  rows.push({seed,mode,triangles:m.triangles,selected:sel.size,candidates:m.candidates});
 }
}
const model=buildHybridHipRoof();
const side=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
let tested=0;
for(const size of [128,256,512])for(const f of model.faces){
 const m=bakeHipFace(model,f.index,size),b=m.bounds,ts=model.tiles.filter(t=>t.index===f.index).sort((a,b)=>a.row-b.row||b.col-a.col);
 for(let y=3;y<size;y+=17)for(let x=5;x<size;x+=19){
  const p=[b.u0+(x+.5)/size*(b.u1-b.u0),b.v0+(y+.5)/size*(b.v1-b.v0)];
  const expected=ts.find(t=>t.polygon.every((q,j)=>side(q,t.polygon[(j+1)%t.polygon.length],p)>=-1e-10));
  const i=m.owner[y*size+x];ck((i<0?undefined:m.ids[i])===expected?.id,'independent owner query');tested++;
 }
 for(const k of ['albedo','normal','orm'])ck(m[k].every((v,i)=>i%4!==3||v===255),'alpha');
 ck(m.orm.every((v,i)=>i%4!==2||v===0),'dielectric');
 let max=0;for(let i=0;i<m.normal.length;i+=4)max=Math.max(max,Math.abs(Math.hypot(m.normal[i]/127.5-1,m.normal[i+1]/127.5-1,m.normal[i+2]/127.5-1)-1));ck(max<.015,'normal length');
}
console.log(JSON.stringify({checks,tested,rows}));

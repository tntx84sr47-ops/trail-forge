/** node data/art-manifest/m34-timber-lod-check.mjs */
import assert from 'node:assert/strict';
import {buildJoineryLOD} from './m34-timber-joinery-lod.mjs';
import {auditJoineryUV} from './m34-timber-uv-audit.mjs';
import {auditJoineryLOD} from './m34-timber-lod-audit.mjs';
let checks=0;const ck=(v,m)=>{assert.ok(v,m);checks++};
for(const detail of ['near','mid']){
 const m=buildJoineryLOD({detail});ck(m.groups.length===2,'batches');ck(m.triangles===(detail==='near'?146:70),'budget');
 for(const g of m.groups)for(let i=0;i<g.position.length;i+=9){
  const a=g.position.slice(i,i+3),b=g.position.slice(i+3,i+6),c=g.position.slice(i+6,i+9),u=b.map((v,j)=>v-a[j]),v=c.map((v,j)=>v-a[j]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  ck(n.reduce((s,x,j)=>s+x*g.normal[i+j],0)>1e-12,'winding');
  const t=g.uv.slice(i/3*2,i/3*2+6);ck(Math.abs((t[2]-t[0])*(t[5]-t[1])-(t[3]-t[1])*(t[4]-t[0]))>1e-12,'UV');
 }
}
const rows=auditJoineryLOD();ck(rows.length===48,'coverage');
for(const row of rows)ck(row.iou>=(row.detail==='near'?.975:.999),'baseline silhouette floor');
const summary=['near','mid'].map(detail=>{const a=rows.filter(r=>r.detail===detail);return {detail,min:Math.min(...a.map(v=>v.iou)),mean:a.reduce((s,v)=>s+v.iou,0)/a.length,belowTarget98:a.filter(v=>v.iou<.98)};});
const uv=auditJoineryUV();
ck(uv.length===2,'UV coverage');
for(const row of uv){
 ck(row.matched>=(row.detail==='near'?1361:902),'matched planar samples');
 ck(row.unmatched<=(row.detail==='near'?25:64),'nonoverlap baseline');
 ck(row.maxUVError<1e-8,'common planar UV phase');
 for(const part of ['post','beam','peg'])ck(row.byPart[part].matched>0,'part coverage');
}
console.log(JSON.stringify({checks,summary,uv}));

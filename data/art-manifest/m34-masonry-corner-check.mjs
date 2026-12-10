/** node data/art-manifest/m34-masonry-corner-check.mjs */
import assert from 'node:assert/strict';
import {CORNER,cornerBlocks,buildMasonryCorner} from './m34-masonry-corner.mjs';
let count=0,max=0;const ck=(v,m)=>{assert.ok(v,m);count++},dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const blocks=cornerBlocks(),d=CORNER;
for(let row=0;row<d.courses;row++){
 const b=blocks.filter(x=>x.row===row),corner=b.filter(x=>x.corner);
 ck(b.length===6&&corner.length===1,'unique corner');
 ck(corner[0].axis===(row%2?'z':'x'),'alternating bond');
 ck(Math.abs(b.reduce((s,b)=>s+(b.nominal[1]-b.nominal[0])*(b.nominal[3]-b.nominal[2]),0)-(2*d.length*d.thickness-d.thickness**2))<1e-9,'nominal coverage');
 for(const x of b)ck(Math.abs(x.bounds[4]-row*d.course-d.joint/2)<1e-9&&Math.abs(x.bounds[5]-(row+1)*d.course+d.joint/2)<1e-9,'level courses');
}
for(let i=0;i<blocks.length;i++)for(let j=i+1;j<blocks.length;j++){const a=blocks[i].bounds,b=blocks[j].bounds;ck(![0,2,4].every(k=>Math.min(a[k+1],b[k+1])-Math.max(a[k],b[k])>1e-9),'no stone overlap');}
const near=buildMasonryCorner(),mid=buildMasonryCorner({detail:'mid'});
for(const m of [near,mid]){
 ck(m.groups.length===2,'material groups');
 ck(m.triangles===(m.detail==='near'?1028:452),'triangle count');
 for(const g of m.groups)for(let i=0;i<g.position.length;i+=9){const p=g.position.slice(i,i+3),q=g.position.slice(i+3,i+6),z=g.position.slice(i+6,i+9);ck(dot(cross(sub(q,p),sub(z,p)),g.normal.slice(i,i+3))>1e-12,'winding');}
}
for(const f of near.faces.filter(f=>f.material==='limestone'&&Math.max(...f.normal.map(Math.abs))>.999999)){
 const q=mid.faces.find(q=>q.id===f.id&&q.normal.every((v,i)=>Math.abs(v-f.normal[i])<1e-9));ck(!!q,'same plane');
 const a=q.points[0],d1=sub(q.points[1],a),d2=sub(q.points.at(-1),a);
 for(let i=0;i<f.points.length;i++){const z=sub(f.points[i],a),u=dot(z,d1)/dot(d1,d1),v=dot(z,d2)/dot(d2,d2),t=q.uv[0].map((x,k)=>x+u*(q.uv[1][k]-x)+v*(q.uv.at(-1)[k]-x)),err=Math.max(...t.map((x,k)=>Math.abs(x-f.uv[i][k])));max=Math.max(max,err);ck(err<1e-9,'common face UV');}
}
for(const block of near.blocks){const fs=near.faces.filter(f=>f.id===block.id&&f.normal[1]===0);for(let i=0;i<fs.length-1;i++)ck(fs[i].uv[1].every((v,k)=>Math.abs(v-fs[i+1].uv[0][k])<1e-12),'perimeter continuity excluding interior wrap seam');}
console.log(JSON.stringify({checks:count,blocks:blocks.length,near:near.triangles,mid:mid.triangles,maxUVError:max}));

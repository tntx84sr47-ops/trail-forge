import assert from 'node:assert/strict';
import {marineRigStudy} from './marine15-rig.mjs';
import {buildSailingHull,buildSail} from './marine04-sailing.mjs';
let checks=0,cases=0,rejected=0,maxLength=0,maxContact=0,maxStep=0;const check=(v,m)=>{checks++;assert.ok(v,m)},dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),stats=[];
for(const kind of ['sloop','schooner','brig'])for(const lod of ['near','mid']){
 const baseline=buildSailingHull(kind,lod),baseTriangles=baseline.positions.length/9+baseline.rig.reduce((s,r)=>s+buildSail(r,lod).positions.length/9,0),count=baseline.rig.filter(r=>r.type!=='jib').length;let max=0,ok=0;
 for(const wind of [-1,0,1])for(const reef of [0,.25,.5]){let prev=null;for(let i=0;i<=40;i++){
 const trim=-1+2*i/40,a=marineRigStudy(kind,lod,{wind,reef,trim});cases++;if(!a.ok){rejected++;prev=null;continue;}ok++;max=Math.max(max,a.triangles);check(a.lines.length===count*2,'paired sheets');check(a.parts.filter(p=>p.type==='spar').length===count,'moving spars');check(a.hull.positions.length<baseline.positions.length,'static spars excluded');
 for(const p of a.parts){const m=p.mesh;check(m.positions.every(Number.isFinite)&&m.normals.every(Number.isFinite)&&m.uv.every(Number.isFinite),'finite buffers');check(m.positions.length%9===0&&m.normals.length===m.positions.length&&m.uv.length===m.positions.length*2/3,'attribute shape');}
 for(const line of a.lines){const err=Math.abs(line.length-line.active);maxLength=Math.max(maxLength,err);check(err<1e-8&&line.stored>=0&&Math.abs(line.active+line.stored-line.reserve)<1e-8,'length reserve');
 const cloth=a.parts.find(p=>p.id===line.id).mesh.positions;let near=Infinity;for(let j=0;j<cloth.length;j+=3)near=Math.min(near,dist(cloth.slice(j,j+3),line.clew));maxContact=Math.max(maxContact,near);check(near<1e-8,'clew actual cloth vertex');
 const tube=a.parts.find(p=>p.id===line.id+'-sheet-'+line.side).mesh;check(dist(tube.sockets.start,line.clew)<1e-8&&dist(tube.sockets.end,line.anchor)<1e-8,'sheet endpoints');
 if(prev){const b=prev.lines.find(q=>q.id===line.id&&q.side===line.side);check(dist(line.anchor,b.anchor)<1e-10,'anchor continuity');maxStep=Math.max(maxStep,dist(line.clew,b.clew));check(dist(line.clew,b.clew)<.5,'clew continuous trim');}}
 prev=a;
 }}
 stats.push({kind,lod,baseTriangles,max,accepted:ok,cases:369});
}
console.log('MARINE-15 audit',{checks,cases,rejected,maxLength,maxContact,maxStep,stats});

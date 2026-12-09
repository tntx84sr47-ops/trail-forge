/** node data/art-manifest/m34-timber-peg-check.mjs */
import assert from 'node:assert/strict';
import {JOINERY} from './m34-timber-joinery.mjs';
import {buildPegJoinery,PEG} from './m34-timber-peg.mjs';
const m=buildPegJoinery(),e=buildPegJoinery({exploded:true}),d=JOINERY,p=PEG,vol={post:0,beam:0,peg:0},dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,i)=>v-b[i]);
let checks=0;const ck=(v,s)=>{assert.ok(v,s);checks++};
ck(m.removed.length===6&&m.holes.length===6,'bore mouths');ck(m.groups.length===2,'materials');
for(const g of m.groups){
 const h=e.groups.find(v=>v.material===g.material);
 ck(JSON.stringify(g.uv)===JSON.stringify(h.uv),'UV invariant');ck(JSON.stringify(g.normal)===JSON.stringify(h.normal),'normal invariant');
 for(let i=0;i<g.triangleParts.length;i++){
  const part=g.triangleParts[i],v=g.position.slice(i*9,i*9+9),w=h.position.slice(i*9,i*9+9),a=v.slice(0,3),b=v.slice(3,6),c=v.slice(6,9);
  vol[part]+=dot(a,cross(b,c))/6;
  ck(dot(cross(sub(b,a),sub(c,a)),g.normal.slice(i*9,i*9+3))>1e-12,'winding');
  const t=g.uv.slice(i*6,i*6+6);ck(Math.abs((t[2]-t[0])*(t[5]-t[1])-(t[3]-t[1])*(t[4]-t[0]))>1e-12,'UV area');
  for(let k=0;k<9;k++)ck(Math.abs(w[k]-v[k]-(k%3===0?(part==='beam'?-.32:part==='peg'?.30:0):0))<1e-10,'exploded translation');
 }
}
const gaps=m.angles.map((v,i)=>(i===m.angles.length-1?2*Math.PI:m.angles[i+1])-v),areaFactor=gaps.reduce((s,v)=>s+Math.sin(v)/2,0),boreArea=areaFactor*p.boreRadius**2,openingHeight=d.tenonHeight+2*d.clearance,openingDepth=d.tenonDepth+2*d.clearance,tenonLength=d.postWidth+d.shoulderGap+d.projection;
const expected={post:d.postWidth*d.postDepth*d.postHeight-d.postWidth*openingHeight*openingDepth-boreArea*(d.postDepth-openingDepth),beam:d.beamLength*d.beamHeight*d.beamDepth+tenonLength*d.tenonHeight*d.tenonDepth-boreArea*d.tenonDepth,peg:areaFactor*((p.length-2*p.chamfer)*p.radius**2+2*p.chamfer/3*(p.radius**2+p.radius*(p.radius-p.chamfer)+(p.radius-p.chamfer)**2))};
for(const k of Object.keys(vol))ck(Math.abs(vol[k]-expected[k])<1e-10,'volume '+k);
const minClearance=(p.boreRadius-p.radius)*Math.cos(Math.max(...gaps)/2);
ck(minClearance>.0009,'polygon clearance');ck(p.length>d.postDepth+2*p.chamfer,'peg projects');
console.log(JSON.stringify({checks,triangles:m.triangles,parts:m.parts,vol,expected,minClearance}));

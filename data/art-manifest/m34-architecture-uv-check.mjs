/** node data/art-manifest/m34-architecture-uv-check.mjs */
import assert from 'node:assert/strict';
import {architectureFaceBasis,projectArchitectureFace} from './m34-architecture-uv.mjs';
import {auditRegionalRoofUV} from './m34-regional-roof-uv-audit.mjs';
let count=0;const ck=(v,m)=>{assert.ok(v,m);count++},dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
for(const grain of [[1,0,0],[0,1,0],[0,0,1]])for(const axis of [0,1,2])for(const sign of [-1,1]){
 const n=[0,0,0];n[axis]=sign;
 const origin=[.2,1.4,-.3],a=architectureFaceBasis('beam',n,{grain,origin});
 const end=Math.abs(dot(n,grain))===1;
 ck(a.material===(end?'oak_endgrain':'oak_longgrain'),'face semantic');
 ck(Math.abs(dot(a.U,a.V))<1e-12,'orthogonal');
 ck(Math.abs(dot(a.V,a.N))<1e-12,'planar');
 ck(dot(cross(a.U,a.V),a.N)>.999999,'positive basis');
 const p=[origin,origin.map((v,i)=>v+.2*a.U[i]),origin.map((v,i)=>v+.3*a.V[i])],uv=projectArchitectureFace(p,a);
 ck(Math.abs(uv[1][0]-uv[0][0]-.2/a.meters)<1e-12,'metric U');
 ck(Math.abs(uv[2][1]-uv[0][1]-.3/a.meters)<1e-12,'metric V');
 ck(Math.abs(uv[0][0]-(end?.43:0))<1e-12&&Math.abs(uv[0][1]-(end?.56:0))<1e-12,'center pith');
}
for(const role of ['wall','boards'])for(const normal of [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]]){
 const a=architectureFaceBasis(role,normal);
 ck(a.V[1]>.999999,'vertical grain');
 ck(dot(cross(a.U,a.V),a.N)>.999999,'positive basis');
 ck(a.material===(role==='wall'?'limestone_courses':'oak_boards'),'material');
}
const roofs=auditRegionalRoofUV();
ck(roofs.length===8,'roof coverage');
for(const r of roofs){ck(r.metricErrorM<1e-9,'roof length');ck(r.areaErrorM2<1e-9,'roof area');ck(r.downhill,'downslope');ck(r.positiveWinding,'roof winding');}
for(const test of [()=>architectureFaceBasis('roof',[0,1,0]),()=>architectureFaceBasis('beam',[1,1,0]),()=>architectureFaceBasis('wall',[0,1,0]),()=>projectArchitectureFace([[0,0,0],[1,0,0],[0,1,1]],architectureFaceBasis('wall',[0,0,1]))]){
 let rejected=false;try{test();}catch{rejected=true;}ck(rejected,'unsupported input rejected');
}
console.log(JSON.stringify({checks:count,roofs}));

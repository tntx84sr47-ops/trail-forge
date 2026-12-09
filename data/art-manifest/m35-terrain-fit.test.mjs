import test from "node:test";
import assert from "node:assert/strict";
import {terrainFitDetails} from "./m35-terrain-fit.mjs";
import {scatterGroundDetails} from "./m35-ground-detail-scatter.mjs";
import {groundDetailMesh} from "./m35-ground-detail-mesh.mjs";
import {groundCluster} from "./m35-ground-cluster.mjs";
import {refinedGroundMesh} from "./m35-refined-ground.mjs";
const flat=(x,z)=>({height:.18*x-.11*z,blocked:false,waterDepth:0,clearance:100});
const candidate=(kind="root",x=0,z=0,id="a")=>({id,kind,x,z,scale:1,yaw:.4,meshSeed:42});
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const meshFor=p=>["stone","root","twig","leaf","needle"].includes(p.kind)?groundDetailMesh(p.kind,p.meshSeed,p.meshLod):p.refined?refinedGroundMesh(p.kind,p.meshSeed,p.meshLod):groundCluster(p.kind,p.meshSeed,p.meshLod);
test("planar slope: orthonormal right-handed basis and vertex contact",()=>{
 for(const kind of ["stone","root","twig","leaf","needle"])for(const distance of [0,5,12]){
  const result=terrainFitDetails([candidate(kind,distance,0)],flat),p=result.instances[0];assert.ok(p);
  const [r,u,f]=p.basis;for(const a of p.basis)assert.ok(Math.abs(Math.hypot(...a)-1)<1e-12);
  assert.ok(Math.abs(dot(r,u))+Math.abs(dot(r,f))+Math.abs(dot(u,f))<1e-12);
  assert.ok(dot([r[1]*u[2]-r[2]*u[1],r[2]*u[0]-r[0]*u[2],r[0]*u[1]-r[1]*u[0]],f)>.999999);
  let min=Infinity;const mesh=meshFor(p);
  for(let i=0;i<mesh.positions.length;i+=3){const [x,y,z]=mesh.positions.slice(i,i+3).map(v=>v*p.scale);const q=p.position.map((v,j)=>v+x*r[j]+y*u[j]+z*f[j]);min=Math.min(min,q[1]-flat(q[0],q[2]).height);}
  assert.ok(Math.abs(min+.006)<1e-10);assert.equal(p.triangles,mesh.indices.length/3);
 }
});
test("exclusions: blocked center, water, footprint clearance, slope and curvature",()=>{
 const a=[candidate()];
 for(const [sample,key] of [
  [()=>({height:0,blocked:true,waterDepth:0,clearance:0}),"mask"],
  [()=>({height:0,blocked:false,waterDepth:.01,clearance:0}),"mask"],
  [()=>({height:0,blocked:false,waterDepth:0,clearance:.05}),"mask"],
  [(x,z)=>({...flat(x,z),height:x*2}),"slope"],
  [(x,z)=>({...flat(x,z),height:3*x*x}),"relief"]
 ]){const r=terrainFitDetails(a,sample);assert.equal(r.instances.length,0);assert.equal(r.rejected[key],1);}
});
test("view budget and input-order determinism",()=>{
 const candidates=scatterGroundDetails({profile:"wetland_margin",minX:-8,minZ:-8,maxX:8,maxZ:8});
 const options={maxTriangles:4000,maxInstances:100};
 const a=terrainFitDetails(candidates,flat,options),b=terrainFitDetails(candidates.slice().reverse(),flat,options);
 assert.deepEqual(a,b);assert.ok(a.triangles<=4000);assert.ok(a.instances.length<=100);assert.ok(a.rejected.budget>0);
 assert.equal(a.triangles,a.instances.reduce((s,v)=>s+v.triangles,0));
 assert.equal(a.instances.length+Object.values(a.rejected).reduce((s,v)=>s+v,0),candidates.length);
 assert.equal(terrainFitDetails(candidates,flat,{maxTriangles:0}).instances.length,0);
});
test("invalid and duplicate inputs fail closed",()=>{
 assert.throws(()=>terrainFitDetails([candidate(),candidate()],flat));
 assert.throws(()=>terrainFitDetails([candidate()],()=>null));
 assert.throws(()=>terrainFitDetails([candidate()],flat,{near:10,mid:9}));
});

test("distance tiers reserve budget and downgrade expensive detail",()=>{
 const candidates=scatterGroundDetails({profile:"wetland_margin",minX:-10,minZ:-10,maxX:10,maxZ:10});
 const a=terrainFitDetails(candidates,flat,{maxTriangles:12000});
 assert.ok(a.tierTriangles.every((v,i)=>v>0&&v<=a.tierCaps[i]));
 assert.ok(a.instances.some(p=>p.tier===0&&p.meshLod===1));
 assert.ok(a.instances.some(p=>p.tier===2));
 assert.equal(a.triangles,a.tierTriangles.reduce((s,v)=>s+v,0));
 assert.throws(()=>terrainFitDetails(candidates,flat,{tierShares:[1,1,1]}));
});

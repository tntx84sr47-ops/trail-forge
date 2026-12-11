// Run: node data/art-manifest/horse-terrain-audit.mjs
import {readFileSync} from 'node:fs';
import {createHorseTerrainSolver,rotateHorseTerrainVector} from './horse-terrain-contact.mjs';
function audit(create,rotate,docs){
 const stats={valid:0,rejectedTerrain:0,rejectedInvalid:0,maxPositionErrorM:0,maxNormalError:0,maxQuaternionError:0,maxPlaneErrorM:0,maxRootCorrectionM:0,maxLodDifferenceM:0,uncorrectedMaxPlaneErrorM:0};
 const check=(v,msg)=>{if(!v)throw Error(msg);},dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),models=docs.map(create),m=models[0];
 function feetFor(sx,sz,step,offset){let f={};const a=Math.tan(sx*Math.PI/180),b=Math.tan(sz*Math.PI/180),norm=Math.hypot(a,1,b);for(const l of m.legs){const x=l.hip[0]+l.sole[0]+offset,z=l.hip[2],y=a*x+b*z+(l.id==='FL'?step:0);f[l.id]={center:[x,y,z],normal:[-a/norm,1/norm,-b/norm]};}return f;}
 for(const sx of [-25,-15,0,15,25])for(const sz of [-12,0,12])for(const step of [-.035,0,.035])for(const offset of [-.24,-.12,0,.12,.24]){
  const f=feetFor(sx,sz,step,offset),answers=models.map(v=>v.solve(f,-.075,{maxCorrection:.28,maxSlopeDeg:32})),a=answers[0];
  check(answers.every(x=>x.ok===a.ok),'LOD feasibility mismatch');
  if(!a.ok){check(Math.abs(sx)>0,'flat terrain unexpectedly rejected');stats.rejectedTerrain++;continue;}
  stats.valid++;stats.maxRootCorrectionM=Math.max(stats.maxRootCorrectionM,Math.abs(a.rootY+.075));
  for(const [id,c] of Object.entries(a.contacts)){stats.maxPositionErrorM=Math.max(stats.maxPositionErrorM,dist(c.center,f[id].center));stats.maxNormalError=Math.max(stats.maxNormalError,dist(c.normal,f[id].normal));for(const other of answers.slice(1))stats.maxLodDifferenceM=Math.max(stats.maxLodDifferenceM,dist(c.center,other.contacts[id].center));
   // Analytical sole ellipse from generator, not decoded mesh vertices or a collision test.
   for(let j=0;j<16;j++){const t=j*Math.PI/8,v=[1.58*.052*Math.cos(t),0,1.58*.046*Math.sin(t)];stats.maxPlaneErrorM=Math.max(stats.maxPlaneErrorM,Math.abs(dot(rotate(c.soleQ,v),f[id].normal)));stats.uncorrectedMaxPlaneErrorM=Math.max(stats.uncorrectedMaxPlaneErrorM,Math.abs(dot(v,f[id].normal)));}
  }for(const q of Object.values(a.rotations))stats.maxQuaternionError=Math.max(stats.maxQuaternionError,Math.abs(Math.hypot(...q)-1));
 }
 const reject=f=>{check(!m.solve(f,-.075).ok,'invalid case accepted');stats.rejectedInvalid++;};
 let f=feetFor(0,0,0,0);delete f.FL;reject(f);f=feetFor(0,0,0,0);f.FR.normal=[0,-1,0];reject(f);f=feetFor(0,0,0,0);f.HL.center[0]+=3;reject(f);f=feetFor(0,0,0,0);f.HR.center[1]+=2;reject(f);f=feetFor(0,0,0,0);f.FL.center[0]=NaN;reject(f);f=feetFor(0,0,0,0);f.FL.normal=[0,0,0];reject(f);
 check(stats.valid>=45&&stats.valid+stats.rejectedTerrain===225,'coverage regression');check(Math.max(stats.maxPositionErrorM,stats.maxNormalError,stats.maxPlaneErrorM,stats.maxLodDifferenceM,stats.maxQuaternionError)<1e-8,'precision regression');return stats;
}
const docs=['mid','near'].map(detail=>JSON.parse(readFileSync(new URL('./horse-portable-'+detail+'.gltf',import.meta.url),'utf8')));
console.log(JSON.stringify(audit(createHorseTerrainSolver,rotateHorseTerrainVector,docs),null,2));

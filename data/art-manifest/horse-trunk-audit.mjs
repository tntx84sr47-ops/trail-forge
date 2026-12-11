// Run: node data/art-manifest/horse-trunk-audit.mjs
import {readFileSync} from 'node:fs';
import {createHorseTerrainSolver} from './horse-terrain-contact.mjs';
import {createHorseTrunkSolver,rotateTrunkVector,trunkQuaternionAngle} from './horse-trunk-contact.mjs';
function runAudit(create,rot,angle,rigs){
 const stats={scenarios:0,verticalOnlyAccepted:0,tiltedAccepted:0,recovered:0,lost:0,rejectedBoth:0,fullTilt:0,partialTilt:0,maxTiltDeg:0,maxContactErrorM:0,maxNormalError:0,maxRootCorrectionM:0,maxLODContactErrorM:0,maxJointAnglesDeg:[0,0,0],invalidRejected:0};
 const assert=(x,msg)=>{if(!x)throw Error(msg);},dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),solvers=rigs.map(create),s=solvers[0],legs=rigs[0],eps=1e-8;
 function fixture(sx,sz,step,offset){const a=Math.tan(sx*Math.PI/180),b=Math.tan(sz*Math.PI/180),m=Math.hypot(a,1,b),f={};for(const l of legs){const x=l.hip[0]+l.sole[0]+offset,z=l.hip[2],y=a*x+b*z+(l.id==='FL'?step:0);f[l.id]={center:[x,y,z],normal:[-a/m,1/m,-b/m]};}return f;}
 for(const sx of [-25,-15,0,15,25])for(const sz of [-12,0,12])for(const step of [-.035,0,.035])for(const offset of [-.24,-.12,0,.12,.24]){
  const f=fixture(sx,sz,step,offset),base=s.solve(f,-.075,{maxTiltDeg:0}),answers=solvers.map(v=>v.solve(f,-.075)),a=answers[0];stats.scenarios++;stats.verticalOnlyAccepted+=+base.ok;stats.tiltedAccepted+=+a.ok;stats.recovered+=+(!base.ok&&a.ok);stats.lost+=+(base.ok&&!a.ok);stats.rejectedBoth+=+(!base.ok&&!a.ok);
  assert(answers.every(v=>v.ok===a.ok),'LOD mismatch');if(!a.ok)continue;
  assert(a.tiltDeg<=20+eps&&Math.abs(a.rootY+.075)<=.28+eps,'root limits');
  stats.fullTilt+=+(a.tiltFraction===1);stats.partialTilt+=+(a.tiltFraction>0&&a.tiltFraction<1);stats.maxTiltDeg=Math.max(stats.maxTiltDeg,a.tiltDeg);stats.maxRootCorrectionM=Math.max(stats.maxRootCorrectionM,Math.abs(a.rootY+.075));
  for(const [id,c] of Object.entries(a.contacts)){
   stats.maxContactErrorM=Math.max(stats.maxContactErrorM,dist(c.center,f[id].center));stats.maxNormalError=Math.max(stats.maxNormalError,dist(c.normal,f[id].normal));stats.maxLODContactErrorM=Math.max(stats.maxLODContactErrorM,...answers.map(v=>dist(c.center,v.contacts[id].center)));
   for(let j=0;j<3;j++)stats.maxJointAnglesDeg[j]=Math.max(stats.maxJointAnglesDeg[j],a.jointAngles[id][j]);
  }
  for(const q of [a.rootRotation,...Object.values(a.rotations)])assert(Math.abs(Math.hypot(...q)-1)<eps,'nonunit quaternion');
  if(sx===0&&sz===0)assert(a.tiltDeg<eps,'flat tilt');if(a.tiltDeg>eps){const n=rot(a.rootRotation,[0,1,0]);assert(n[0]*f.FL.normal[0]+n[2]*f.FL.normal[2]>0,'wrong tilt direction');}
 }
 const invalid=[f=>delete f.FL,f=>f.FR.normal=[0,-1,0],f=>f.HL.center[0]+=3,f=>f.HR.center[1]+=2,f=>f.FL.center[0]=NaN,f=>f.FL.normal=[0,0,0]];
 for(const damage of invalid){const f=fixture(0,0,0,0);damage(f);assert(!s.solve(f,-.075).ok,'invalid accepted');stats.invalidRejected++;}
 assert(stats.scenarios===225&&stats.lost===0&&stats.recovered>0,'feasibility regression');
 assert(Math.max(stats.maxContactErrorM,stats.maxNormalError,stats.maxLODContactErrorM)<eps,'contact regression');assert(stats.maxJointAnglesDeg.every((x,i)=>x<=[72,115,100][i]+eps),'joint limits');return stats;
}
const rigs=['near','mid'].map(s=>createHorseTerrainSolver(JSON.parse(readFileSync(new URL('./horse-portable-'+s+'.gltf',import.meta.url),'utf8'))).legs);
console.log(JSON.stringify(runAudit(createHorseTrunkSolver,rotateTrunkVector,trunkQuaternionAngle,rigs),null,2));

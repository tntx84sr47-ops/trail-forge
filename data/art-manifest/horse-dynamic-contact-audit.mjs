// node data/art-manifest/horse-dynamic-contact-audit.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMountedPilot} from './rider-portable.mjs';
import {createHorseTerrainSolver} from './horse-terrain-contact.mjs';
import {createHorseTrunkSolver} from './horse-trunk-contact.mjs';
import {createHorseDynamicContact} from './horse-dynamic-contact.mjs';
const load=n=>JSON.parse(readFileSync(new URL(n,import.meta.url),'utf8'));
const bytes=d=>Buffer.from(d.buffers[0].uri.split(',')[1],'base64');
const hero=load('./hero-portable-complete-body.gltf'),near=load('./horse-portable-near.gltf'),mid=load('./horse-portable-mid.gltf');
function make(d){const b=bytes(d),legs=createHorseTerrainSolver(d).legs;return createHorseDynamicContact(d,b,createHorseTrunkSolver(legs),createMountedPilot(d,b,hero),legs);}
const A=make(near),B=make(mid),names=['Walk','Trot','Canter','Gallop'],results=[];
let lodError=0,totalSelectedFrames=0,maxSelectedPenetration=0,maxSelectedRootStep=0,maxSelectedFootStep=0;
for(const slope of [0,.17632698,-.17632698,.36397023]){
 const q={slope,cases:0,baselineAdmitted:0,selectedAdmitted:0,accepted:0,rejected:0,nominalSlip:0,nominalBaselineSlip:0,baselineSlip:0,correctedSlip:0,lockedIntervals:0,maxPenetration:0,maxBaselinePenetration:0};
 for(let j=0;j<3;j++)for(const [from,to] of [[names[j],names[j+1]],[names[j+1],names[j]]])for(let p=0;p<4;p++){
  const {baseline,best}=A.select({from,to,phase:p/4,slopeX:slope}),m=baseline.metrics;q.cases++;q.baselineAdmitted+=Number(baseline.admissible);q.selectedAdmitted+=Number(!!best);
  for(const key of ['accepted','rejected','nominalSlip','nominalBaselineSlip','baselineSlip','correctedSlip','lockedIntervals'])q[key]+=m[key];
  q.maxPenetration=Math.max(q.maxPenetration,m.correctedPenetration);q.maxBaselinePenetration=Math.max(q.maxBaselinePenetration,m.baselinePenetration);
  assert.ok(m.correctedPenetration<=.005&&m.maxTargetError<1e-8&&m.correctedSlip<1e-8);
  if(best){const n=best.metrics,other=B.replay(best.request);assert.ok(best.admissible&&other.admissible&&n.rejected===0);totalSelectedFrames+=n.frames;maxSelectedPenetration=Math.max(maxSelectedPenetration,n.correctedPenetration);maxSelectedRootStep=Math.max(maxSelectedRootStep,n.maxRootStep);maxSelectedFootStep=Math.max(maxSelectedFootStep,n.maxFootStep);
   for(let i=0;i<best.frames.length;i++){const a=best.frames[i],b=other.frames[i];for(const id of ['FL','FR','HL','HR']){const x=a.meta[id].corrected,y=b.meta[id].corrected;lodError=Math.max(lodError,Math.hypot(...x.map((v,k)=>v-y[k])));}}
  }
 }
 assert.ok(q.selectedAdmitted>=q.baselineAdmitted&&q.nominalSlip<q.nominalBaselineSlip);results.push(q);
}
assert.ok(lodError<1e-8&&maxSelectedPenetration<=.005);
assert.throws(()=>A.replay({from:'Walk',to:'Trot',phase:0,slopeX:1}));
assert.throws(()=>A.replay({from:'Walk',to:'Trot',phase:0,entryRamp:-1}));
console.log(JSON.stringify({results,lodError,totalSelectedFrames,maxSelectedPenetration,maxSelectedRootStep,maxSelectedFootStep},null,2));

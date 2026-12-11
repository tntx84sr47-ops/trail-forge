// node data/art-manifest/horse-predictive-terrain-audit.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMountedPilot} from './rider-portable.mjs';
import {createHorseTerrainSolver} from './horse-terrain-contact.mjs';
import {createHorseTrunkSolver} from './horse-trunk-contact.mjs';
import {createHorseDynamicContact} from './horse-dynamic-contact.mjs';
import {createBalancedRiderReplay} from './rider-balanced-replay.mjs';
const load=n=>JSON.parse(readFileSync(new URL(n,import.meta.url),'utf8'));
const bytes=d=>Buffer.from(d.buffers[0].uri.split(',')[1],'base64');
const hero=load('./hero-portable-complete-body.gltf'),near=load('./horse-portable-near.gltf'),mid=load('./horse-portable-mid.gltf');
function make(d){const b=bytes(d),legs=createHorseTerrainSolver(d).legs,p=createMountedPilot(d,b,hero);return {d:createHorseDynamicContact(d,b,createHorseTrunkSolver(legs),p,legs),r:createBalancedRiderReplay(p,d)};}
const A=make(near),B=make(mid),names=['Walk','Trot','Canter','Gallop'],eps=1e-8,dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const baseVariants=[{}, {terrainRelative:true}, {terrainRelative:true,strideScale:.65}, {terrainRelative:true,strideScale:.65,lookahead:.12}];
const stats={groups:[],selectedFrames:0,blocked:0,maxPenetration:0,maxFoot:0,maxHand:0,maxLOD:0,maxRootStep:0,maxHoofStep:0};
for(const slopeX of [.36397023,-.36397023]){
 const variants=[...baseVariants,{terrainRelative:true,strideScale:.65,descentBias:.09}];
 const group={slopeX,cases:0,variants:variants.map(()=>({admitted:0,rejectedFrames:0,nominalSlip:0,nominalBaselineSlip:0})),selected:0,fullSpeedSelected:0,reducedSpeedSelected:0};
 for(let j=0;j<3;j++)for(const [from,to] of [[names[j],names[j+1]],[names[j+1],names[j]]])for(let k=0;k<4;k++){
  const req={from,to,phase:k/4,slopeX};group.cases++;
  const runs=variants.map((v,i)=>{const x=A.d.replay({...req,...v}),m=x.metrics,s=group.variants[i];s.admitted+=+x.admissible;s.rejectedFrames+=m.rejected;s.nominalSlip+=m.nominalSlip;s.nominalBaselineSlip+=m.nominalBaselineSlip;return x;});
  // Prefer original-speed candidate; only then allow reduced speed.
  let best=runs[1].admissible?runs[1]:null;
  for(let p=1;!best&&p<6;p++){const v=A.d.replay({...req,...variants[1],destinationPhase:req.phase+p/6});if(v.admissible)best=v;}
  if(!best){const vIndex=slopeX<0?4:3;best=runs[vIndex].admissible?runs[vIndex]:null;for(let p=1;!best&&p<6;p++){const v=A.d.replay({...req,...variants[vIndex],destinationPhase:req.phase+p/6});if(v.admissible)best=v;}}
  if(!best){stats.blocked++;continue;}
  // Rider constraints are also a gate: a valid horse alone is insufficient.
  const other=B.d.replay(best.request);assert.ok(other.admissible&&best.metrics.rejected===0&&best.metrics.correctedPenetration<=.005);
  let fail=false,local={foot:0,hand:0,lod:0};
  for(let i=0;i<best.frames.length;i++){try{const p=A.r.frame(best,i),q=B.r.frame(other,i);assert.ok(Math.abs(p.referenceAcceleration-q.referenceAcceleration)<eps);for(let k=0;k<2;k++){const a=p.pose.contacts[k],b=q.pose.contacts[k];local.foot=Math.max(local.foot,dist(a.foot,a.stirrup));local.hand=Math.max(local.hand,dist(a.hand,a.grip));local.lod=Math.max(local.lod,dist(a.foot,b.foot),dist(a.hand,b.hand));}}catch(e){fail=true;break;}}
  if(fail){stats.blocked++;continue;}
  group.selected++;if(best.request.strideScale===1)group.fullSpeedSelected++;else group.reducedSpeedSelected++;
  stats.selectedFrames+=best.frames.length;stats.maxPenetration=Math.max(stats.maxPenetration,best.metrics.correctedPenetration);stats.maxFoot=Math.max(stats.maxFoot,local.foot);stats.maxHand=Math.max(stats.maxHand,local.hand);stats.maxLOD=Math.max(stats.maxLOD,local.lod);stats.maxRootStep=Math.max(stats.maxRootStep,best.metrics.maxRootStep);stats.maxHoofStep=Math.max(stats.maxHoofStep,best.metrics.maxFootStep);
 }
 stats.groups.push(group);
}
assert.ok(Math.max(stats.maxFoot,stats.maxHand,stats.maxLOD)<eps&&stats.selectedFrames>0);
assert.throws(()=>A.d.replay({from:'Walk',to:'Trot',phase:0,strideScale:.65}));assert.throws(()=>A.d.replay({from:'Walk',to:'Trot',phase:0,terrainRelative:true,lookahead:.3}));
console.log(JSON.stringify(stats,null,2));

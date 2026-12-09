// node data/art-manifest/rider-balanced-audit.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMountedPilot} from './rider-portable.mjs';
import {createHorseTerrainSolver} from './horse-terrain-contact.mjs';
import {createHorseTrunkSolver} from './horse-trunk-contact.mjs';
import {createHorseDynamicContact} from './horse-dynamic-contact.mjs';
import {createBalancedRiderReplay} from './rider-balanced-replay.mjs';
import {buildMountedTack} from './rider-portable-tack.mjs';
const load=n=>JSON.parse(readFileSync(new URL(n,import.meta.url),'utf8'));
const bytes=d=>Buffer.from(d.buffers[0].uri.split(',')[1],'base64');
const hero=load('./hero-portable-complete-body.gltf'),near=load('./horse-portable-near.gltf'),mid=load('./horse-portable-mid.gltf'),catalog=load('../horse-gear.json');
function make(d){const b=bytes(d),legs=createHorseTerrainSolver(d).legs,p=createMountedPilot(d,b,hero);return {p,d:createHorseDynamicContact(d,b,createHorseTrunkSolver(legs),p,legs),r:createBalancedRiderReplay(p,d)};}
const A=make(near),B=make(mid),names=['Walk','Trot','Canter','Gallop'],rates={Walk:1.12,Trot:1.62,Canter:1.75,Gallop:2.05},eps=1e-8;
const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dist=(a,b)=>Math.hypot(...sub(a,b)),inv=q=>[-q[0],-q[1],-q[2],q[3]],rot=(q,v)=>{const u=q.slice(0,3),t=mul(cross(u,v),2);return add(v,add(mul(t,q[3]),cross(u,t)));},angle=(a,b)=>2*Math.acos(Math.min(1,Math.abs(dot(a,b))))*180/Math.PI;
const stats={cases:0,frames:0,staleFoot:0,staleHand:0,foot:0,hand:0,lod:0,rigidAngle:0,stableAngle:0,accelLean:0,maxSaddleGeometryError:0,maxNormalError:0,meshChecks:0,maxReinError:0,blocked:0};
function meshAudit(old,p){
 for(const detail of ['near','mid'])for(const set of ['work','trail','parade']){
  const worn=Object.fromEntries(catalog.gear.filter(x=>x.set===set).map(x=>[x.slot,{id:x.id,cond:100,max:100}])),opts={adult:true,tamed:true,detail},m=buildMountedTack(p,catalog,worn,opts),o=buildMountedTack(old,catalog,worn,opts);
  for(const b of m){const a=o.find(x=>x.key===b.key);assert.ok(a&&a.positions.length===b.positions.length&&a.indices.length===b.indices.length&&b.positions.every(Number.isFinite));assert.ok(b.indices.every(i=>Number.isInteger(i)&&i>=0&&i<b.positions.length/3));for(let i=0;i<b.normals.length;i+=3){const n=b.normals.slice(i,i+3);stats.maxNormalError=Math.max(stats.maxNormalError,Math.abs(Math.hypot(...n)-1));if(b.slot==='saddle'){const local=rot(inv(old.saddleQ),sub(a.positions.slice(i,i+3),old.saddle)),expected=add(p.saddle,rot(p.saddleQ,local));stats.maxSaddleGeometryError=Math.max(stats.maxSaddleGeometryError,dist(expected,b.positions.slice(i,i+3)));}}
   for(let i=0;i<b.indices.length;i+=3){const [a,c,d]=b.indices.slice(i,i+3).map(j=>b.positions.slice(j*3,j*3+3));assert.ok(Math.hypot(...cross(sub(c,a),sub(d,a)))>1e-10);}
  }
  stats.meshChecks++;
 }
}
for(const slope of [0,.17632698,-.17632698,.36397023])for(let j=0;j<3;j++)for(const [from,to] of [[names[j],names[j+1]],[names[j+1],names[j]]])for(let phase=0;phase<4;phase++){
 const {baseline,best}=A.d.select({from,to,phase:phase/4,slopeX:slope});if(!best){stats.blocked++;assert.throws(()=>A.r.frame(baseline,0));continue;}stats.cases++;
 const other=B.d.replay(best.request);assert.ok(other.admissible);
 for(let i=0;i<best.frames.length;i++){
  const f=best.frames[i],x=f.time/best.request.duration,u=x*x*(3-2*x),a=best.request.phase+f.time*rates[from],b=best.request.destinationPhase+f.time*rates[to];
  const old=A.p.pose(from,a,to,u,b),rigid=A.p.poseOnHorse(f.corrected,from,a,to,u,b),stable=A.r.frame(best,i,{useReferenceAcceleration:false}).pose,p=A.r.frame(best,i).pose,m=B.r.frame(other,i).pose;stats.frames++;
  stats.rigidAngle=Math.max(stats.rigidAngle,angle(old.coreQ,rigid.coreQ));stats.stableAngle=Math.max(stats.stableAngle,angle(old.coreQ,stable.coreQ));stats.accelLean=Math.max(stats.accelLean,angle(stable.coreQ,p.coreQ));
  for(let k=0;k<2;k++){const c=p.contacts[k],d=m.contacts[k];stats.staleFoot=Math.max(stats.staleFoot,dist(old.contacts[k].foot,c.stirrup));stats.staleHand=Math.max(stats.staleHand,dist(old.contacts[k].hand,c.grip));stats.foot=Math.max(stats.foot,dist(c.foot,c.stirrup));stats.hand=Math.max(stats.hand,dist(c.hand,c.grip));stats.lod=Math.max(stats.lod,dist(c.foot,d.foot),dist(c.hand,d.hand),dist(c.bit,d.bit));stats.maxReinError=Math.max(stats.maxReinError,dist(c.rein[0],c.hand),dist(c.rein.at(-1),c.bit));assert.ok(c.rein.flat().every(Number.isFinite));}
  for(const n of p.heroPose)assert.ok(n.t.every(Number.isFinite)&&Math.abs(Math.hypot(...n.q)-1)<eps);
  if(i===0||i===27||i===54)meshAudit(old,p);
 }
}
assert.ok(Math.max(stats.foot,stats.hand,stats.lod,stats.maxReinError,stats.maxSaddleGeometryError,stats.maxNormalError)<eps);
assert.ok(stats.stableAngle<stats.rigidAngle*.36&&stats.accelLean<4.42&&stats.frames>0);
assert.throws(()=>A.p.poseOnHorse([], 'Walk',0));assert.throws(()=>A.r.frame(null,0));assert.throws(()=>A.p.poseOnHorse(A.p.pose('Idle',0).horsePose,'Idle',0,'Idle',0,0,{stabilization:2}));
console.log(JSON.stringify(stats,null,2));

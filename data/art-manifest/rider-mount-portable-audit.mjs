// Run: node data/art-manifest/rider-mount-portable-audit.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMountedPilot} from './rider-portable.mjs';
import {createMountSequence} from './rider-mount-portable.mjs';
import {createTransitionPlanner} from './horse-transition-portable.mjs';
const load=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'));
const bytes=d=>Buffer.from(d.buffers[0].uri.split(',')[1],'base64');
const hero=load('./hero-portable-complete-body.gltf'),near=load('./horse-portable-near.gltf'),mid=load('./horse-portable-mid.gltf');
const A=createMountedPilot(near,bytes(near),hero),B=createMountedPilot(mid,bytes(mid),hero);
const MA=createMountSequence(A,hero),MB=createMountSequence(B,hero);
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),eps=1e-8;
function poseError(a,b){let e=0;for(let i=0;i<a.length;i++)e=Math.max(e,dist(a[i].t,b[i].t),Math.min(dist(a[i].q,b[i].q),dist(a[i].q,b[i].q.map(x=>-x))));return e;}
const mount={samples:0,foot:0,hand:0,reversal:0,lod:0,join:0,groundDrift:0,stirrupDrift:0,maxPelvisStep:0};
let prev;
for(let i=0;i<=336;i++){
 const p=MA.sample('mount',i/336),q=MA.sample('dismount',1-i/336),m=MB.sample('mount',i/336);mount.samples++;
 mount.reversal=Math.max(mount.reversal,poseError(p.heroPose,q.heroPose));mount.lod=Math.max(mount.lod,poseError(p.heroPose,m.heroPose));if(prev)mount.maxPelvisStep=Math.max(mount.maxPelvisStep,dist(p.origin,prev.origin));
 for(let k=0;k<2;k++){const c=p.contacts[k];mount.foot=Math.max(mount.foot,dist(c.foot,c.footTarget));mount.hand=Math.max(mount.hand,dist(c.hand,c.handTarget));if(c.ground)assert.ok(Math.abs(c.foot[1]-.001)<eps);if(prev&&c.ground&&prev.contacts[k].ground)mount.groundDrift=Math.max(mount.groundDrift,dist(c.foot,prev.contacts[k].foot));if(prev&&c.stirrup&&prev.contacts[k].stirrup)mount.stirrupDrift=Math.max(mount.stirrupDrift,dist(c.foot,prev.contacts[k].foot));}
 for(const n of [...p.heroPose,...p.horsePose]){assert.ok(n.t.every(Number.isFinite));assert.ok(Math.abs(Math.hypot(...n.q)-1)<eps);}
 assert.ok(poseError(p.horsePose,MA.stationary.horsePose)<eps);prev=p;
}
mount.join=poseError(MA.sample('mount',1).heroPose,MA.stationary.heroPose);
assert.ok(Math.max(mount.foot,mount.hand,mount.reversal,mount.lod,mount.join,mount.groundDrift,mount.stirrupDrift)<eps);
assert.throws(()=>MA.sample('mount',-1));assert.throws(()=>MA.sample('bad',0));
const transition={cases:0,improved:0,scoreBefore:0,scoreAfter:0,slipBefore:0,slipAfter:0,maxPenetrationBefore:0,maxPenetration:0,minimumCoverageRatio:1};
const names=['Walk','Trot','Canter','Gallop'],P=createTransitionPlanner(A,near);
for(let j=0;j<3;j++)for(const [a,b] of [[names[j],names[j+1]],[names[j+1],names[j]]])for(let k=0;k<4;k++){
 const {baseline:x,best:y}=P.choose(a,b,k/4);transition.cases++;
 transition.improved+=y.score<x.score-1e-9?1:0;transition.scoreBefore+=x.score;transition.scoreAfter+=y.score;transition.slipBefore+=x.slip;transition.slipAfter+=y.slip;
 transition.maxPenetrationBefore=Math.max(transition.maxPenetrationBefore,x.penetration);transition.maxPenetration=Math.max(transition.maxPenetration,y.penetration);transition.minimumCoverageRatio=Math.min(transition.minimumCoverageRatio,y.contactSamples/Math.max(1,x.contactSamples));
 assert.ok(y.score<=x.score+eps&&y.slip<=x.slip+eps&&y.penetration<=x.penetration+eps&&y.contactSamples>=Math.ceil(x.contactSamples*.85));
}
assert.ok(transition.slipAfter<transition.slipBefore);
console.log(JSON.stringify({mount,transition},null,2));

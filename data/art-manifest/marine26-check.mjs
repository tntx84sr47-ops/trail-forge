import assert from 'node:assert/strict';
import {buildMarine,buildOar} from './marine16-geometry.mjs';
import {marineOarPose} from './marine16-oar.mjs';
import {marine24Hardware} from './marine24-hardware.mjs';
import {marine25Bearing} from './marine25-bearing.mjs';
import {marine25Prepare,marine25Envelope} from './marine25-envelope.mjs';
import {marine26Transform,marine26TriangleHit,marine26Prepare,marine26Exact} from './marine26-exact.mjs';
import {marine26Lift,marine26LiftedBody,marine26LiftedPose} from './marine26-lift.mjs';
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m)},dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const a=[[0,0,0],[1,0,0],[0,1,0]];
for(const [b,expected] of [[[[.2,.2,-1],[.2,.2,1],[.5,.2,0]],true],[[[2,0,0],[3,0,0],[2,1,0]],false],[[[.1,.1,0],[.3,.1,0],[.1,.3,0]],true],[[[0,0,.01],[1,0,.01],[0,1,.01]],false],[[[1,0,0],[2,0,0],[1,1,0]],true]]){check(marine26TriangleHit(a,b)===expected,'known intersection');check(marine26TriangleHit(b,a)===expected,'symmetric');}
const stats=[];let pairs=0,frames=0;
for(const kind of ['rowboat','ferry'])for(const lod of ['near','mid']){
 const body=marine24Hardware(buildMarine(kind,lod)),b=marine26Prepare(body),e=marine25Prepare(body),lifted=marine26Prepare(marine26LiftedBody(kind,lod));
 for(const collar of [false,true]){
 const o=marine26Prepare(collar?marine25Bearing(buildOar('mid')):buildOar('mid'));let clear=0,env=0,miss=0,tags={};
 for(const side of [-1,1])for(const effort of [0,.5,1])for(let i=0;i<=60;i++){
 const p=marineOarPose({kind,side,effort,phase:i/60});check(dist(marine26Transform([0,-1,0],p.direction),p.direction)<1e-8,'rotation axis');
 const q=marine26Exact(b,o,p),v=marine25Envelope(e,p,{bearing:collar});frames++;pairs+=q.pairs;clear+=+q.ok;env+=+v.ok;miss+=+(v.ok&&!q.ok);check(!v.ok||q.ok,'no sampled envelope miss');for(const t of q.tags)tags[t]=(tags[t]??0)+1;
 }
 check(clear===(kind==='rowboat'?(collar?257:350):278),'exact regression');stats.push({kind,lod,collar,clear,env,miss,tags});
 if(collar){let accepted=0,bladeMin=Infinity,bladeMax=-Infinity;for(const side of [-1,1])for(const effort of [0,.25,.5,.75,1])for(let i=0;i<=120;i++){const args={kind,side,effort,phase:i/120},p=marine26LiftedPose(args),old=marineOarPose(args);check(dist(p.direction,old.direction)<1e-12&&Math.abs(p.grip[1]-old.grip[1]-marine26Lift[kind])<1e-9,'pose consistency');check(Math.abs(dist(p.pivot,p.blade)-1.4)<1e-8,'shaft length');const q=marine26Exact(lifted,o,p,{stopAfter:1});check(q.ok,'lifted sampled surfaces clear');accepted+=+q.ok;if(effort===1){bladeMin=Math.min(bladeMin,p.blade[1]);bladeMax=Math.max(bladeMax,p.blade[1]);}}stats.push({kind,lod,lift:marine26Lift[kind],accepted,bladeMin,bladeMax});}
 }
}
console.log('MARINE-26 PASS',checks,{frames,pairs,stats});

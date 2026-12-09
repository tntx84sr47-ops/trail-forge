import assert from 'node:assert/strict';
import {buildOar} from './marine16-geometry.mjs';
import {marineOarPose} from './marine16-oar.mjs';
import {marine26Prepare,marine26Exact,marine26Transform} from './marine26-exact.mjs';
import {marine27SupportedBody} from './marine27-support.mjs';
import {marine27OarPair} from './marine27-audit.mjs';
import {marine27ShortOar,marine27ShortPose} from './marine27-short-oar.mjs';
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m)},dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const old=buildOar('mid'),mesh=marine27ShortOar('rowboat'),o=marine26Prepare(mesh),stats=[];
check(mesh.positions.length/9===180,'same collar triangle count');
for(let i=0;i<old.positions.length;i+=3)if(old.positions[i+1]<=0)check(mesh.positions.slice(i,i+3).every((x,j)=>x===old.positions[i+j]),'outboard geometry exact');
let pairClear=0,maxDelta=0;
for(const effort of [0,.25,.5,.75,1])for(let i=0;i<=240;i++){
 const a={kind:'rowboat',side:-1,effort,phase:i/240},l=marine27ShortPose(a),r=marine27ShortPose({...a,side:1}),p=marineOarPose(a);
 check(marine27OarPair(o,l,r).ok,'short pair clear');pairClear++;
 check(dist(marine26Transform(mesh.sockets.grip,l.direction).map((x,j)=>x+l.pivot[j]),l.grip)<1e-8,'grip socket matches transform');
 check(Math.abs(l.blade[1]-p.blade[1])<1e-8,'original tip depth');maxDelta=Math.max(maxDelta,dist(l.grip,p.grip));
}
for(const lod of ['near','mid']){const b=marine26Prepare(marine27SupportedBody('rowboat',lod));let clear=0;for(const side of [-1,1])for(const effort of [0,.25,.5,.75,1])for(let i=0;i<=240;i++){check(marine26Exact(b,o,marine27ShortPose({kind:'rowboat',side,effort,phase:i/240}),{stopAfter:1}).ok,'short oar and supported body');clear++;}stats.push({lod,clear});}
console.log('MARINE-27 SHORT PASS',checks,{pairClear,maxDelta,stats});

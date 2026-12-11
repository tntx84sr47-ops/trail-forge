import assert from 'node:assert/strict';
import {buildOar} from './marine16-geometry.mjs';
import {marineOarPose} from './marine16-oar.mjs';
import {marine25Bearing} from './marine25-bearing.mjs';
import {marine26Prepare,marine26Exact} from './marine26-exact.mjs';
import {marine26LiftedPose} from './marine26-lift.mjs';
import {marine27SupportedBody} from './marine27-support.mjs';
import {marine27Pose} from './marine27-pose.mjs';
import {marine27MountContacts,marine27OarPair,marine27BladeWet} from './marine27-audit.mjs';
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m)},dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])),stats=[];
const oar=marine26Prepare(marine25Bearing(buildOar('mid')));
for(const kind of ['rowboat','ferry']){
 let gripMin=Infinity,gripMax=-Infinity,wet=[0,0,0],drive=0,recovery=[0,0,0],rec=0,pairClear=0,oldPairClear=0,first=null;
 for(const effort of [0,.25,.5,.75,1])for(let i=0;i<=240;i++){
 const a={kind,effort,phase:i/240,side:-1},b={...a,side:1},l=marine27Pose(a,1),r=marine27Pose(b,1),old=marineOarPose(a);
 const pair=marine27OarPair(oar,l,r),oldPair=marine27OarPair(oar,old,marineOarPose(b));pairClear+=+pair.ok;oldPairClear+=+oldPair.ok;
 if(!pair.ok&&!first)first={effort,phase:i/240,contact:pair.contacts[0]};
 check(pair.ok===(pair.contacts.length===0),'pair diagnostic consistency');
 check(Math.abs(l.blade[1]-old.blade[1])<1e-9&&Math.abs(l.blade[2]-old.blade[2])<1e-9,'original blade tip height and longitudinal sweep');
 check(Math.abs(dist(l.pivot,l.blade)-1.4)<1e-8&&Math.abs(dist(l.pivot,l.grip)-.69)<1e-8,'lever');
 const delta=l.grip[1]-old.grip[1];gripMin=Math.min(gripMin,delta);gripMax=Math.max(gripMax,delta);
 if(effort===1){const fractions=[old,marine26LiftedPose(a),l].map(p=>marine27BladeWet(oar,p).fraction);for(const f of fractions)check(f>=-1e-9&&f<=1+1e-9,'wet fraction');
 if(old.drive){drive++;for(let j=0;j<3;j++)wet[j]+=fractions[j];}else{rec++;for(let j=0;j<3;j++)recovery[j]+=fractions[j];}}
 }
 for(const lod of ['near','mid']){
 const mesh=marine27SupportedBody(kind,lod),body=marine26Prepare(mesh),mounts=marine27MountContacts(mesh);check(mounts.length===2&&mounts.every(m=>m.ok),'both mount interfaces');let clear=0,pairs=0;
 for(const side of [-1,1])for(const effort of [0,.25,.5,.75,1])for(let i=0;i<=240;i++){const p=marine27Pose({kind,side,effort,phase:i/240},1),q=marine26Exact(body,oar,p,{stopAfter:1});check(q.ok,'supported exact stroke');clear+=+q.ok;pairs+=q.pairs;}
 stats.push({kind,lod,clear,pairs,mounts,triangles:mesh.positions.length/9});}
 check(kind==='rowboat'?pairClear<1205:pairClear===1205,'retain pair blocker');
 stats.push({kind,pairClear,oldPairClear,first,gripMin,gripMax,driveWet:wet.map(x=>x/drive),recoveryWet:recovery.map(x=>x/rec)});
}
console.log('MARINE-27 PASS',checks,stats);

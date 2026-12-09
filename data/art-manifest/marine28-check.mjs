import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMarine28Pilot} from './marine28-contact.mjs';
import {marine28Sample,marine28Angles} from './marine28-review.mjs';
const doc=JSON.parse(readFileSync(process.argv[2],'utf8'));
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m)},dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])),pilot=createMarine28Pilot(doc),stats=[];
for(const kind of ['rowboat','ferry']){
 let accepted=0,oldAccepted=0,error=0,minEl=180,maxEl=0,minK=180,maxK=0,maxStep=0;
 for(const effort of [0,.25,.5,.75,1]){let previous=null,first=null;
 for(let i=0;i<=240;i++){const q=marine28Sample(pilot,kind,i/240,effort);oldAccepted+=+pilot.sample(kind,i/240,effort).ok;check(q.ok,'reachable');accepted++;
 for(const c of q.contacts){error=Math.max(error,dist(c.hand,c.grip),dist(c.foot,c.footTarget));check(dist(c.hand,c.grip)<1e-8&&dist(c.foot,c.footTarget)<1e-8,'point contact');}
 for(const a of marine28Angles(pilot,q)){check(a.elbow>=30&&a.elbow<=176&&a.knee>=75&&a.knee<=100,'coarse interior-angle review band');minEl=Math.min(minEl,a.elbow);maxEl=Math.max(maxEl,a.elbow);minK=Math.min(minK,a.knee);maxK=Math.max(maxK,a.knee);}
 for(let j=0;j<q.pose.length;j++){check(Math.abs(Math.hypot(...q.pose[j].q)-1)<1e-8,'unit quaternion');if(previous){const dot=Math.abs(q.pose[j].q.reduce((s,v,k)=>s+v*previous.pose[j].q[k],0));maxStep=Math.max(maxStep,2*Math.acos(Math.min(1,dot))*180/Math.PI);}}
 if(!first)first=q;previous=q;
 }
 check(JSON.stringify(first.pose)===JSON.stringify(previous.pose),'cycle closure');
 }
 stats.push({kind,accepted,oldAccepted,error,minEl,maxEl,minK,maxK,maxStep});
}
console.log('MARINE-28 PASS',checks,stats);

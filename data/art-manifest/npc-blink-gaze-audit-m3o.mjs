// node data/art-manifest/npc-blink-gaze-audit-m3o.mjs [--strict]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readMesh} from './npc-eye-surface-m3l.mjs';
import {eyeVisibility} from './npc-eye-visibility-m3n.mjs';
import {gazeAudit,gazeEye,cameraView} from './npc-gaze-replay-m3o.mjs';
import {blinkWeight,blinkPair,timingMetrics} from './npc-blink-timing-m3o.mjs';
import {replayBlinkGaze} from './npc-blink-gaze-transition-m3o.mjs';
import {lidTopology,articulateLids} from './npc-lid-articulation-m3n.mjs';
import {restoreLidArea} from './npc-lid-area-restore-m3n.mjs';
import {repairFaceMorph} from './npc-facial-repair.mjs';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8'));
const original=readMesh(read('./hero-portable-head.gltf'),0),base=readMesh(read('./hero-portable-head-repaired.gltf'),0),e=read('./hero-portable-eyes.gltf'),eyes=e.nodes.map(n=>({eye:readMesh(e,n.mesh,n.translation),pivot:n.translation})),top=lidTopology(original),study=restoreLidArea(original,articulateLids(original,base,top),top,repairFaceMorph);
let maxRadiusError=0;for(const {eye,pivot} of eyes){const q=gazeEye(eye,pivot,20,-12);for(let i=0;i<eye.p.length;i+=3){const radius=p=>Math.hypot(...p.slice(i,i+3).map((x,j)=>x-pivot[j]));maxRadiusError=Math.max(maxRadiusError,Math.abs(radius(q.p)-radius(eye.p)));}}
assert.ok(maxRadiusError<1e-12);
const linear=timingMetrics(t=>blinkWeight(t,{linear:true})),smooth=timingMetrics(t=>blinkWeight(t));
assert.ok(smooth.peakAcceleration<linear.peakAcceleration&&smooth.peakJerk<linear.peakJerk);
for(let i=0;i<=320;i++)assert.ok(blinkPair(i/1000).every(x=>x>=0&&x<=1));
const summary=rows=>{const closed=rows.filter(x=>x.w===1);return {rows:rows.length,closed:closed.length,leaks:closed.filter(x=>x.visible>0).length,maxLeak:Math.max(...closed.map(x=>x.fraction))};};
const staticResults=[['source',original],['M3k',base],['M3n',study]].map(([id,h])=>({id,...summary(gazeAudit(h,eyes,eyeVisibility))}));
const movingResults=[];for(const [id,h] of [['M3k',base],['M3n',study]])for(const linear of [true,false]){let n=0,max=0,closed=0,leaks=0;for(let i=0;i<=40;i++){const {weights,gaze}=replayBlinkGaze(i*.008,blinkPair,{linear});for(const {eye,pivot} of eyes){const q=cameraView(h,gazeEye(eye,pivot,...gaze),0,-15),v=eyeVisibility(q.head,q.eye,weights);n++;if(weights[0]===1&&weights[1]===1){closed++;leaks+=+(v.visible>0);max=Math.max(max,v.fraction);}}}movingResults.push({id,linear,n,closed,leaks,max});}
const strictPass=staticResults.every(x=>x.leaks===0)&&movingResults.every(x=>x.leaks===0);
console.log(JSON.stringify({maxRadiusError,timing:{linear,smooth},staticResults,movingResults,strictPass},null,2));
if(process.argv.includes('--strict')&&!strictPass)process.exitCode=1;

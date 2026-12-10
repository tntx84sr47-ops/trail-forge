import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateRig,buildMatrix,matrixSVG} from './material-calibration-matrix.mjs';
const rig=JSON.parse(readFileSync(new URL('../../../../data/art/native/m37-calibration-v1.json',import.meta.url),'utf8'));
const spec=JSON.parse(readFileSync(new URL('../../../../data/art/cinematic-lighting-v1.json',import.meta.url),'utf8'));
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m);};
check(validateRig(rig,spec).length===0,'valid rig');
for(const bad of [{...rig,schema:0},{...rig,patches:rig.patches.slice(1)},{...rig,patches:rig.patches.map((p,i)=>i===1?rig.patches[0]:p)},{...rig,conditions:rig.conditions.map((p,i)=>i===0?{...p,weather:'missing'}:p)}])check(validateRig(bad,spec).length>0,'invalid manifest');
const rows=buildMatrix(rig,spec),same=buildMatrix(rig,spec);
check(JSON.stringify(rows)===JSON.stringify(same),'deterministic');
let samples=0,changed=0,referenceBlack=0,candidateBlack=0,referenceClip=0,candidateClip=0;
for(const row of rows){
 check(row.patches.length===12,'all patches');
 for(const patch of row.patches){
  check(patch.samples.length===45,'common probe samples');
  for(const s of patch.samples){
   samples++;check(s.scene.every(x=>Number.isFinite(x)&&x>=0),'finite HDR');
   for(const k of ['reference','candidate'])check(s[k].every(x=>Number.isInteger(x)&&x>=0&&x<=255),'valid SDR');
   if(s.reference.some((x,i)=>x!==s.candidate[i]))changed++;
   if(Math.max(...s.reference)<=5)referenceBlack++;
   if(Math.max(...s.candidate)<=5)candidateBlack++;
   if(s.reference.includes(255))referenceClip++;
   if(s.candidate.includes(255))candidateClip++;
  }
 }
}
check(samples===4320,'full factorial');
const svg=matrixSVG(rows);check(!/NaN|Infinity/.test(svg)&&svg.includes('Not native captures'),'valid labeled evidence');
console.log(JSON.stringify({suite:'M37 calibration matrix',checks,status:'PASS',conditions:rows.length,samples,changed,referenceBlack,candidateBlack,referenceClip,candidateClip}));

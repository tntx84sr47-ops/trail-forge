import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildMatrix} from './material-calibration-matrix.mjs';
import {mapDisplay,luma,referenceCurve} from './display-tone-reference.mjs';
import {shadowToeGain,mapShadowToe,compareShadowToe} from './shadow-toe-study.mjs';
const rig=JSON.parse(readFileSync(new URL('../../../../data/art/native/m37-calibration-v1.json',import.meta.url),'utf8'));
const spec=JSON.parse(readFileSync(new URL('../../../../data/art/cinematic-lighting-v1.json',import.meta.url),'utf8'));
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++;};
const anchor=referenceCurve(.18);
ok(shadowToeGain(0)===.5,'black gain');ok(shadowToeGain(anchor)===1,'anchor');ok(shadowToeGain(1)===1,'highlights');ok(mapShadowToe([0,0,0]).every(x=>x===0),'black');
for(const bad of [-1,NaN,Infinity,2]){let rejected=false;try{shadowToeGain(bad);}catch{rejected=true;}ok(rejected,'bad luminance');}
let prev=-1;
for(let i=0;i<=4096;i++){
 const y=i/4096,g=shadowToeGain(y),out=y*g;
 ok(g>=.5&&g<=1,'bounded gain');ok(out>=prev-1e-14,'monotone');prev=out;
}
for(const ev of [-.65,0,.65])for(const color of [[1,1,1],[1,.2,.05],[.05,.15,.5],[0,.001,0],[.003,.008,.002],[100,5,65504]])for(const scale of [.001,.01,.1,1]){
 const rgb=color.map(x=>x*scale),p=mapDisplay(rgb,ev),q=mapShadowToe(rgb,ev);
 ok(q.every((x,i)=>x>=0&&x<=p[i]+1e-14),'no boost at fixed EV');
 const y=luma(p);
 if(y>=anchor)ok(q.every((x,i)=>x===p[i]),'unchanged above anchor');
 if(y>0)ok(q.every((x,i)=>Math.abs(x*y-p[i]*luma(q))<1e-12),'same chromatic direction');
}
const rows=compareShadowToe(buildMatrix(rig,spec));ok(rows.length===8,'conditions');
for(const r of rows){
 ok(r.status==='MATCHED','gray matched on authored matrix');ok(Math.abs(r.residual)<1e-9,'residual');ok(r.ev>=-.65&&r.ev<=.65,'exposure limit');
 ok(r.patches.length===12,'patches');ok(!r.visualAccepted&&!r.deviceAccepted,'no acceptance');
 for(const p of r.patches)for(const k of ['referenceMedianRGB','toeMedianRGB'])ok(p[k].every(x=>Number.isInteger(x)&&x>=0&&x<=255),'RGB bounds');
}
const summary=rows.map(r=>({condition:r.condition,ev:r.ev,residual:r.residual,referenceBlack:Math.round(r.reference.nearBlackFraction*r.reference.samples),toeBlack:Math.round(r.toe.nearBlackFraction*r.toe.samples),referenceClip:Math.round(r.reference.channelClipFraction*r.reference.samples),toeClip:Math.round(r.toe.channelClipFraction*r.toe.samples),patches:r.patches.filter(p=>['skin-light','skin-dark','leather','linen'].includes(p.id))}));
console.log(JSON.stringify({suite:'M37 shadow toe',checks,summary,visualAccepted:false,deviceAccepted:false}));

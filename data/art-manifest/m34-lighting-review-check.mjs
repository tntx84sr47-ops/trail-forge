/** node data/art-manifest/m34-lighting-review-check.mjs */
import assert from 'node:assert/strict';
import {SURFACES,bakeMaterial} from './m34-portable-pbr.mjs';
import {REVIEW_LIGHTS,shadeMaterial,reviewSwatch} from './m34-lighting-review.mjs';
let checks=0;const ck=(v,m)=>{assert.ok(v,m);checks++};
for(const id of Object.keys(SURFACES))for(const condition of [1,.5,.25]){
 const maps=bakeMaterial(id,128,4,42,condition),colors=[];
 for(const l of Object.values(REVIEW_LIGHTS)){
  const a=reviewSwatch(maps,l,64),b=reviewSwatch(maps,l,64);
  ck(a.length===64*64*3,'length');ck(a.every((v,i)=>v===b[i]),'deterministic');colors.push(a);
 }
 for(let i=1;i<colors.length;i++)ck(colors[0].some((v,j)=>v!==colors[i][j]),'distinct light');
}
const light={direction:[0,0,1],rgb:[1,1,1],power:1,sky:[0,0,0],ambient:0};
for(const roughness of [.05,.2,.5,.9,1])for(const metallic of [0,.5,1])for(const ao of [0,.5,1]){
 const q={base:[.3,.2,.1],normal:[0,0,1],roughness,metallic,ao},a=shadeMaterial(q,light),b=shadeMaterial({...q,ao:1},light);
 ck(a.every(v=>Number.isFinite(v)&&v>=0),'finite');ck(a.every((v,i)=>v===b[i]),'AO direct invariant');
 ck(shadeMaterial(q,{...light,direction:[0,0,-1]}).every(v=>v===0),'backlight');
 const env={...light,power:0,sky:[1,1,1],ambient:.4};ck(shadeMaterial({...q,ao:0},env).every(v=>v===0),'AO ambient');
}
console.log('M34 lighting reference:',checks,'assertions passed');

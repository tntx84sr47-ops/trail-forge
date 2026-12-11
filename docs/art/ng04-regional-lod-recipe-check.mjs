import assert from 'node:assert/strict';
import { regionalLodRecipe } from '../../client/src/render/gfx/regional-village-lod-recipe.mjs';
const dims={"house":[4.6,5.4],"barn":[6,7],"forge":[5,5.6],"mill":[4.4,4.4],"dock":[4,7.5],"watchtower":[3.6,3.6]};
let cases=0,checks=0,max={mid:0,far:0};const ok=(v)=>{checks++;assert.ok(v)};
for(const [k,[w,d]] of Object.entries(dims))for(const r of ['meadow','forest','lake','ridge','lighthouse'])for(const l of ['mid','far']){
 const p=regionalLodRecipe(k,r,l,w,d),n=p.reduce((a,b)=>a+(b.shape==='box'?12:8),0);cases++;max[l]=Math.max(max[l],n);
 ok(n<=(l==='mid'?128:48));ok(JSON.stringify(p)===JSON.stringify(regionalLodRecipe(k,r,l,w,d)));
 for(const a of p)ok(a.p.every(Number.isFinite)&&a.size.every(v=>Number.isFinite(v)&&v>0));
 ok(p.some(a=>a.shape==='gable')===(k!=='dock'));if(k==='dock')ok(Math.max(...p.map(a=>a.p[1]+a.size[1]/2))<1);if(k==='forge')ok(p.some(a=>a.key==='stone'&&a.size[1]===4.8));
} console.log(JSON.stringify({cases,checks,max}));

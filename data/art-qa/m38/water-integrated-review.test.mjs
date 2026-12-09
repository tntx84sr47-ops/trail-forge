import assert from 'node:assert/strict';
import {packWaterMasks,sampleIntegratedWater,WATER_REVIEW_TIERS} from './water-integrated-review.mjs';
export function testIntegratedWater(){
 let checks=0;const ok=x=>{checks++;assert.ok(x,'integrated assertion '+checks)},close=(a,b,t=1e-8)=>ok(Math.abs(a-b)<t);
 const p={x:20,z:10,depth:.6,time:2,wind:.7,heading:.3,flow:[.6,.8],normal:[0,1,0],view:[0,1,0],roughness:.22,bottomAlbedo:[.19,.26,.13],rain:.7,distance:5,receiverValid:true,lighting:{sun:2,moon:0,sky:.8,sunDirection:[0,1,0],moonDirection:[0,1,0],sunColor:[1,.9,.8],moonColor:[.5,.7,1],skyColor:[.4,.5,.6],horizonColor:[.5,.5,.5]}};
 let calls=0;const rainRipple=()=>{calls++;return [0,1,0]};
 for(const tier of Object.keys(WATER_REVIEW_TIERS)){
  const a=sampleIntegratedWater({...p,tier},{rainRipple});close(Math.hypot(...a.normal),1);ok(a.optics.rgb.every(v=>Number.isFinite(v)&&v>=0));ok(a.foam.coverage>=0&&a.foam.coverage<=1);ok(a.causticApplied===false);ok(a.rainProviderUsed===(tier!=='mobile'));
  const missing=sampleIntegratedWater({...p,tier});ok(!missing.rainProviderUsed);ok(missing.optics.rgb.every((v,i)=>v===a.optics.rgb[i]));
  const dry=sampleIntegratedWater({...p,tier,depth:.05,rain:0});ok(dry.normal.every((v,i)=>v===p.normal[i]));ok(dry.causticDiagnostic.gain===1);
 }
 ok(calls===2);
 const foam=Array.from({length:1001},(_,i)=>i/1000),roughness=foam.map(x=>1-x),m={p:Array(foam.length*3).fill(0),foam,roughness},packed=packWaterMasks(m);
 ok(packed.length===foam.length*2);let maxError=0;
 for(let i=0;i<foam.length;i++)for(const [j,a] of [[0,foam],[1,roughness]]){const e=Math.abs(packed[i*2+j]/255-a[i]);maxError=Math.max(maxError,e);ok(e<=.5/255+1e-12);}
 let invalid=false;try{packWaterMasks({p:[0,0,0],foam:[NaN],roughness:[.2]})}catch{invalid=true}ok(invalid);
 return {checks,maxError};
}
console.log(JSON.stringify(testIntegratedWater()));

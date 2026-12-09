import assert from 'node:assert/strict';
import {directionalShadowEnvelope,possibleDirectionalCaster,shadowCandidates} from './corridor-shadow-envelope.mjs';
export function testShadowEnvelope(){
 let checks=0;const ok=v=>{checks++;assert.ok(v,'shadow envelope '+checks)};
 const camera={eye:[0,0,0],target:[0,0,1],fovY:90,aspect:1,near:1,far:100};
 const point=p=>({min:p,max:p});
 const e=directionalShadowEnvelope(camera,[0,1,0],{depth:10,pad:0});
 ok(possibleDirectionalCaster(point([0,0,5]),e));
 ok(possibleDirectionalCaster(point([0,100,5]),e));
 ok(!possibleDirectionalCaster(point([11,0,5]),e));
 ok(!possibleDirectionalCaster(point([0,0,11]),e));
 ok(!possibleDirectionalCaster(point([0,-100,5]),e));
 ok(shadowCandidates([point([0,100,5]),point([11,0,5])],camera,[0,1,0],{depth:10,pad:0}).length===1);
 for(const dir of [[0,1,0],[1,.1,.3],[-.3,.7,-.6],[0,0,1]]){
  const env=directionalShadowEnvelope(camera,dir,{depth:10,pad:0});
  for(let i=0;i<1000;i++){
   const z=1+9*(i%101)/100,x=z*Math.sin(i*1.7),y=z*Math.cos(i*.9);
   const p=[x,y,z].map((v,k)=>v+(i%300)*env.light[k]);
   ok(possibleDirectionalCaster(point(p),env));
   ok(possibleDirectionalCaster({min:p.map(v=>v-.5),max:p.map(v=>v+.5)},env));
  }
 }
 for(const options of [{depth:0},{pad:-1},{depth:NaN}]){
  let rejected=false;try{directionalShadowEnvelope(camera,[0,1,0],options)}catch{rejected=true}ok(rejected);
 }
 return {checks};
}
console.log(JSON.stringify(testShadowEnvelope()));

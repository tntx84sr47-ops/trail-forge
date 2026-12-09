import test from "node:test";
import assert from "node:assert/strict";
import {transitionWeight,TRANSITION_PROFILES} from "./m35-world-transition.mjs";
for(const [id,p] of Object.entries(TRANSITION_PROFILES))test(id+" bounded metric transition",()=>{
 for(const fp of [.005,.03,.15,.6,2]){
  const bound=Math.hypot(p.width,fp)/2+p.jitter;
  for(let i=0;i<200;i++){
   const x=i*.073-7,z=i*.093-9;
   assert.equal(transitionWeight(-bound,x,z,fp,id),0);
   assert.equal(transitionWeight(bound,x,z,fp,id),1);
   let last=0;
   for(let j=0;j<=20;j++){
    const d=bound*(j/10-1),a=transitionWeight(d,x,z,fp,id);
    assert.ok(a>=last-1e-12&&a>=0&&a<=1);
    assert.equal(a,transitionWeight(d,x,z,fp,id));
    last=a;
   }
   const a=transitionWeight(0,x,z,fp,id),b=transitionWeight(0,x+1e-6,z,fp,id);
   assert.ok(Math.abs(a-b)<.0001);
   if(fp>=p.coarse)assert.equal(a,transitionWeight(0,x,z,fp,id,42,"plain"));
  }
 }
});
test("subpixel breakup fades, different seeds, invalid inputs",()=>{
 for(const id of Object.keys(TRANSITION_PROFILES)){
  let changed=0;
  for(let i=0;i<100;i++){
   const a=transitionWeight(0,i*.11,i*.17,.005,id,42),b=transitionWeight(0,i*.11,i*.17,.005,id,43);
   if(Math.abs(a-b)>.01)changed++;
   assert.equal(transitionWeight(0,i*.11,i*.17,10,id),.5);
  }
  assert.ok(changed>80);
 }
 assert.throws(()=>transitionWeight(0,NaN,0,1));
 assert.throws(()=>transitionWeight(0,0,0,0));
 assert.throws(()=>transitionWeight(0,0,0,1,"unknown"));
 assert.throws(()=>transitionWeight(0,0,0,1,"woodland",42,"unknown"));
});

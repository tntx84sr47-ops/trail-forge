import test from "node:test";
import assert from "node:assert/strict";
import {REGION_PROFILES,regionalWeights,mixRegionalMaterials} from "./m35-regional-ground.mjs";
const sum=a=>a.reduce((x,y)=>x+y,0);
for(const profile of Object.keys(REGION_PROFILES))test(profile+" normalized, continuous and deterministic",()=>{
 for(let i=0;i<240;i++){
  const x=i*.31-37,z=i*.29-34;
  for(const moisture of [0,.5,1])for(const exposure of [0,.5,1]){
   const s={moisture,exposure},a=regionalWeights(profile,x,z,s),b=regionalWeights(profile,x+1e-6,z,s),c=regionalWeights(profile,x,z,{...s,trail:1});
   assert.ok(a.every(v=>v>=0&&v<=1));assert.ok(Math.abs(sum(a)-1)<1e-12);
   assert.deepEqual(a,regionalWeights(profile,x,z,s));
   assert.ok(a.every((v,j)=>Math.abs(v-b[j])<1e-5));
   assert.ok(c[1]>=.88&&c[1]>=a[1]);assert.ok(Math.abs(sum(c)-1)<1e-12);
   assert.ok(regionalWeights(profile,x,z,{...s,moisture:1})[5]>=regionalWeights(profile,x,z,{...s,moisture:0})[5]);
  }
 }
});
test("five profiles differ and maintain expected dominant family at neutral signals",()=>{
 const expected=[0,0,0,4,3];let idx=0;const avgs=[];
 for(const profile of Object.keys(REGION_PROFILES)){
  const a=Array(6).fill(0);for(let i=0;i<200;i++)regionalWeights(profile,i*.45,i*.19).forEach((v,j)=>a[j]+=v/200);
  assert.equal(a.indexOf(Math.max(...a)),expected[idx++]);avgs.push(a);
 }
 for(let i=0;i<avgs.length;i++)for(let j=0;j<i;j++)assert.ok(sum(avgs[i].map((v,k)=>Math.abs(v-avgs[j][k])))>.1);
});
test("linear blend and exact endpoint values",()=>{
 const samples=Array.from({length:6},(_,i)=>({base:[i/5,.3,.5],normal:[0,0,1],ao:.6,roughness:i/5}));
 for(let i=0;i<6;i++){const w=Array(6).fill(0);w[i]=1;assert.deepEqual(mixRegionalMaterials(samples,w),samples[i]);}
 const r=mixRegionalMaterials(samples,[.5,0,0,0,0,.5]);assert.ok(Math.abs(r.base[0]-.5)<1e-12);assert.ok(Math.abs(r.roughness-Math.sqrt(.5))<1e-12);
 assert.throws(()=>mixRegionalMaterials(samples,[1,1,0,0,0,0]));
 assert.throws(()=>regionalWeights("unknown",0,0));
 assert.throws(()=>regionalWeights("hammock",0,0,{moisture:2}));
});

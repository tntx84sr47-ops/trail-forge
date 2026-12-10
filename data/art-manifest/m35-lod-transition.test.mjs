import test from "node:test";
import assert from "node:assert/strict";
import {lodTransitionFrame,keepDetailPixel,detailDither} from "./m35-lod-transition.mjs";
const p=(id,tier,triangles=30)=>({id,actualTier:tier,desiredTier:tier,kind:"stone",meshLod:tier,refined:false,meshSeed:42,triangles});
const step=(selected,prev,opts={})=>lodTransitionFrame({selected},prev,{dt:.06,duration:.24,...opts});
test("complementary deterministic pixel masks",()=>{
 for(let seed=0;seed<4;seed++)for(let y=0;y<32;y++)for(let x=0;x<32;x++)for(const t of [0,.25,.5,.75,1]){
  const a=keepDetailPixel("incoming",t,x,y,seed),b=keepDetailPixel("outgoing",t,x,y,seed);
  assert.equal(a,!b);assert.equal(a,detailDither(x,y,seed)<t);
  assert.equal(keepDetailPixel("solid",t,x,y,seed),true);
 }
});
test("two-variant fade, reversal and endpoints",()=>{
 const a=p("x",0),b=p("x",1);let f=step([a],null);
 assert.equal(f.draws.length,1);assert.equal(f.draws[0].role,"solid");
 f=step([b],f);assert.equal(f.entries[0].progress,.25);assert.equal(f.draws.length,2);
 assert.equal(f.triangles.reduce((a,b)=>a+b,0),60);
 f=step([b],f);assert.equal(f.entries[0].progress,.5);
 f=step([a],f,{dt:0});assert.equal(f.stats.reversed,1);assert.equal(f.entries[0].progress,.5);assert.equal(f.draws[0].variant.actualTier,1);
 f=step([a],f);f=step([a],f);assert.equal(f.draws.length,1);assert.equal(f.draws[0].role,"solid");
 f=step([],f);assert.equal(f.draws[0].role,"outgoing");for(let i=0;i<3;i++)f=step([],f);assert.equal(f.draws.length,0);assert.equal(f.entries.length,0);
 f=step([a],f);assert.equal(f.draws[0].role,"incoming");assert.equal(f.draws[0].coverage,.25);
});
test("hard cap includes both variants, fallback and rapid retarget",()=>{
 const a=p("x",0,80),b={...p("x",1,80),desiredTier:0},c={...p("x",2,10),desiredTier:0};
 const opts={triangleCaps:[100,100,100],instanceCaps:[2,2,2]};
 let f=step([a],null,opts);f=step([b],f,opts);assert.equal(f.stats.hardCuts,1);assert.equal(f.draws.length,1);assert.equal(f.triangles[0],80);
 f=step([c],f,opts);assert.equal(f.draws.length,2);assert.equal(f.triangles[0],90);
 f=step([a],f,opts);assert.equal(f.stats.retargeted,1);assert.equal(f.stats.hardCuts,1);assert.equal(f.draws.length,1);
 assert.throws(()=>step([a,b],null,opts));assert.throws(()=>step([a],null,{triangleCaps:[0,0,0]}));
});
test("adversarial changes never exceed submitted geometry and draw caps",()=>{
 const opts={triangleCaps:[100,150,200],instanceCaps:[3,4,5]};let f=null;
 for(let frame=0;frame<200;frame++){
  const target=Array.from({length:9},(_,i)=>p("id"+i,(i+Math.floor(frame/3))%3,10+(i%3)*5)).filter((v,i)=>(frame+i)%5!==0);
  const g=step(target,f,opts),h=step(target.slice().reverse(),f,opts);assert.deepEqual(g,h);
  for(let t=0;t<3;t++){const ds=g.draws.filter(d=>d.variant.desiredTier===t);assert.equal(g.triangles[t],ds.reduce((s,d)=>s+d.variant.triangles,0));assert.equal(g.counts[t],ds.length);assert.ok(g.triangles[t]<=opts.triangleCaps[t]&&g.counts[t]<=opts.instanceCaps[t]);}
  for(const e of g.entries)assert.ok(g.draws.filter(d=>d.id===e.id).length<=2);
  f=g;
 }
});

test("reverse fade preserves each variant's exact pixel mask at zero elapsed time",()=>{
 const a=p("x",0),b=p("x",1);
 let f=step([a],null);f=step([b],f);const g=step([a],f,{dt:0});
 for(let y=0;y<64;y++)for(let x=0;x<64;x++)for(const d of f.draws){
  const e=g.draws.find(e=>e.variant.actualTier===d.variant.actualTier);
  assert.equal(keepDetailPixel(d.role,d.threshold,x,y,42,d.invert),keepDetailPixel(e.role,e.threshold,x,y,42,e.invert));
 }
});

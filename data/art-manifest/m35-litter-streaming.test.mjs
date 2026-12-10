import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {makeAnchors} from "./m35-litter-budget-policy.mjs";
import {streamingScenario} from "./m35-litter-streaming-fixture.mjs";
import {chooseChunks,planFadeBudget} from "./m35-litter-streaming.mjs";
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),"utf8"));
const paths={leaf:"m35-decayed-leaf-kit/leaves.gltf",stone:"m35-sculpted-stone-kit/stones.gltf",twig:"m35-collared-twig-kit/twigs.gltf",needle:"m35-litter-micro-needle-kit/needles.gltf"};
const costs={};for(const [k,p] of Object.entries(paths)){const d=read("./"+p);costs[k]=Object.fromEntries(d.meshes.map(m=>[m.name,m.primitives.reduce((s,q)=>s+d.accessors[q.indices].count/3,0)]))}
const anchors=makeAnchors(read("./m35-litter-density-kit/metrics.json").placements,costs),cal=read("../../docs/art/M35-LITTER-SCREEN-CALIBRATION.json").calibration;
test("stable streaming removes boundary churn and accounts for every overlap triangle",()=>{
 for(const hz of [30,60,120]){
  const run=mode=>streamingScenario(anchors,cal,hz,mode,(v,m)=>assert.ok(v,m));
  const a=run("greedy"),b=run("stable"),c=run("reserve");
  assert.ok(a.boundaryChurn>10000);assert.equal(b.boundaryChurn,0);assert.equal(c.boundaryChurn,0);
  assert.ok(c.hard<b.hard);assert.ok(c.started>0);assert.equal(c.remaining,160);assert.ok(c.peak<=6000);
 }
});
test("admission hold, ownership and immediate emergency eviction",()=>{
 const chunk=(x,d)=>({id:"study:"+x+":0",distance:d,anchors:[{id:"study:"+x+":0:0",cost:[50,25,10]}]});
 const a=chunk(0,1),b=chunk(1,1.05);
 const p=chooseChunks([a,b],{cap:10,nowMs:0});
 assert.deepEqual(p.admitted,[a.id]);
 const q=chooseChunks([{...a,distance:1.2},{...b,distance:0}],{cap:10,nowMs:250,previous:p});
 assert.deepEqual(q.admitted,[a.id]);
 const s=chooseChunks([{...a,distance:1.2},{...b,distance:0}],{cap:10,nowMs:500,previous:q});
 assert.deepEqual(s.admitted,[b.id]);assert.deepEqual(s.evicted,[a.id]);
 const e=chooseChunks([a,b],{cap:0,nowMs:501,previous:s});assert.deepEqual(e.admitted,[]);assert.deepEqual(e.forced,[b.id]);
 assert.throws(()=>chooseChunks([{...a,anchors:b.anchors}],{cap:10}));
});
test("overlap reservations expire and are cancelled before budget overruns",()=>{
 const anchors={id:{cost:[40,20,10]}};
 const plan=(lod)=>({items:{id:{lod}},triangles:anchors.id.cost[lod]});
 const a=planFadeBudget(plan(2),anchors,{cap:60,nowMs:0});
 const b=planFadeBudget(plan(0),anchors,{cap:60,nowMs:1,previous:a});
 assert.equal(b.triangles,50);assert.equal(b.started,1);
 const c=planFadeBudget(plan(0),anchors,{cap:40,nowMs:2,previous:b});
 assert.equal(c.triangles,40);assert.equal(c.cancelled,1);
 const d=planFadeBudget(plan(0),anchors,{cap:60,nowMs:181,previous:b});assert.equal(d.expired,1);assert.equal(d.extraTriangles,0);
});

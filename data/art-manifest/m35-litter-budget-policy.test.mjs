import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {makeAnchors,planLitter} from "./m35-litter-budget-policy.mjs";
import {planLitterBalanced} from "./m35-litter-budget-balanced.mjs";
import {planLitterUtility} from "./m35-litter-budget-utility.mjs";
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),"utf8"));
const f=read("./m35-litter-density-kit/metrics.json");
const paths={leaf:"m35-decayed-leaf-kit/leaves.gltf",stone:"m35-sculpted-stone-kit/stones.gltf",twig:"m35-collared-twig-kit/twigs.gltf",needle:"m35-litter-micro-needle-kit/needles.gltf"};
const costs=Object.fromEntries(Object.entries(paths).map(([k,p])=>{const d=read("./"+p);return [k,Object.fromEntries(d.meshes.map(m=>[m.name,m.primitives.reduce((s,q)=>s+d.accessors[q.indices].count/3,0)]))]}));
const anchors=makeAnchors(f.placements,costs);
const camera=i=>{const t=i/240;return i>=181?{x:.03+.008*Math.sin(i*2.1),y:.26+.009*Math.sin(i*1.7),z:.02}:{x:-.55+1.1*t/.75,y:.10+.15*Math.sin(t*Math.PI),z:.15*Math.sin(t*8)}};
test("source costs reproduce density baseline and mandatory minimum",()=>{
 assert.equal(anchors.length,160);
 assert.equal(128+anchors.reduce((s,a)=>s+a.cost[a.kind==="needle"||a.fixed?2:a.lod],0),4514);
 assert.equal(128+anchors.reduce((s,a)=>s+a.cost[2],0),1692);
 for(const fn of [planLitter,planLitterBalanced,planLitterUtility])assert.throws(()=>fn(anchors,camera(0),{cap:1691}));
});
test("three policies preserve all anchors, budget, exact accounting and deterministic output",()=>{
 for(const fn of [planLitter,planLitterBalanced,planLitterUtility])for(const cap of [3000,4514,6000]){
 let previous=null,jitter=0;
 for(let i=0;i<241;i++){
 const p=fn(anchors,camera(i),{cap,previous,hysteresis:.15});
 assert.ok(p.triangles<=cap);assert.equal(p.triangles,128+anchors.reduce((s,a)=>s+a.cost[p.lods[a.id]],0));
 assert.equal(p.counts.reduce((s,v)=>s+v,0),160);assert.deepEqual(p,fn(anchors,camera(i),{cap,previous,hysteresis:.15}));
 for(const a of anchors){assert.ok([0,1,2].includes(p.lods[a.id]));if(a.fixed)assert.equal(p.lods[a.id],2)}
 if(i>=182)jitter+=p.changes;previous=p.lods;
 }if(fn!==planLitterBalanced)assert.equal(jitter,0);
 }
});

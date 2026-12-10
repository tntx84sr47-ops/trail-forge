import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {makeAnchors} from "./m35-litter-budget-policy.mjs";
import {stableLitterId,planWorldLitter} from "./m35-litter-world-scheduler.mjs";
import {scenario} from "./m35-litter-world-scheduler-fixture.mjs";
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),"utf8"));
const fixture=read("./m35-litter-density-kit/metrics.json");
const cal=read("../../docs/art/M35-LITTER-SCREEN-CALIBRATION.json").calibration;
const paths={leaf:"m35-decayed-leaf-kit/leaves.gltf",stone:"m35-sculpted-stone-kit/stones.gltf",twig:"m35-collared-twig-kit/twigs.gltf",needle:"m35-litter-micro-needle-kit/needles.gltf"};
const costs=Object.fromEntries(Object.entries(paths).map(([k,p])=>[k,Object.fromEntries(read("./"+p).meshes.map(m=>[m.name,0]))]));
for(const [k,p] of Object.entries(paths)){const d=read("./"+p);for(const m of d.meshes)costs[k][m.name]=m.primitives.reduce((s,v)=>s+d.accessors[v.indices].count/3,0)}
const anchors=makeAnchors(fixture.placements,costs);
test("global budget and elapsed-time throttle at 30/60/120 Hz",()=>{
 const rows=[30,60,120].map(hz=>scenario(anchors,cal,hz,(v,m)=>assert.ok(v,m)));
 assert.ok(Math.max(...rows.map(r=>r.voluntary))-Math.min(...rows.map(r=>r.voluntary))<=2);
 for(const r of rows){assert.equal(r.peak,6000);assert.equal(r.spawned-r.removed,320);assert.equal(r.snapshots[2].admitted,1);assert.equal(r.snapshots[3].admitted,3)}
});
test("stable IDs reject duplicates and admission preserves remaining objects",()=>{
 const a={...anchors[0],id:stableLitterId("study",-1,0,0),worldTransform:{position:[0,0,0],basis:[[1,0,0],[0,1,0],[0,0,1]]}};
 const b={...a,id:stableLitterId("study",0,0,0)};
 const c={x:0,y:1,z:1,targetX:0,targetY:0,targetZ:0,width:1266,height:585,fovY:55};
 const chunks=[{id:"a",distance:0,anchors:[a]},{id:"b",distance:1,anchors:[b]}];
 const p=planWorldLitter(chunks,cal,c,{nowMs:0});const q=planWorldLitter([chunks[1]],cal,c,{previous:p,nowMs:10});
 assert.deepEqual(q.removed,[a.id]);assert.equal(q.items[b.id].lastMs,p.items[b.id].lastMs);
 assert.throws(()=>planWorldLitter([{...chunks[0],anchors:[a,a]}],cal,c));
 assert.throws(()=>planWorldLitter(chunks,cal,c,{previous:q,nowMs:0}));
 assert.throws(()=>stableLitterId("bad:world",0,0,0));
 const none=planWorldLitter(chunks,cal,c,{cap:0,previous:q,nowMs:20});assert.equal(none.triangles,0);assert.equal(none.omitted.length,2);
});

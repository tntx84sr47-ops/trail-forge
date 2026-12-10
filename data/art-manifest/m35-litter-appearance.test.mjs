import test from "node:test";
import assert from "node:assert/strict";
import {planAppearance} from "./m35-litter-appearance.mjs";
const anchors={a:{cost:[40,20,10]},b:{cost:[30,15,5]}};
const admission=(ids,added=[])=>({items:Object.fromEntries(ids.map(id=>[id,{lod:2}])),added});
test("incoming-only lifecycle respects cap, advances monotonically and expires",()=>{
 const p=planAppearance(admission(["a","b"],["b","a"]),{ghosts:{}},anchors,{nowMs:0,maxActive:1});
 assert.deepEqual(Object.keys(p.entries),["b"]);assert.equal(p.hard,1);assert.equal(p.extraTriangles,0);
 const q=planAppearance(admission(["a","b"]),{ghosts:{}},anchors,{nowMs:80,maxActive:1,previous:p});
 assert.equal(q.samples.b,0.5);
 const done=planAppearance(admission(["a","b"]),{ghosts:{}},anchors,{nowMs:160,maxActive:1,previous:q});
 assert.equal(done.completed,1);assert.deepEqual(done.entries,{});
});
test("removal or LOD transition cancels appearance and never leaves an orphan",()=>{
 const p=planAppearance(admission(["a","b"],["a","b"]),{ghosts:{}},anchors,{nowMs:0});
 const q=planAppearance(admission(["b"]),{ghosts:{b:{from:2,to:1}}},anchors,{nowMs:40,previous:p});
 assert.equal(q.cancelled,2);assert.deepEqual(q.entries,{});
 assert.throws(()=>planAppearance(admission(["a"],["a"]),{ghosts:{a:{from:2,to:1}}},anchors,{nowMs:0}));
});

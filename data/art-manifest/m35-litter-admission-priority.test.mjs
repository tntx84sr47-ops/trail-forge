import test from "node:test";
import assert from "node:assert/strict";
import {incrementalAdmission} from "./m35-litter-incremental-admission.mjs";
const anchors={a:{cost:[10,10,10]},b:{cost:[10,10,10]},c:{cost:[10,10,10]}};
const plan={items:Object.fromEntries(Object.keys(anchors).map(id=>[id,{lod:2,chunk:"test"}])),triangles:30};
test("view priority wins until starvation aging promotes oldest requests",()=>{
 const a=incrementalAdmission(plan,anchors,{nowMs:0,rate:4,burst:1,priority:id=>id==="c"?100:0});
 assert.deepEqual(a.added,["c"]);
 const b=incrementalAdmission(plan,anchors,{nowMs:250,rate:4,burst:1,previous:a,priority:id=>id==="b"?100:0,maxPriorityWaitMs:250});
 assert.deepEqual(b.added,["a"]);assert.deepEqual(Object.keys(b.pending),["b"]);
 const c=incrementalAdmission(plan,anchors,{nowMs:500,rate:4,burst:1,previous:b,priority:()=>0});
 assert.deepEqual(c.added,["b"]);assert.equal(c.triangles,30);
 assert.throws(()=>incrementalAdmission(plan,anchors,{nowMs:0,priority:()=>NaN}));
});

import test from "node:test";
import assert from "node:assert/strict";
import {incrementalAdmission} from "./m35-litter-incremental-admission.mjs";
const anchors=Object.fromEntries(Array.from({length:40},(_,i)=>["id"+String(i).padStart(2,"0"),{cost:[50,25,10]}]));
const plan=ids=>({items:Object.fromEntries(ids.map(id=>[id,{lod:2,chunk:"test"}])),triangles:ids.length*10});
test("bounded admissions and deterministic order, eventual full population",()=>{
 const ids=Object.keys(anchors),p=plan(ids);
 const a=incrementalAdmission(p,anchors,{nowMs:0,rate:480,burst:16});
 assert.equal(a.added.length,16);assert.equal(Object.keys(a.pending).length,24);
 assert.deepEqual(a,incrementalAdmission(plan([...ids].reverse()),anchors,{nowMs:0,rate:480,burst:16}));
 const b=incrementalAdmission(p,anchors,{nowMs:100,previous:a,rate:480,burst:16});
 assert.equal(b.added.length,16);assert.equal(Object.keys(b.pending).length,8);
 const c=incrementalAdmission(p,anchors,{nowMs:200,previous:b,rate:480,burst:16});
 assert.equal(c.added.length,8);assert.equal(Object.keys(c.pending).length,0);assert.equal(c.triangles,400);
});
test("remove stale active and pending IDs immediately, reject reverse time",()=>{
 const p=plan(Object.keys(anchors)),a=incrementalAdmission(p,anchors,{nowMs:0,rate:0,burst:16});
 const b=incrementalAdmission(plan(["id00","id39"]),anchors,{nowMs:1,previous:a,rate:0,burst:16});
 assert.equal(b.removed.length,15);assert.deepEqual(Object.keys(b.pending),["id39"]);assert.equal(b.triangles,10);
 assert.throws(()=>incrementalAdmission(p,anchors,{nowMs:0,previous:b}));
});

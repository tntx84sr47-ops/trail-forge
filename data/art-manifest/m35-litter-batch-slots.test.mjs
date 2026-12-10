import test from "node:test";
import assert from "node:assert/strict";
import {updateBatchSlots} from "./m35-litter-batch-slots.mjs";
test("packed slots preserve identities and report changed locations",()=>{
 const a=updateBatchSlots(["c","a","b"]);
 assert.deepEqual(a.slots,["a","b","c"]);
 assert.equal(a.visible,3);assert.equal(a.capacity,8);assert.equal(a.reallocated,true);
 const b=updateBatchSlots(["c","a","d"],a);
 assert.deepEqual(b.slots,["a","c","d"]);assert.deepEqual(b.dirty,[1,2]);
 assert.deepEqual(b.removed,["b"]);assert.deepEqual(b.added,["d"]);assert.equal(b.reallocated,false);
 const c=updateBatchSlots(["d","a","c"],b);
 assert.deepEqual(c.dirty,[]);assert.deepEqual(c.slots,b.slots);
 const empty=updateBatchSlots([],c);
 assert.equal(empty.capacity,0);assert.equal(empty.visible,0);
});
test("capacity growth and ownership validation",()=>{
 const a=updateBatchSlots(Array.from({length:9},(_,i)=>"a"+i));
 assert.equal(a.capacity,16);assert.equal(a.visible,9);
 assert.throws(()=>updateBatchSlots(["a","a"]));
 assert.throws(()=>updateBatchSlots(["a","b"],null,{maxCapacity:1}));
 assert.throws(()=>updateBatchSlots(["a"],{slots:["a","a"],capacity:8}));
});

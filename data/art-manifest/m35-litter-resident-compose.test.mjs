import test from "node:test";
import assert from "node:assert/strict";
import {composeResidentLitter} from "./m35-litter-resident-compose.mjs";
const anchors={a:{cost:[100,25,10],shadowPriority:2},b:{cost:[80,20,8],shadowPriority:1}};
const desired=(entries)=>({items:Object.fromEntries(entries.map(([id,lod])=>[id,{lod,chunk:"test"}])),triangles:entries.reduce((s,[id,lod])=>s+anchors[id].cost[lod],0)});
const step=(d,nowMs,previous=null,cap=300)=>composeResidentLitter(d,anchors,{cap,shadowCap:120,nowMs,previous,rate:1,burst:1});
test("pending objects cannot cast shadows or fade; resident transitions use actual prior geometry",()=>{
 const a=step(desired([["a",2],["b",0]]),0);
 assert.deepEqual(Object.keys(a.admission.items),["a"]);assert.deepEqual(Object.keys(a.admission.pending),["b"]);
 assert.equal(a.shadow.owners.b,undefined);assert.deepEqual(a.fade.ghosts,{});
 const b=step(desired([["a",0],["b",2]]),100,a);
 assert.equal(b.fade.ghosts.a.from,2);assert.equal(b.shadow.owners.a.lod,2);assert.equal(b.shadow.owners.b,undefined);
 const c=step(desired([["b",1]]),1000,b);
 assert.deepEqual(c.admission.removed,["a"]);assert.deepEqual(c.admission.added,["b"]);
 assert.deepEqual(c.fade.ghosts,{});assert.equal(c.shadow.owners.a,undefined);assert.equal(c.shadow.owners.b.lod,1);
});
test("emergency cap removes overlap immediately",()=>{
 const a=step(desired([["a",2]]),0);
 const b=step(desired([["a",0]]),1,a,100);
 assert.equal(b.fade.triangles,100);assert.equal(b.fade.started,0);assert.equal(b.fade.hard,1);
 assert.equal(b.shadow.owners.a.lod,0);
});

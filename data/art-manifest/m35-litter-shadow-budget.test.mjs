import test from "node:test";
import assert from "node:assert/strict";
import {planShadowOwners} from "./m35-litter-shadow-budget.mjs";
const anchors={a:{cost:[100,30,10],shadowPriority:4},b:{cost:[60,20,5],shadowPriority:2},c:{cost:[12,12,12],shadowPriority:8,fixed:true}};
const p=lod=>({items:{a:{lod},b:{lod:1},c:{lod:2}}});
const ghost={ghosts:{a:{from:0,to:2}}};
test("one shadow owner throughout overlap, then swap or emergency eviction",()=>{
 const a=planShadowOwners(p(0),{ghosts:{}},anchors,{cap:120});
 const b=planShadowOwners(p(2),ghost,anchors,{cap:120,previous:a});
 const c=planShadowOwners(p(2),{ghosts:{}},anchors,{cap:120,previous:b});
 assert.equal(a.triangles,120);assert.equal(b.owners.a.lod,0);assert.equal(b.changes,0);
 assert.equal(c.owners.a.lod,2);assert.equal(c.triangles,30);assert.equal(c.changes,1);
 const d=planShadowOwners(p(2),ghost,anchors,{cap:25,previous:b});assert.equal(d.owners.a,undefined);assert.equal(d.triangles,20);
 const e=planShadowOwners({items:{b:{lod:1}}},{ghosts:{}},anchors,{cap:120,previous:b});assert.equal(e.owners.a,undefined);
});
test("independent shadow geometry cap, no fixed fragments, maximum owner count",()=>{
 for(let cap=0;cap<=200;cap++){const q=planShadowOwners(p(2),ghost,anchors,{cap});assert.ok(q.triangles<=cap);assert.equal(q.triangles,Object.values(q.owners).reduce((s,v)=>s+v.triangles,0));assert.equal(q.owners.c,undefined)}
 assert.equal(Object.keys(planShadowOwners(p(2),ghost,anchors,{cap:200,maxOwners:1}).owners).length,1);
 assert.throws(()=>planShadowOwners(p(2),{ghosts:{a:{from:0,to:1}}},anchors,{cap:200}));
});

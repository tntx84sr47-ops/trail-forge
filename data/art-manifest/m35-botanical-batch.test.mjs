import test from "node:test";
import assert from "node:assert/strict";
import {batchBotanical} from "./m35-botanical-batch.mjs";
import {attachedBotanicalMesh} from "./m35-botanical-attached.mjs";
test("spatial batches preserve vertex ranges and source attributes",()=>{
 const items=Array.from({length:120},(_,i)=>({id:"plant:"+i,kind:i%3?"grass":"fern",lod:i%2,seed:i,x:(i%12)*.21,y:.1,z:Math.floor(i/12)*.24,yaw:i*.21,scale:.7+i%4*.1}));
 for(const limit of [925,2048,65535]){
  const b=batchBotanical(items,{cell:2,maxVertices:limit});assert.deepEqual(b,batchBotanical(items.slice().reverse(),{cell:2,maxVertices:limit}));
  assert.equal(b.reduce((s,g)=>s+g.ranges.length,0),items.length);
  for(const g of b){
   const v=g.positions.length/3;assert.ok(v<=limit);assert.ok(g.indices.every(i=>i>=0&&i<v));assert.equal(g.windOrigin.length,v*2);assert.equal(g.windSeed.length,v);assert.equal(g.windScale.length,v);
   for(const range of g.ranges){
    const o=items.find(x=>x.id===range.id),m=attachedBotanicalMesh(o.kind,o.seed,o.lod),a=range.firstVertex,n=range.vertexCount;
    assert.deepEqual(g.uv.slice(a*2,(a+n)*2),m.uv);assert.deepEqual(g.flex.slice(a,a+n),m.flex);assert.deepEqual(g.colors.slice(a*3,(a+n)*3),m.colors);
    assert.deepEqual(g.indices.slice(range.firstIndex,range.firstIndex+range.indexCount).map(i=>i-a),m.indices);
    for(let i=a;i<a+n;i++){assert.equal(g.windOrigin[i*2],o.x);assert.equal(g.windOrigin[i*2+1],o.z);assert.equal(g.windScale[i],o.scale);assert.equal(g.windSeed[i],o.seed%127);}
   }
  }
 }
});

import test from "node:test";
import assert from "node:assert/strict";
import {createGoldenRefinedMasks} from "./m35-golden-refined-masks.mjs";
const g={format:"trail-frontier-golden-scene/1",n:21,cell:2,hMin:0,hStep:.01,window:{minX:0,minZ:0,maxX:40,maxZ:40},trees:[],rocks:[],village:{buildings:[]},stable:{x:100,z:100,w:9,d:6.5,yaw:0},lake:{x:200,z:200,r:2},rivers:[{id:"r",pts:[[20,2,1],[20,38,1]]}]};
const map={rivers:[{id:"r",width:5}]};
const bytes=new Uint8Array(2*g.n*g.n),d=new DataView(bytes.buffer);for(let i=0;i<g.n*g.n;i++)d.setUint16(i*2,500,true);
test("source widths, dry bank and capped clearance",()=>{
 const p=createGoldenRefinedMasks(g,bytes,map);
 assert.equal(p.wetCells,0);assert.equal(p.sample(20,20).blocked,true);assert.equal(p.sample(22.9,20).blocked,true);assert.equal(p.sample(23.1,20).blocked,false);assert.ok(Math.abs(p.sample(23.1,20).clearance-.1)<1e-9);assert.equal(p.sample(30,20).clearance,2);assert.throws(()=>createGoldenRefinedMasks(g,bytes,{rivers:[]}));
});
test("potential wet cells conservatively exclude complete cell",()=>{
 const low=bytes.slice(),v=new DataView(low.buffer);v.setUint16((10*g.n+13)*2,50,true);
 const p=createGoldenRefinedMasks(g,low,map);assert.ok(p.wetCells>=4);assert.equal(p.sample(25,19).blocked,true);assert.equal(p.sample(27,21).blocked,true);assert.equal(p.sample(29,21).blocked,false);
});
test("rotated paddock and field footprints, no solid radius override",()=>{
 const p=createGoldenRefinedMasks({...g,stable:{x:8,z:20,yaw:Math.PI/2,w:9,d:6.5},village:{buildings:[{type:"field",x:8,z:8,rot:0,r:0}]}},bytes,map);
 assert.equal(p.sample(8,24).blocked,true);assert.equal(p.sample(12,20).blocked,false);assert.equal(p.sample(10.5,8).blocked,true);assert.equal(p.sample(10.7,8).blocked,false);
});

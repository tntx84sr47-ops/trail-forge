import test from "node:test";
import assert from "node:assert/strict";
import {createNativeMeshHeight} from "./m35-litter-terrain-native-sampler.mjs";
const g={n:51,cell:2,hMin:0,hStep:.01,window:{minX:10,minZ:-20}};
const bytes=new Uint8Array(2*g.n*g.n),dv=new DataView(bytes.buffer);
const set=(i,j,h)=>dv.setUint16(2*(j*g.n+i),h,true);
set(0,0,0);set(1,0,100);set(0,1,200);set(1,1,400);
test("Godot b-c diagonal, both triangle halves and cell bounds",()=>{
 const s=createNativeMeshHeight(g,bytes);
 assert.equal(s.height(10,-20),0);assert.equal(s.height(12,-20),1);
 assert.equal(s.height(10,-18),2);assert.equal(s.height(12,-18),4);
 assert.equal(s.height(11,-19),1.5);
 assert.equal(s.height(10.5,-19.5),.75);
 assert.equal(s.height(11.5,-18.5),2.75);
 assert.throws(()=>s.height(9,-20));assert.throws(()=>s.height(10,81));
 assert.throws(()=>createNativeMeshHeight(g,bytes,2));
});
test("coarse sampling matches common grid vertices",()=>{
 for(const step of [5,25]){
 const s=createNativeMeshHeight(g,bytes,step);
 assert.equal(s.height(10,-20),0);assert.equal(s.height(10+step*2,-20),0);
 assert.equal(s.height(110,80),0);
 }
});

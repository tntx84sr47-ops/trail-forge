import test from "node:test";
import assert from "node:assert/strict";
import {createGoldenDetailProvider} from "./m35-golden-detail-provider.mjs";
const g={format:"trail-frontier-golden-scene/1",n:3,cell:2,hMin:1,hStep:.25,window:{minX:0,minZ:0,maxX:4,maxZ:4},trees:[],rocks:[],village:{buildings:[]},stable:{x:100,z:100,w:2,d:2},lake:{x:200,z:200,r:2},rivers:[]};
const b=new Uint8Array(18),d=new DataView(b.buffer);for(let i=0;i<9;i++)d.setUint16(i*2,i*100,true);
test("little-endian grid, bilinear interpolation and edge guard",()=>{
 const p=createGoldenDetailProvider(g,b);
 for(let z=0;z<=4;z+=.25)for(let x=0;x<=4;x+=.25)assert.ok(Math.abs(p.height(x,z)-(1+12.5*x+37.5*z))<1e-10);
 assert.throws(()=>p.height(-.1,0));assert.throws(()=>createGoldenDetailProvider(g,b.slice(1)));
 assert.throws(()=>createGoldenDetailProvider({...g,cell:3},b));
});
test("conservative clearance from disks, river corridor and window",()=>{
 const p=createGoldenDetailProvider({...g,trees:[[2,2]],rivers:[{pts:[[.8,0,0],[.8,4,0]]}]},b,{riverBuffer:.4,treeBuffer:.3});
 assert.ok(p.sample(2,2).blocked);assert.ok(p.sample(.8,2).blocked);assert.ok(p.sample(0,2).blocked);
 assert.equal(p.sample(3,3).blocked,false);assert.ok(Math.abs(p.sample(3,3).clearance-1)<1e-10);
 assert.equal(p.sample(.8,2).waterDepth,0);
});

import test from "node:test";
import assert from "node:assert/strict";
import {auditBenchDetail} from "./m35-golden-bench-detail-audit.mjs";
const g={format:"trail-frontier-golden-scene/1",n:41,cell:2,hMin:1,hStep:.01,window:{minX:-40,minZ:-40,maxX:40,maxZ:40},trees:[],rocks:[],village:{buildings:[]},stable:{x:100,z:100,w:9,d:6.5,yaw:0},lake:{x:200,z:200,r:2},rivers:[],bench:{spots:[{name:"golden-market",px:8,pz:-3,gy:1,heading:2}]}};
const bytes=new Uint8Array(g.n*g.n*2);
test("uses exported bench pose rather than checkpoint",()=>{
 const r=auditBenchDetail(g,bytes,{rivers:[]},{name:"golden-market",density:.02}).results[0];
 assert.deepEqual(r.position,[8,-3]);assert.equal(r.heading,2);assert.equal(r.sampledHeight,1);assert.equal(r.blocked,false);
 assert.ok(r.selected>0);assert.ok(r.triangles.reduce((a,b)=>a+b,0)<=9600);
});
test("reject missing or unknown benchmark poses",()=>{
 assert.throws(()=>auditBenchDetail({...g,bench:null},bytes,{rivers:[]}));
 assert.throws(()=>auditBenchDetail(g,bytes,{rivers:[]},{name:"unknown"}));
});

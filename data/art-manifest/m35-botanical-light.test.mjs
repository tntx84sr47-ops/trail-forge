import test from "node:test";
import assert from "node:assert/strict";
import {plantLight} from "./m35-botanical-light.mjs";
test("two sided response is orientation invariant and bounded",()=>{
 for(let i=0;i<100;i++)for(const kind of ["grass","fern"])for(const wet of [0,.5,1]){
  const a=i*.23,n=[Math.sin(a),.3,Math.cos(a)],l=[-.4,.6,.7],v=[0,.8,1],base=[.07,.23,.04],uv=[i/100,.67];
  const x=plantLight(base,n,l,v,uv,kind,wet),y=plantLight(base,n.map(x=>-x),l,v,uv,kind,wet);
  assert.deepEqual(x,y);assert.ok(x.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
 }
 const base=[.08,.22,.04],n=[0,1,0],v=[0,1,0],uv=[.2,.4];
 const back=plantLight(base,n,[0,-1,0],v,uv),side=plantLight(base,n,[1,0,0],v,uv);
 assert.ok(back[1]>side[1]);
});

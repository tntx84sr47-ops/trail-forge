import test from "node:test";
import assert from "node:assert/strict";
import {fitLitterAnchor} from "./m35-litter-terrain-fit.mjs";
import {auditFit} from "./m35-litter-terrain-audit.mjs";
const tri=[[[-.1,0,-.1],[.1,0,-.1],[0,0,.1]]],lods=[tri,tri,tri],anchor={x:0,z:0,yaw:0,scale:1,layer:0};
const terrain=(height,clearance=1,blocked=false,waterDepth=0)=>({height,sample:(x,z)=>({height:height(x,z),clearance,blocked,waterDepth})});
test("shared transform and independent sampled contact audit",()=>{
 for(const h of [()=>0,x=>x*Math.tan(25*Math.PI/180)]){
 const t=terrain(h),f=fitLitterAnchor(anchor,lods,t);
 assert.equal(f.accepted,true);assert.ok(f.delta<=.004);
 const a=auditFit(anchor,lods,f,t);assert.ok(a.minGap>=-.0001);assert.ok(a.maxRadius<=f.radius+1e-8);
 }
});
test("reject unsuitable terrain and incompatible LOD support",()=>{
 const cases=[[terrain(x=>x*Math.tan(40*Math.PI/180)),"slope"],[terrain(()=>0,1,true),"mask"],[terrain(()=>0,1,false,.01),"mask"],[terrain(()=>0,.02),"footprint"],[terrain((x,z)=>2*(x*x+z*z)),"relief"]];
 for(const [t,reason] of cases){const f=fitLitterAnchor(anchor,lods,t);assert.equal(f.accepted,false);assert.equal(f.reason,reason);}
 const raised=tri.map(t=>t.map(([x,y,z])=>[x,y+.01,z]));
 assert.equal(fitLitterAnchor(anchor,[tri,raised,tri],terrain(()=>0)).reason,"lod-contact");
});

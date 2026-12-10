import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {screenFootprint,planScreen,cameraAt} from "./m35-litter-budget-screen.mjs";
import {planScreenStable} from "./m35-litter-budget-screen-stable.mjs";
import {worldAnchor} from "./m35-litter-world-adapter.mjs";
import {fitLitterAnchor} from "./m35-litter-terrain-fit.mjs";
const cal=JSON.parse(readFileSync(new URL("../../docs/art/M35-LITTER-SCREEN-CALIBRATION.json",import.meta.url),"utf8")).calibration;
const a={id:0,kind:"leaf",variant:"curled",cost:[240,56,12],x:.1,z:.1,yaw:.7,scale:1,layer:0};
const profile={width:1266,height:585,fovY:55};
const tri=[[[-.05,0,-.05],[.05,0,-.05],[0,0,.05]]],lods=[tri,tri,tri];
const provider=(ox,oy,oz)=>{const height=(x,z)=>oy+.2*(x-ox)+.1*(z-oz);return {height,sample:(x,z)=>({height:height(x,z),blocked:false,waterDepth:0,clearance:1})}};
test("fitted slope transform is translation invariant",()=>{
 const shift=[300,5,-95],t=provider(0,0,0),u=provider(...shift),b={...a,x:a.x+shift[0],z:a.z+shift[2]};
 const fa=fitLitterAnchor(a,lods,t),fb=fitLitterAnchor(b,lods,u);assert.ok(fa.accepted&&fb.accepted);
 const x=worldAnchor(a,fa),y=worldAnchor(b,fb);
 for(let i=0;i<181;i++){const c=cameraAt(i,profile),d={...c,x:c.x+shift[0],y:c.y+shift[1],z:c.z+shift[2],targetX:c.targetX+shift[0],targetY:c.targetY+shift[1],targetZ:c.targetZ+shift[2]};const p=screenFootprint(x,cal,c),q=screenFootprint(y,cal,d);assert.equal(p.visible,q.visible);assert.ok(Math.abs(p.area-q.area)<1e-6*Math.max(1,p.area));assert.deepEqual(planScreen([x],cal,c).lods,planScreen([y],cal,d).lods)}
 assert.throws(()=>worldAnchor(a,{accepted:false}));
 assert.throws(()=>screenFootprint({...x,worldTransform:{position:[0,0,0],basis:[[1,0,0],[1,0,0],[0,0,1]]}},cal,cameraAt(0,profile)));
});

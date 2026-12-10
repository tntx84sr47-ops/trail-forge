import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {makeAnchors} from "./m35-litter-budget-policy.mjs";
import {screenFootprint,planScreen,cameraAt} from "./m35-litter-budget-screen.mjs";
import {planScreenStable} from "./m35-litter-budget-screen-stable.mjs";
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),"utf8"));
const f=read("./m35-litter-density-kit/metrics.json");
const c=read("../../docs/art/M35-LITTER-SCREEN-CALIBRATION.json").calibration;
const profiles=read("../../docs/art/M35-LITTER-SCREEN-METRICS.json").profiles;
const paths={leaf:"m35-decayed-leaf-kit/leaves.gltf",stone:"m35-sculpted-stone-kit/stones.gltf",twig:"m35-collared-twig-kit/twigs.gltf",needle:"m35-litter-micro-needle-kit/needles.gltf"};
const costs=Object.fromEntries(Object.entries(paths).map(([k,p])=>{const d=read("./"+p);return [k,Object.fromEntries(d.meshes.map(m=>[m.name,m.primitives.reduce((s,q)=>s+d.accessors[q.indices].count/3,0)]))]}));
const anchors=makeAnchors(f.placements,costs);
test("offscreen, render scale, exact coarse floor",()=>{
 const camera={x:0,y:.5,z:0,targetX:0,targetY:1,targetZ:0,width:1266,height:585,fovY:55};
 assert.ok(anchors.every(a=>!screenFootprint(a,c,camera).visible));
 assert.equal(planScreen(anchors,c,camera).triangles,1692);
 assert.throws(()=>planScreen(anchors,c,camera,{cap:1691}));
 const low=cameraAt(70,profiles[0]),high=cameraAt(70,profiles[1]);
 for(const a of anchors)assert.ok(screenFootprint(a,c,high).area>=screenFootprint(a,c,low).area);
});
test("stable policy preserves accounting and caps voluntary changes",()=>{
 for(const profile of profiles)for(const cap of [4514,6000]){
 let previous=null;
 for(let frame=0;frame<181;frame++){
 const camera=cameraAt(frame,profile),p=planScreenStable(anchors,c,camera,{cap,previous,frame});
 assert.ok(p.triangles<=cap);assert.equal(p.triangles,128+anchors.reduce((s,a)=>s+a.cost[p.lods[a.id]],0));
 assert.equal(p.counts.reduce((s,v)=>s+v,0),160);assert.equal(p.offscreenFine,0);assert.ok(p.changes-p.forced<=4);
 if(previous){assert.equal(p.changes,anchors.filter(a=>p.lods[a.id]!==previous.lods[a.id]).length);for(const a of anchors)assert.ok(p.lastChanged[a.id]<=frame);}
 previous=p;
 }
 }
 const camera=cameraAt(100,profiles[0]),previous=planScreenStable(anchors,c,camera,{cap:6000});
 const p=planScreenStable(anchors,c,camera,{cap:1692,previous,frame:1});assert.equal(p.triangles,1692);assert.equal(p.counts[2],160);
});

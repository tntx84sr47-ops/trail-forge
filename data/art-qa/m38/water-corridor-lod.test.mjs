import assert from 'node:assert/strict';
import {waterCorridorPlan} from './water-corridor-lod.mjs';
export function testWaterCorridor(){
 let checks=0;const ok=v=>{checks++;assert.ok(v,'corridor '+checks)};
 const n=21,c=2,w={minX:0,minZ:0,maxX:40,maxZ:40};
 const g={n,c,w,at:()=>0,heightAt:()=>0,normal:()=>[0,1,0]};
 // Triangle spans an internal tile edge; both intersected tiles must remain fine.
 const water={lake:{p:[18,1,2,22,1,2,18,1,4]},rivers:{p:[]}};
 const a=waterCorridorPlan(g,water,{size:10,bufferM:0,maxErrorM:.25});
 ok(a.waterTiles===2);ok(a.rows.filter(r=>r.step===1).length===2);
 ok(a.rows.find(r=>r.x===0&&r.z===0).step===1);
 ok(a.rows.find(r=>r.x===10&&r.z===0).step===1);
 ok(a.mesh.outerBoundaryEdges===80);ok(a.mesh.triangles===480);
 const b=waterCorridorPlan(g,water,{size:10,bufferM:0,maxErrorM:.25,prior:[{x:0,z:10,reason:['building']}]});
 ok(b.protectedTiles===3);ok(b.mesh.triangles===640);
 // Contact with the tile boundary is conservatively protected on both sides.
 const edge={lake:{p:[20,1,2,20,1,4,21,1,2]},rivers:{p:[]}};
 ok(waterCorridorPlan(g,edge,{size:10,bufferM:0}).waterTiles===2);
 for(const options of [{size:3},{bufferM:-1},{maxErrorM:0}]){let threw=false;try{waterCorridorPlan(g,water,options)}catch{threw=true}ok(threw);}
 return {checks};
}
console.log(JSON.stringify(testWaterCorridor()));

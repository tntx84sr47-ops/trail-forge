import assert from 'node:assert/strict';
import {partitionCorridor,cameraPlanes,boxPossiblyVisible,corridorView} from './corridor-spatial-culling.mjs';
export function testSpatialCulling(){
 let checks=0;const ok=v=>{checks++;assert.ok(v,'spatial culling '+checks)};
 const m={p:[0,0,0,1,0,0,0,0,1,2,0,0,2,0,1],norm:Array.from({length:5},()=>[0,1,0]).flat(),uv:[0,0,1,0,0,1,2,0,2,1],indices:[0,2,1,1,2,4,1,4,3]};
 const before=JSON.stringify(m),chunks=partitionCorridor(m,{minX:0,maxX:2,minZ:0,maxZ:2},1);
 ok(JSON.stringify(m)===before);ok(chunks.reduce((s,c)=>s+c.triangles,0)===3);
 const ids=chunks.flatMap(c=>c.sourceTriangles).sort((a,b)=>a-b);ok(ids.join()==='0,1,2');
 for(const c of chunks)for(let i=0;i<c.indices.length;i++)ok(c.sourceVertices[c.indices[i]]===m.indices[c.sourceTriangles[Math.floor(i/3)]*3+i%3]);
 const cam={eye:[0,0,0],target:[0,0,1],fovY:90,aspect:1,near:1,far:10},planes=cameraPlanes(cam);
 const box=(min,max)=>({min,max,triangles:1,vertices:3});
 const a=box([-.1,-.1,2],[.1,.1,3]),b=box([-.1,-.1,-3],[.1,.1,-2]),c=box([0,0,11],[1,1,12]),d=box([5,0,2],[6,1,3]),e=box([-1,-1,.5],[1,1,2]);
 for(const q of [a,e])ok(boxPossiblyVisible(q,planes));
 for(const q of [b,c,d])ok(!boxPossiblyVisible(q,planes));
 const v=corridorView([a,b,c,d,e],cam);ok(v.blocks===2&&v.triangles===2&&v.vertices===6);
 // If any sampled point is in the frustum, its containing box cannot be rejected.
 for(let i=0;i<2000;i++){
  const z=1+(i%90)/10,x=Math.sin(i*1.7)*z*.99,y=Math.cos(i*.9)*z*.99;
  const q=box([x-.3,y-.3,z-.3],[x+.3,y+.3,z+.3]);ok(boxPossiblyVisible(q,planes));
 }
 for(const invalid of [0,-1,NaN]){let rejected=false;try{partitionCorridor(m,{minX:0,maxX:2,minZ:0,maxZ:2},invalid)}catch{rejected=true}ok(rejected);}
 return {checks};
}
console.log(JSON.stringify(testSpatialCulling()));

// Offline review export; one glTF mesh node per spatial block, shared material.
// Source precision is retained until the existing encoder writes Float32.
import {partitionCorridor} from './corridor-spatial-culling.mjs';
import {terrainReviewGltf} from './golden-landscape-review.mjs';
export function corridorSpatialGltf(g,mesh,encode,{span=60}={}){
 const chunks=partitionCorridor(mesh,g.w,span),doc={asset:{version:'2.0',generator:'M3.8 spatial corridor review'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],buffers:[],bufferViews:[],accessors:[],extras:{reviewOnly:true,notRuntime:true,spanM:span,sourceTriangles:mesh.triangles}};
 for(const c of chunks){
  const attrs=(a,k)=>c.sourceVertices.flatMap(i=>a.slice(i*k,i*k+k));
  const patch={p:attrs(mesh.p,3),norm:attrs(mesh.norm,3),uv:attrs(mesh.uv,2),indices:c.indices,step:'adaptive'};
  const name='Corridor_'+c.x+'_'+c.z,d=terrainReviewGltf(g,patch,encode,{name});
  if(!doc.materials.length)doc.materials.push(d.materials[0]);
  const b=doc.buffers.length,v=doc.bufferViews.length,a=doc.accessors.length;
  doc.buffers.push(...d.buffers);doc.bufferViews.push(...d.bufferViews.map(x=>({...x,buffer:x.buffer+b})));doc.accessors.push(...d.accessors.map(x=>({...x,bufferView:x.bufferView+v})));
  const p=d.meshes[0].primitives[0],primitive={...p,attributes:Object.fromEntries(Object.entries(p.attributes).map(([k,i])=>[k,i+a])),indices:p.indices+a,material:0};
  const meshId=doc.meshes.push({primitives:[primitive]})-1;
  doc.scenes[0].nodes.push(doc.nodes.push({name,mesh:meshId,extras:{min:c.min,max:c.max,triangles:c.triangles}})-1);
 }
 return {doc,chunks};
}

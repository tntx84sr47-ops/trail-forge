/** node data/art-manifest/m34-timber-joinery-check.mjs [new-output-dir]
 * Exports review glTF with embedded buffers, external texture PNGs; two material groups.
 */
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {buildJoinery,JOINERY} from './m34-timber-joinery.mjs';
import {bakeMaterial} from './m34-portable-pbr.mjs';
import {png} from './m34-pbr-export.mjs';
const A=buildJoinery(),E=buildJoinery({exploded:true});let checks=0;
const ck=(v,m)=>{assert.ok(v,m);checks++};
ck(A.groups.length===2,'batches');ck(A.triangles===E.triangles,'same topology');
for(const g of A.groups){
 const e=E.groups.find(h=>h.material===g.material);
 ck(JSON.stringify(e.uv)===JSON.stringify(g.uv),'UV invariant');ck(JSON.stringify(e.normal)===JSON.stringify(g.normal),'normal invariant');
 for(let i=0;i<g.position.length;i+=9){
  const p=g.position.slice(i,i+3),q=g.position.slice(i+3,i+6),s=g.position.slice(i+6,i+9),u=q.map((v,k)=>v-p[k]),v=s.map((v,k)=>v-p[k]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  ck(n.reduce((s,v,k)=>s+v*g.normal[i+k],0)>0,'positive winding');
  const uv=g.uv.slice(i/3*2,i/3*2+6);
  ck(Math.abs((uv[2]-uv[0])*(uv[5]-uv[1])-(uv[3]-uv[1])*(uv[4]-uv[0]))>1e-9,'nondegenerate UV');
 }
}
for(const f of A.faces){ck(f.area>0,'nondegenerate');ck(f.material===((f.part==='post'?f.axis===1:f.axis===0)?'oak_endgrain':'oak_longgrain'),'grain');}
ck(JOINERY.clearance>0&&JOINERY.tenonHeight+2*JOINERY.clearance<JOINERY.postHeight&&JOINERY.tenonDepth+2*JOINERY.clearance<JOINERY.postDepth,'positive aperture clearance');
ck(JOINERY.shoulderGap>0&&JOINERY.projection>0,'assembly clearance');
console.log(JSON.stringify({checks,triangles:A.triangles,vertices:A.vertices,materials:A.groups.length}));
const out=process.argv[2];
if(out){
 mkdirSync(out);
 const materials=A.groups.map(g=>{
  const m=bakeMaterial(g.material,256,4,42,.5);
  for(const k of ['albedo','normal','orm'])writeFileSync(join(out,g.material+'-'+k+'.png'),png(m[k],256,k==='albedo'),{flag:'wx'});
  return g.material;
 });
 for(const model of [A,E]){
  const doc={asset:{version:'2.0',generator:'Trail Frontier M34 joinery review'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[]}],buffers:[],bufferViews:[],accessors:[],materials:[],images:[],textures:[],samplers:[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497}]};
  const chunks=[];let offset=0;
  function accessor(values,type,target){
   const buf=Buffer.alloc(values.length*4);values.forEach((x,i)=>buf.writeFloatLE(x,i*4));const v=doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:buf.length,target})-1;
   offset+=buf.length;chunks.push(buf);const dim=type==='VEC3'?3:2,a={bufferView:v,componentType:5126,count:values.length/dim,type};
   if(target===34962&&type==='VEC3'){a.min=Array.from({length:3},(_,k)=>Math.min(...values.filter((_,i)=>i%3===k)));a.max=Array.from({length:3},(_,k)=>Math.max(...values.filter((_,i)=>i%3===k)));}
   return doc.accessors.push(a)-1;
  }
  for(const g of model.groups){
   const textures={};for(const k of ['albedo','normal','orm']){const source=doc.images.push({uri:g.material+'-'+k+'.png'})-1;textures[k]=doc.textures.push({source,sampler:0})-1;}
   const material=doc.materials.push({name:g.material,pbrMetallicRoughness:{baseColorTexture:{index:textures.albedo},metallicRoughnessTexture:{index:textures.orm},metallicFactor:1,roughnessFactor:1},normalTexture:{index:textures.normal},occlusionTexture:{index:textures.orm}})-1;
   doc.meshes[0].primitives.push({attributes:{POSITION:accessor(g.position,'VEC3',34962),NORMAL:accessor(g.normal,'VEC3',34962),TEXCOORD_0:accessor(g.uv,'VEC2',34962)},material,mode:4});
  }
  const buffer=Buffer.concat(chunks);doc.buffers.push({byteLength:buffer.length,uri:'data:application/octet-stream;base64,'+buffer.toString('base64')});doc.asset.extras={mode:model.mode,dimensions:JOINERY,notes:'visual study; no peg bore or structural strength validation'};
  writeFileSync(join(out,model.mode+'.gltf'),JSON.stringify(doc),{flag:'wx'});
 }
}

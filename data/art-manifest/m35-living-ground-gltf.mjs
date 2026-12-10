// V10.7-ART isolated glTF living geometry candidate, with explicit local datum.
// Uses V10.6 maps; no native integration. Both displayed LODs are study objects.
import {livingGroundMesh} from "./m35-living-ground.mjs";
import {buildRefinedTangents} from "./m35-refined-tangent.mjs";
import {bakeRefinedMaterial} from "./m35-refined-material.mjs";
import {encodeRefinedPng,bytesToBase64} from "./m35-refined-textured-gltf.mjs";
export function buildLivingGroundGltf(size=128,seed=42){
 const doc={asset:{version:"2.0",generator:"Trail Frontier M3.5 V10.7-ART"},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],images:[],textures:[],samplers:[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497},{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}],accessors:[],bufferViews:[],buffers:[]};
 const bytes=[],metrics=[];
 for(const [i,kind] of ["bark","leaf"].entries()){
  const m=bakeRefinedMaterial(kind,size,seed),ids=[];
  for(const [j,map] of [m.albedo,m.normal,m.orm].entries()){
   const source=doc.images.push({name:kind+"-"+["basecolor","normal","orm"][j],uri:"data:image/png;base64,"+bytesToBase64(encodeRefinedPng(size,size,map,j===0))})-1;
   ids.push(doc.textures.push({source,sampler:i})-1);
  }
  doc.materials.push({name:kind+" living",doubleSided:i===1,pbrMetallicRoughness:{baseColorTexture:{index:ids[0]},metallicRoughnessTexture:{index:ids[2]},metallicFactor:1,roughnessFactor:1},normalTexture:{index:ids[1]},occlusionTexture:{index:ids[2]}});
 }
 function accessor(values,components,componentType,target,bounds=false){
  while(bytes.length%4)bytes.push(0);
  const byteOffset=bytes.length,width=componentType===5126?4:2,buffer=new ArrayBuffer(values.length*width),dv=new DataView(buffer);
  values.forEach((v,i)=>{if(!Number.isFinite(v))throw Error("invalid value");if(width===4)dv.setFloat32(i*4,v,true);else{if(!Number.isInteger(v)||v<0||v>65535)throw Error("invalid index");dv.setUint16(i*2,v,true);}});
  for(const v of new Uint8Array(buffer))bytes.push(v);
  const bufferView=doc.bufferViews.push({buffer:0,byteOffset,byteLength:buffer.byteLength,target})-1;
  const a={bufferView,componentType,count:values.length/components,type:components===1?"SCALAR":"VEC"+components};
  if(bounds){a.min=Array(components).fill(Infinity);a.max=Array(components).fill(-Infinity);values.forEach((v,i)=>{const j=i%components,x=width===4?Math.fround(v):v;a.min[j]=Math.min(a.min[j],x);a.max[j]=Math.max(a.max[j],x);});}
  return doc.accessors.push(a)-1;
 }
 for(const [i,kind] of ["root_fan","leaf_litter"].entries())for(const lod of [0,1]){
  const m=livingGroundMesh(kind,seed,lod),{tangents}=buildRefinedTangents(m),name=kind+"_living_lod"+lod;
  const attributes={POSITION:accessor(m.positions,3,5126,34962,true),NORMAL:accessor(m.normals,3,5126,34962),TANGENT:accessor(tangents,4,5126,34962),TEXCOORD_0:accessor(m.uv,2,5126,34962)};
  const mesh=doc.meshes.push({name,primitives:[{attributes,indices:accessor(m.indices,1,5123,34963,true),material:i,mode:4}],extras:{groundDatum:m.groundDatum,placement:i?"surface":"datum-anchored; preserve buried ends"}})-1;
  doc.scenes[0].nodes.push(doc.nodes.push({name,mesh,translation:[i*1.5,0,lod*1.2]})-1);
  metrics.push({name,vertices:m.positions.length/3,triangles:m.indices.length/3});
 }
 while(bytes.length%4)bytes.push(0);
 doc.buffers.push({byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+bytesToBase64(bytes)});
 return {doc,metrics};
}

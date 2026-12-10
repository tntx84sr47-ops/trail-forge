// V10.5 UV-ready portable study. Materials are untextured placeholders.
import {prepareRefinedGround} from "./m35-refined-surface.mjs";
const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function encode64(bytes){
 let s="";for(let i=0;i<bytes.length;i+=3){const x=(bytes[i]<<16)|((bytes[i+1]||0)<<8)|(bytes[i+2]||0);
 s+=alphabet[x>>18]+alphabet[(x>>12)&63]+(i+1<bytes.length?alphabet[(x>>6)&63]:"=")+(i+2<bytes.length?alphabet[x&63]:"=");}
 return s;
}
export function buildRefinedSurfaceGltf(seed=42){
 const doc={asset:{version:"2.0",generator:"Trail Frontier M3.5 V10.5"},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[
  {name:"root bark UV placeholder",pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.86}},
  {name:"root endgrain UV placeholder",pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.9}},
  {name:"leaf litter UV placeholder",doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.88}}
 ],accessors:[],bufferViews:[],buffers:[]};
 const bytes=[],metrics=[];
 function accessor(values,components,componentType,target,bounds=false){
  if(values.length%components||!values.length)throw Error("invalid accessor");
  while(bytes.length%4)bytes.push(0);
  const byteOffset=bytes.length,width=componentType===5126?4:2,buffer=new ArrayBuffer(values.length*width),dv=new DataView(buffer);
  values.forEach((v,i)=>{
   if(!Number.isFinite(v))throw Error("nonfinite accessor");
   if(componentType===5126)dv.setFloat32(i*4,v,true);
   else {if(!Number.isInteger(v)||v<0||v>65535)throw Error("invalid index");dv.setUint16(i*2,v,true);}
  });
  for(const v of new Uint8Array(buffer))bytes.push(v);
  const bufferView=doc.bufferViews.push({buffer:0,byteOffset,byteLength:buffer.byteLength,target})-1;
  const a={bufferView,componentType,count:values.length/components,type:components===1?"SCALAR":"VEC"+components};
  if(bounds){a.min=Array(components).fill(Infinity);a.max=Array(components).fill(-Infinity);values.forEach((v,i)=>{const j=i%components,v32=Math.fround(v);a.min[j]=Math.min(a.min[j],v32);a.max[j]=Math.max(a.max[j],v32);});}
  return doc.accessors.push(a)-1;
 }
 for(const [ki,kind] of ["root_fan","leaf_litter"].entries())for(const lod of [0,1]){
  const m=prepareRefinedGround(kind,seed,lod),name=kind+"_lod"+lod;
  const attributes={POSITION:accessor(m.positions,3,5126,34962,true),NORMAL:accessor(m.normals,3,5126,34962),COLOR_0:accessor(m.colors,3,5126,34962),TEXCOORD_0:accessor(m.uv,2,5126,34962)};
  const primitive=(indices,material)=>({attributes,indices:accessor(indices,1,5123,34963),material,mode:4});
  const primitives=[primitive(m.sideIndices,ki?2:0)];
  if(m.capIndices.length)primitives.push(primitive(m.capIndices,1));
  const mesh=doc.meshes.push({name,primitives})-1;
  doc.scenes[0].nodes.push(doc.nodes.push({name,mesh,translation:[ki*1.5,0,lod*1.2]})-1);
  metrics.push({name,vertices:m.positions.length/3,triangles:m.indices.length/3,primitives:primitives.length});
 }
 while(bytes.length%4)bytes.push(0);
 doc.buffers.push({byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+encode64(bytes)});
 return {doc,metrics};
}

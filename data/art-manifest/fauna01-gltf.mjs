// Portable glTF 2.0, one opaque material, no engine dependencies.
import { buildFauna } from "./fauna01-mesh.mjs";
export function faunaGltf(mesh){
 const arrays=[Float32Array.from(mesh.positions),Float32Array.from(mesh.normals),Float32Array.from(mesh.colors),Uint16Array.from(mesh.indices)];
 const size=arrays.reduce((s,a)=>s+a.byteLength,0),bytes=new Uint8Array(size);let offset=0;
 const views=arrays.map((a,i)=>{const start=offset;const d=new DataView(bytes.buffer);for(let j=0;j<a.length;j++){if(i===3)d.setUint16(offset,a[j],true);else d.setFloat32(offset,a[j],true);offset+=a.BYTES_PER_ELEMENT}return {buffer:0,byteOffset:start,byteLength:a.byteLength,target:i===3?34963:34962}});
 const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";let encoded="";for(let i=0;i<bytes.length;i+=3){const x=bytes[i],y=bytes[i+1]??0,z=bytes[i+2]??0;encoded+=alphabet[x>>2]+alphabet[((x&3)<<4)|(y>>4)]+(i+1<bytes.length?alphabet[((y&15)<<2)|(z>>6)]:"=")+(i+2<bytes.length?alphabet[z&63]:"=");}
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<arrays[0].length;i++){const q=i%3;min[q]=Math.min(min[q],arrays[0][i]);max[q]=Math.max(max[q],arrays[0][i])}
 return {asset:{version:"2.0",generator:"Trail Frontier FAUNA-01"},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name:mesh.kind+"_"+mesh.tier}],meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,COLOR_0:2},indices:3,material:0,mode:4}]}],materials:[{name:"Fauna linear vertex pigment",pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:.84}}],buffers:[{byteLength:size,uri:"data:application/octet-stream;base64,"+encoded}],bufferViews:views,accessors:[{bufferView:0,componentType:5126,count:arrays[0].length/3,type:"VEC3",min,max},{bufferView:1,componentType:5126,count:arrays[1].length/3,type:"VEC3"},{bufferView:2,componentType:5126,count:arrays[2].length/3,type:"VEC3"},{bufferView:3,componentType:5123,count:arrays[3].length,type:"SCALAR"}],extras:{source:"original procedural study",kind:mesh.kind,tier:mesh.tier,parts:mesh.parts,staticPose:true}};
}
export const exportFauna=(kind,tier)=>faunaGltf(buildFauna(kind,tier));

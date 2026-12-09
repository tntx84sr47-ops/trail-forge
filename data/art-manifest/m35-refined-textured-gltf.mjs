// V10.6 isolated portable material study. No runtime changes.
// PNG uses lossless uncompressed DEFLATE for dependency-free reproducibility.
import {buildRefinedSurfaceGltf} from "./m35-refined-surface-gltf.mjs";
import {refinedTangentMesh} from "./m35-refined-tangent.mjs";
import {SURFACE_KINDS,bakeRefinedMaterial} from "./m35-refined-material.mjs";
const b64chars="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
export function bytesToBase64(bytes){
 let s="";for(let i=0;i<bytes.length;i+=3){const x=(bytes[i]<<16)|((bytes[i+1]||0)<<8)|(bytes[i+2]||0);
 s+=b64chars[x>>18]+b64chars[(x>>12)&63]+(i+1<bytes.length?b64chars[(x>>6)&63]:"=")+(i+2<bytes.length?b64chars[x&63]:"=");}
 return s;
}
function fromBase64(s){const a=[];for(let i=0;i<s.length;i+=4){const x=(b64chars.indexOf(s[i])<<18)|(b64chars.indexOf(s[i+1])<<12)|((b64chars.indexOf(s[i+2])&63)<<6)|(b64chars.indexOf(s[i+3])&63);a.push(x>>16&255);if(s[i+2]!=="=")a.push(x>>8&255);if(s[i+3]!=="=")a.push(x&255);}return a;}
const be=x=>[x>>>24&255,x>>>16&255,x>>>8&255,x&255];
function crc(a){let c=0xffffffff;for(const b of a){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function chunk(type,data){const name=Array.from(type,x=>x.charCodeAt(0)),a=name.concat(Array.from(data));return be(data.length).concat(a,be(crc(a)));}
export function encodeRefinedPng(w,h,rgba,srgb=false){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>2048||h>2048||rgba.length!==w*h*4)throw Error("invalid image");
 const raw=[];let a=1,b=0;
 for(let y=0;y<h;y++){raw.push(0);for(let x=0;x<w;x++){const i=(y*w+x)*4;if(rgba[i+3]!==255)throw Error("expected opaque image");raw.push(rgba[i],rgba[i+1],rgba[i+2]);}}
 for(const v of raw){a=(a+v)%65521;b=(b+a)%65521;}
 let z=[0x78,0x01];for(let i=0;i<raw.length;i+=65535){const len=Math.min(65535,raw.length-i),inv=(~len)&65535;z=z.concat([i+len===raw.length?1:0,len&255,len>>8,inv&255,inv>>8],raw.slice(i,i+len));}
 z=z.concat(be((b<<16)|a));
 return Uint8Array.from([137,80,78,71,13,10,26,10].concat(chunk("IHDR",be(w).concat(be(h),[8,2,0,0,0])),srgb?chunk("sRGB",[0]):[],chunk("IDAT",z),chunk("IEND",[])));
}
export function buildTexturedRefinedGltf(size=128,seed=42){
 const {doc,metrics}=buildRefinedSurfaceGltf(seed),bytes=fromBase64(doc.buffers[0].uri.split(",")[1]);
 doc.asset.generator="Trail Frontier M3.5 V10.6";
 doc.images=[];doc.textures=[];doc.samplers=[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497},{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}];
 for(const [i,kind] of SURFACE_KINDS.entries()){
  const m=bakeRefinedMaterial(kind,size,seed),maps=[m.albedo,m.normal,m.orm],ids=[];
  for(let j=0;j<3;j++){
   const png=encodeRefinedPng(size,size,maps[j],j===0),index=doc.images.length;
   doc.images.push({name:kind+"-"+["basecolor","normal","orm"][j],uri:"data:image/png;base64,"+bytesToBase64(png)});
   ids.push(doc.textures.push({sampler:i===0?0:1,source:index})-1);
  }
  const material=doc.materials[i];material.name=kind+" V10.6 procedural";
  material.pbrMetallicRoughness={baseColorTexture:{index:ids[0]},metallicRoughnessTexture:{index:ids[2]},metallicFactor:1,roughnessFactor:1};
  material.normalTexture={index:ids[1]};material.occlusionTexture={index:ids[2]};
 }
 for(let i=0;i<4;i++){
  const mesh=refinedTangentMesh(i<2?"root_fan":"leaf_litter",seed,i%2);
  while(bytes.length%4)bytes.push(0);const byteOffset=bytes.length,buf=new ArrayBuffer(mesh.tangents.length*4),d=new DataView(buf);
  mesh.tangents.forEach((v,j)=>d.setFloat32(j*4,v,true));for(const v of new Uint8Array(buf))bytes.push(v);
  const bufferView=doc.bufferViews.push({buffer:0,byteOffset,byteLength:buf.byteLength,target:34962})-1;
  const index=doc.accessors.push({bufferView,componentType:5126,count:mesh.tangents.length/4,type:"VEC4"})-1;
  // The old dark linear vertex colors would double-tint the authored albedo.
  // Keep old buffer for backward study layout; omit COLOR_0 on textured primitives.
  for(const p of doc.meshes[i].primitives){delete p.attributes.COLOR_0;p.attributes.TANGENT=index;}
 }
 doc.buffers[0]={byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+bytesToBase64(bytes)};
 return {doc,metrics,size};
}

import {buildDeer} from "./fauna02-deer-mesh.mjs";
import {deerCoatMesh} from "./fauna02-deer-coat-mesh.mjs";
import {deerAtlas} from "./fauna02-deer-coat-atlas.mjs";
import {exportDeer} from "./fauna02-deer-gltf.mjs";
import {deerPortablePose,deerDeltaClips} from "./fauna02-deer-motion-gltf.mjs";
export function coatBase64(bytes){const a="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",out=[];for(let i=0;i<bytes.length;i+=3){const x=bytes[i],y=bytes[i+1]??0,z=bytes[i+2]??0;out.push(a[x>>2]+a[((x&3)<<4)|(y>>4)]+(i+1<bytes.length?a[((y&15)<<2)|(z>>6)]:"=")+(i+2<bytes.length?a[z&63]:"="));}return out.join("");}
export function coatPng(rgb,width,height,deflate){
 if(rgb.length!==width*height*3)throw Error("RGB size");
 const be=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255],raw=new Uint8Array(height*(width*3+1));for(let y=0;y<height;y++)raw.set(rgb.subarray(y*width*3,(y+1)*width*3),y*(width*3+1)+1);
 function store(a){let sum=1,b=0;for(const v of a){sum=(sum+v)%65521;b=(b+sum)%65521;}const out=new Uint8Array(a.length+6+5*Math.ceil(a.length/65535));let j=0;out[j++]=0x78;out[j++]=0x01;for(let i=0;i<a.length;i+=65535){const n=Math.min(65535,a.length-i),nn=(~n)&65535;out[j++]=i+n===a.length?1:0;out[j++]=n&255;out[j++]=n>>8;out[j++]=nn&255;out[j++]=nn>>8;out.set(a.subarray(i,i+n),j);j+=n;}out.set(be((b<<16)|sum),j);return out;}
 const crcTable=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
 function chunk(name,data){const out=new Uint8Array(data.length+12),tag=Array.from(name,c=>c.charCodeAt(0));out.set(be(data.length),0);out.set(tag,4);out.set(data,8);let crc=0xffffffff;for(let i=4;i<out.length-4;i++)crc=crcTable[(crc^out[i])&255]^(crc>>>8);out.set(be((crc^0xffffffff)>>>0),out.length-4);return out;}
 const parts=[Uint8Array.of(137,80,78,71,13,10,26,10),chunk("IHDR",Uint8Array.of(...be(width),...be(height),8,2,0,0,0)),chunk("IDAT",deflate?deflate(raw):store(raw)),chunk("IEND",new Uint8Array())],out=new Uint8Array(parts.reduce((s,a)=>s+a.length,0));let off=0;for(const a of parts){out.set(a,off);off+=a.length;}return out;
}
export function exportCoatAtlas(atlas,{fps=60,deflate}={}){
 const m=atlas.mesh,g=exportDeer(m,deerPortablePose,{fps,clips:["walk","trot","idle","alert","graze",...deerDeltaClips]});
 g.images=[atlas.baseColor,atlas.normal,atlas.orm].map((rgb,i)=>({name:["baseColor_sRGB","normal_linear","roughness_linear"][i],uri:"data:image/png;base64,"+coatBase64(coatPng(rgb,atlas.size,atlas.size,deflate))}));
 // Linear no-mip filter for tiny chart gutters until native chart/mipmap review.
 g.samplers=[{magFilter:9729,minFilter:9729,wrapS:33071,wrapT:33071}];g.textures=g.images.map((_,source)=>({source,sampler:0}));
 g.materials=[{name:"white-tailed deer "+atlas.variant,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:1,metallicRoughnessTexture:{index:2}},normalTexture:{index:1,scale:.85}}];
 g.extras={...g.extras,source:"FAUNA-02C original procedural UV atlas, facial relief and existing A/B skeleton and clips",variant:atlas.variant,seed:atlas.seed,atlasSize:atlas.size,chartPadding:atlas.pad,mipmapPolicy:"linear-no-mip review candidate"};
 return g;
}
export const makeDeerCoatGltf=(tier,options={})=>exportCoatAtlas(deerAtlas(deerCoatMesh(buildDeer(tier)),options),options);

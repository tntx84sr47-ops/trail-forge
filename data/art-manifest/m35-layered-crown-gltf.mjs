// V10.16-ART portable alpha-masked crowns, offline study.
import {TREE_FORMS} from "./m35-mature-trees.mjs";
import {layeredTree,crownAtlas} from "./m35-layered-crowns.mjs";
import {bytesToBase64} from "./m35-refined-textured-gltf.mjs";
const be=x=>[x>>>24&255,x>>>16&255,x>>>8&255,x&255];
function crc(a){let c=0xffffffff;for(const b of a){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function chunk(type,data){const name=Array.from(type,x=>x.charCodeAt(0)),a=name.concat(Array.from(data));return be(data.length).concat(a,be(crc(a)));}
export function encodeCrownPng(w,h,rgba,srgb=false){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>2048||h>2048||rgba.length!==w*h*4)throw Error("invalid image");
 const raw=[];let a=1,b=0;
 for(let y=0;y<h;y++){raw.push(0);for(let x=0;x<w;x++){const i=(y*w+x)*4;raw.push(rgba[i],rgba[i+1],rgba[i+2],rgba[i+3]);}}
 for(const v of raw){a=(a+v)%65521;b=(b+a)%65521;}
 let z=[0x78,0x01];for(let i=0;i<raw.length;i+=65535){const len=Math.min(65535,raw.length-i),inv=(~len)&65535;z=z.concat([i+len===raw.length?1:0,len&255,len>>8,inv&255,inv>>8],raw.slice(i,i+len));}
 z=z.concat(be((b<<16)|a));
 return Uint8Array.from([137,80,78,71,13,10,26,10].concat(chunk("IHDR",be(w).concat(be(h),[8,6,0,0,0])),srgb?chunk("sRGB",[0]):[],chunk("IDAT",z),chunk("IEND",[])));
}

const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,i)=>v-b[i]);
function normals(m){
 const n=new Float64Array(m.positions.length);
 for(let i=0;i<m.indices.length;i+=3){const ids=m.indices.slice(i,i+3),[a,b,c]=ids.map(j=>m.positions.slice(j*3,j*3+3)),q=cross(sub(b,a),sub(c,a));for(const j of ids)for(let k=0;k<3;k++)n[j*3+k]+=q[k];}
 for(const [a,b] of m.seams)for(let k=0;k<3;k++)n[a*3+k]=n[b*3+k]=n[a*3+k]+n[b*3+k];
 const out=[];for(let i=0;i<n.length;i+=3){const q=Array.from(n.slice(i,i+3)),l=Math.hypot(...q);if(l<1e-12)throw Error("zero normal");out.push(...q.map(v=>v/l));}return out;
}
export function layeredCrownGltf(seed=42,size=64,lod=1){
 const d={asset:{version:"2.0",generator:"Trail Frontier M3.5 V10.16-ART"},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[{name:"Wood vertex colors",doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.84}}],accessors:[],bufferViews:[],buffers:[]},bytes=[];
 function accessor(a,k,type,target,bounds=false){
  while(bytes.length%4)bytes.push(0);const offset=bytes.length,w=type===5126?4:2,b=new ArrayBuffer(a.length*w),v=new DataView(b);
  for(let i=0;i<a.length;i++){if(!Number.isFinite(a[i]))throw Error("invalid accessor");if(w===4)v.setFloat32(i*w,a[i],true);else{if(!Number.isInteger(a[i])||a[i]<0||a[i]>65535)throw Error("index overflow");v.setUint16(i*w,a[i],true);}}
  for(const x of new Uint8Array(b))bytes.push(x);
  const bufferView=d.bufferViews.push({buffer:0,byteOffset:offset,byteLength:b.byteLength,...(target?{target}:{})})-1,acc={bufferView,componentType:type,count:a.length/k,type:k===1?"SCALAR":"VEC"+k};
  if(bounds){acc.min=Array(k).fill(Infinity);acc.max=Array(k).fill(-Infinity);for(let i=0;i<a.length;i++){const x=w===4?Math.fround(a[i]):a[i],j=i%k;acc.min[j]=Math.min(acc.min[j],x);acc.max[j]=Math.max(acc.max[j],x);}}
  return d.accessors.push(acc)-1;
 }
 d.images=[];d.textures=[];d.samplers=[{magFilter:9729,minFilter:9729,wrapS:33071,wrapT:33071}];
 for(const [i,kind] of TREE_FORMS.entries()){
  const m=layeredTree(kind,seed,lod,"summer"),name=kind+"_lod"+lod,attributes={POSITION:accessor(m.positions,3,5126,34962,true),NORMAL:accessor(normals(m),3,5126,34962),TEXCOORD_0:accessor(m.uv,2,5126,34962),COLOR_0:accessor(m.colors,3,5126,34962)};
  const atlas=crownAtlas(kind,size,seed),image=d.images.push({name:kind+" foliage",uri:"data:image/png;base64,"+bytesToBase64(encodeCrownPng(size,size,atlas.rgba,true))})-1,texture=d.textures.push({source:image,sampler:0})-1,material=d.materials.push({name:kind+" alpha crown",doubleSided:true,alphaMode:"MASK",alphaCutoff:.5,pbrMetallicRoughness:{baseColorTexture:{index:texture},metallicFactor:0,roughnessFactor:.85}})-1;
  const mesh=d.meshes.push({name,primitives:[{attributes,indices:accessor(m.woodIndices,1,5123,34963,true),material:0,mode:4},{attributes,indices:accessor(m.leafIndices,1,5123,34963,true),material,mode:4}],extras:{kind,lod,radius:m.radius,height:m.height,season:"summer",crownMode:"layered"}})-1;
  d.scenes[0].nodes.push(d.nodes.push({name,mesh,translation:[i*20,0,lod*20]})-1);
 }
 while(bytes.length%4)bytes.push(0);d.buffers=[{byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+bytesToBase64(bytes)}];return d;
}

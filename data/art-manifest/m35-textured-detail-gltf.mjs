// V10.5b portable texture study, no runtime imports. Explicit tangent frame.
import {prepareRefinedGround} from "./m35-refined-surface.mjs";
import {DETAIL_MATERIALS,bakeDetailMaterial} from "./m35-detail-materials.mjs";
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function detailTangents(m){
 const n=m.positions.length/3,t=new Float64Array(n*3),b=new Float64Array(n*3);let degenerate=0;
 for(let k=0;k<m.indices.length;k+=3){
  const ids=m.indices.slice(k,k+3),[a,c,d]=ids.map(i=>m.positions.slice(i*3,i*3+3)),[u,v,w]=ids.map(i=>m.uv.slice(i*2,i*2+2)),e=c.map((x,j)=>x-a[j]),f=d.map((x,j)=>x-a[j]);
  const s=v[0]-u[0],q=v[1]-u[1],r=w[0]-u[0],p=w[1]-u[1],det=s*p-r*q;
  if(Math.abs(det)<1e-12){degenerate++;continue;}
  const weight=Math.hypot(...cross(e,f));
  const T=e.map((x,j)=>(x*p-f[j]*q)/det*weight),B=e.map((x,j)=>(f[j]*s-x*r)/det*weight);
  for(const id of ids)for(let j=0;j<3;j++){t[id*3+j]+=T[j];b[id*3+j]+=B[j];}
 }
 for(const [a,c] of m.seams)for(let j=0;j<3;j++){t[a*3+j]=t[c*3+j]=t[a*3+j]+t[c*3+j];b[a*3+j]=b[c*3+j]=b[a*3+j]+b[c*3+j];}
 const tangents=[];let fallback=0;
 for(let i=0;i<n;i++){
  const N=m.normals.slice(i*3,i*3+3),T=Array.from(t.slice(i*3,i*3+3)),B=Array.from(b.slice(i*3,i*3+3)),d=dot(N,T);let a=T.map((x,j)=>x-d*N[j]),l=Math.hypot(...a);
  if(l<1e-10){fallback++;a=cross(Math.abs(N[1])<.9?[0,1,0]:[1,0,0],N);l=Math.hypot(...a);}
  a=a.map(x=>x/l);tangents.push(...a,dot(cross(N,a),B)<0?-1:1);
 }
 return {tangents,degenerate,fallback};
}
const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
export function encodeDetail64(bytes){let s="";for(let i=0;i<bytes.length;i+=3){const x=(bytes[i]<<16)|((bytes[i+1]||0)<<8)|(bytes[i+2]||0);s+=alphabet[x>>18]+alphabet[(x>>12)&63]+(i+1<bytes.length?alphabet[(x>>6)&63]:"=")+(i+2<bytes.length?alphabet[x&63]:"=");}return s;}
// Deterministic PNG (stored DEFLATE), valid without Node or third-party code.
export function detailPng(width,height,rgba,srgb=false){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>1024||height>1024||rgba.length!==4*width*height)throw Error("bad PNG");
 const be=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];
 const chunk=(name,data)=>{const t=Array.from(name,c=>c.charCodeAt(0));let crc=-1;for(const arr of [t,data])for(const v of arr){crc^=v;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return [...be(data.length),...t,...data,...be((crc^-1)>>>0)];};
 const raw=new Uint8Array((4*width+1)*height);for(let y=0;y<height;y++)raw.set(rgba.subarray(y*width*4,(y+1)*width*4),y*(4*width+1)+1);
 let z=[0x78,1],a=1,b=0;for(let i=0;i<raw.length;i+=65535){const n=Math.min(65535,raw.length-i),inv=65535-n;z.push(i+n===raw.length?1:0,n&255,n>>8,inv&255,inv>>8);for(const v of raw.subarray(i,i+n)){z.push(v);a=(a+v)%65521;b=(b+a)%65521;}}z.push(...be((b<<16)|a));
 return Uint8Array.from([137,80,78,71,13,10,26,10,...chunk("IHDR",[...be(width),...be(height),8,6,0,0,0]),...(srgb?chunk("sRGB",[0]):[]),...chunk("IDAT",z),...chunk("IEND",[])]);
}
export function buildTexturedDetailGltf(size=128,seed=42){
 const doc={asset:{version:"2.0",generator:"Trail Frontier M3.5 V10.5b"},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[],buffers:[],images:[],textures:[],samplers:[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497},{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}]};
 const files={},bytes=[],metrics=[];
 for(const [i,kind] of DETAIL_MATERIALS.entries()){
  const maps=bakeDetailMaterial(kind,size,seed),tex={};
  for(const key of ["albedo","normal","orm"]){
   const uri="m35-detail-"+kind+"-"+key+".png";files[uri]=detailPng(size,size,maps[key],key==="albedo");
   const source=doc.images.push({uri})-1;tex[key]=doc.textures.push({source,sampler:i===0?0:1})-1;
  }
  doc.materials.push({name:kind,doubleSided:kind==="dry_leaf",pbrMetallicRoughness:{baseColorTexture:{index:tex.albedo},metallicRoughnessTexture:{index:tex.orm},metallicFactor:1,roughnessFactor:1},normalTexture:{index:tex.normal},occlusionTexture:{index:tex.orm}});
 }
 function accessor(values,components,type,target,bounds=false){
  while(bytes.length%4)bytes.push(0);const offset=bytes.length,b=new ArrayBuffer(values.length*(type===5126?4:2)),d=new DataView(b);
  values.forEach((v,i)=>{if(!Number.isFinite(v))throw Error("bad accessor");if(type===5126)d.setFloat32(i*4,v,true);else{if(!Number.isInteger(v)||v<0||v>65535)throw Error("bad index");d.setUint16(i*2,v,true);}});
  for(const v of new Uint8Array(b))bytes.push(v);
  const bufferView=doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:b.byteLength,target})-1,a={bufferView,componentType:type,count:values.length/components,type:components===1?"SCALAR":"VEC"+components};
  if(bounds){a.min=Array(components).fill(Infinity);a.max=Array(components).fill(-Infinity);values.forEach((v,i)=>{const j=i%components;v=Math.fround(v);a.min[j]=Math.min(a.min[j],v);a.max[j]=Math.max(a.max[j],v);});}
  return doc.accessors.push(a)-1;
 }
 for(const [i,kind] of ["root_fan","leaf_litter"].entries())for(const lod of [0,1]){
  const m=prepareRefinedGround(kind,seed,lod),t=detailTangents(m),name=kind+"_lod"+lod;
  // Omit old dark vertex colors so albedo isn't darkened twice.
  const attributes={POSITION:accessor(m.positions,3,5126,34962,true),NORMAL:accessor(m.normals,3,5126,34962),TEXCOORD_0:accessor(m.uv,2,5126,34962),TANGENT:accessor(t.tangents,4,5126,34962)};
  const primitive=(indices,material)=>({attributes,indices:accessor(indices,1,5123,34963,true),material,mode:4});
  const primitives=[primitive(m.sideIndices,i?2:0)];if(m.capIndices.length)primitives.push(primitive(m.capIndices,1));
  const mesh=doc.meshes.push({name,primitives})-1;doc.scenes[0].nodes.push(doc.nodes.push({name,mesh,translation:[i*1.5,0,lod*1.2]})-1);
  metrics.push({name,vertices:m.positions.length/3,triangles:m.indices.length/3,degenerateUV:t.degenerate,fallbackTangents:t.fallback});
 }
 while(bytes.length%4)bytes.push(0);doc.buffers.push({byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+encodeDetail64(bytes)});
 return {doc,files,metrics};
}

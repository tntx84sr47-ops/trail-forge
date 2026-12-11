// W2-09: portable single-material arch export. Uses stone-only finish to avoid painted fake joints on actual blocks.
import {buildShrineArch,archAudit} from './w2-09-shrine-arch.mjs';
import {rgbPng,base64} from './w2-09-limestone-material.mjs';
export function stoneMaps(size=128){
 const color=new Uint8Array(size*size*3),normal=new Uint8Array(color.length),orm=new Uint8Array(color.length),height=new Float32Array(size*size);
 const clamp=x=>Math.max(0,Math.min(1,x)),byte=x=>Math.round(255*clamp(x)),tau=Math.PI*2;
 const field=(u,v)=>.5+.17*Math.sin(tau*(3*u+2*v)+.8*Math.sin(tau*4*v))+.12*Math.cos(tau*(7*u-5*v))+.08*Math.sin(tau*(17*u+11*v))+.045*Math.cos(tau*(31*u-23*v));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)/size,v=(y+.5)/size,i=y*size+x,f=field(u,v);
  const grain=.035*Math.sin(tau*(53*u+39*v))*.8*Math.cos(tau*(41*u-51*v));
  const pore=Math.max(0,Math.sin(tau*(19*u+17*v))*.65+Math.cos(tau*(23*u-13*v))*.35-.68);
  const vein=Math.exp(-120*Math.pow(Math.sin(tau*(u+2*v)+.8*Math.sin(tau*v)),2))*.035;
  height[i]=.0028*(f-.5)+.0012*grain-.002*pore;
  color.set([.68,.65,.56].map((c,k)=>byte(c+(f-.5)*.19+grain-.045*pore+vein*(k===2?.6:1))),i*3);
  orm.set([byte(.96-.2*pore),byte(.79-.10*f+.07*pore),0],i*3);
 }
 const at=(x,y)=>height[((y+size)%size)*size+(x+size)%size],step=2/size;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const n=[-(at(x+1,y)-at(x-1,y))/(2*step),-(at(x,y+1)-at(x,y-1))/(2*step),1],l=Math.hypot(...n);
  normal.set(n.map(v=>byte(v/l*.5+.5)),(y*size+x)*3);
 }
 return {size,color,normal,orm};
}
export function exportArch({seed=913,lod=0}={}){
 const model=buildShrineArch({seed,lod}),audit=archAudit(model),map=new Map(),records=[],indices=[];
 for(const v of model.vertices){
  const row=[...v.p,...v.n,...v.uv,...v.t,...v.c].map(x=>Math.fround(Math.round(x*1e7)/1e7));
  const key=row.join(',');let i=map.get(key);
  if(i===undefined){i=records.length;map.set(key,i);records.push(row);}
  indices.push(i);
 }
 if(records.length>65535)throw Error('16 bit index limit');
 const vertexBytes=records.length*60,indexBytes=indices.length*2,bytes=new Uint8Array(vertexBytes+indexBytes),dv=new DataView(bytes.buffer);
 records.forEach((row,i)=>row.forEach((x,j)=>dv.setFloat32(i*60+j*4,x,true)));
 indices.forEach((i,j)=>dv.setUint16(vertexBytes+j*2,i,true));
 const min=[0,1,2].map(k=>records.reduce((m,v)=>Math.min(m,v[k]),Infinity)),max=[0,1,2].map(k=>records.reduce((m,v)=>Math.max(m,v[k]),-Infinity));
 const tex=stoneMaps(),name='w2_09_shrine_arch_lod'+lod;
 const attrs=[['VEC3',0],['VEC3',12],['VEC2',24],['VEC4',32],['VEC3',48]].map(([type,byteOffset])=>({bufferView:0,byteOffset,componentType:5126,count:records.length,type}));
 Object.assign(attrs[0],{min,max});
 const gltf={asset:{version:'2.0',generator:'Trail Frontier W2-09 arch study'},scene:0,scenes:[{nodes:[0]}],nodes:[{name,mesh:0}],meshes:[{name,primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2,TANGENT:3,COLOR_0:4},indices:5,material:0}]}],
 buffers:[{byteLength:bytes.length,uri:'data:application/octet-stream;base64,'+base64(bytes)}],
 bufferViews:[{buffer:0,byteOffset:0,byteLength:vertexBytes,byteStride:60,target:34962},{buffer:0,byteOffset:vertexBytes,byteLength:indexBytes,target:34963}],
 accessors:[...attrs,{bufferView:1,componentType:5123,count:indices.length,type:'SCALAR',min:[0],max:[records.length-1]}],
 images:[tex.color,tex.normal,tex.orm].map((a,i)=>({name:['stone_baseColor','stone_normal','stone_ORM'][i],uri:'data:image/png;base64,'+base64(rgbPng(tex.size,tex.size,a))})),samplers:[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497}],textures:[0,1,2].map(source=>({source,sampler:0})),
 materials:[{name:'limestone_stone_only',pbrMetallicRoughness:{baseColorTexture:{index:0},metallicRoughnessTexture:{index:2},metallicFactor:0,roughnessFactor:1},normalTexture:{index:1},occlusionTexture:{index:2}}],
 extras:{purpose:'isolated geometry/material study; no collision or runtime hooks',seed,lod,pieces:model.pieces,opening:model.opening}};
 return {gltf,audit:{...audit,indexedVertices:records.length,bytes:bytes.length,triangles:indices.length/3}};
}

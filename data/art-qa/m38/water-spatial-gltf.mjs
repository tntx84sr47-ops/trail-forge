// Split the exact packed review glTF into independent water mesh nodes.
// Separate review format: deliberately incompatible with the old two-node receipt/loader.
import {partitionCorridor} from './corridor-spatial-culling.mjs';
export function spatialWaterGltf(source,window,span,decode,encode){
 const doc={asset:{version:'2.0',generator:'M3.8 spatial water review'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],buffers:[],bufferViews:[],accessors:[],extras:{reviewOnly:true,nativeAcceptance:false,spanM:span,worldCoordinates:true,maskLayout:'normalized U8 VEC4',notRuntime:true}};
 const chunks=[];
 function read(id){
  const a=source.accessors[id],v=source.bufferViews[a.bufferView],b=source.buffers[v.buffer],width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],size={5121:1,5123:2,5125:4,5126:4}[a.componentType];
  if(!width||!size||a.sparse||a.byteOffset||v.byteOffset||v.byteLength!==a.count*width*size||b.byteLength!==v.byteLength||(v.byteStride&&v.byteStride!==width*size))throw Error('unexpected packed accessor');
  const bytes=decode(b.uri.split(',')[1]);if(bytes.length!==v.byteLength)throw Error('buffer length');return {a,bytes,width,size};
 }
 function numbers(row){const d=new DataView(row.bytes.buffer,row.bytes.byteOffset,row.bytes.byteLength);return Array.from({length:row.a.count*row.width},(_,i)=>row.a.componentType===5126?d.getFloat32(i*4,true):row.a.componentType===5123?d.getUint16(i*2,true):row.a.componentType===5125?d.getUint32(i*4,true):d.getUint8(i));}
 function put(bytes,a,target,stride){
  const b=doc.buffers.push({byteLength:bytes.length,uri:'data:application/octet-stream;base64,'+encode(bytes)})-1,v=doc.bufferViews.push({buffer:b,byteLength:bytes.length,target,...(stride?{byteStride:stride}:{})})-1;
  return doc.accessors.push({...a,bufferView:v})-1;
 }
 for(const kind of ['lake','rivers']){
  const node=source.nodes.find(n=>n.name===kind+'_water_review');if(!node)throw Error('missing water node');
  const prim=source.meshes[node.mesh].primitives[0],attrs=Object.fromEntries(Object.entries(prim.attributes).map(([k,i])=>[k,read(i)])),idx=read(prim.indices);
  const n=attrs.POSITION.a.count;
  if(Object.keys(attrs).sort().join(',')!=='COLOR_0,NORMAL,POSITION,TEXCOORD_0,_DEPTH,_FLOW,_WATER_MASK'||Object.values(attrs).some(r=>r.a.count!==n)||attrs._WATER_MASK.a.normalized!==true)throw Error('attribute layout');
  const parts=partitionCorridor({p:numbers(attrs.POSITION),norm:numbers(attrs.NORMAL),uv:numbers(attrs.TEXCOORD_0),indices:numbers(idx)},window,span);
  const material=doc.materials.push(JSON.parse(JSON.stringify(source.materials[prim.material])))-1;
  for(const c of parts){
   const at={};
   for(const [k,r] of Object.entries(attrs)){
    const stride=r.width*r.size,bytes=new Uint8Array(c.vertices*stride);
    c.sourceVertices.forEach((j,i)=>bytes.set(r.bytes.subarray(j*stride,(j+1)*stride),i*stride));
    const a={componentType:r.a.componentType,count:c.vertices,type:r.a.type,...(r.a.normalized?{normalized:true}:{})};
    if(k==='POSITION'){a.min=c.min;a.max=c.max;}
    at[k]=put(bytes,a,34962,k==='_WATER_MASK'?4:undefined);
   }
   const wide=c.vertices>65536,bytes=new Uint8Array(c.indices.length*(wide?4:2)),dv=new DataView(bytes.buffer);
   c.indices.forEach((j,i)=>wide?dv.setUint32(i*4,j,true):dv.setUint16(i*2,j,true));
   const indices=put(bytes,{componentType:wide?5125:5123,count:c.indices.length,type:'SCALAR',min:[0],max:[c.vertices-1]},34963);
   const name=kind+'_'+c.x+'_'+c.z,mesh=doc.meshes.push({primitives:[{attributes:at,indices,material}]})-1;
   doc.scenes[0].nodes.push(doc.nodes.push({name,mesh,extras:{kind,min:c.min,max:c.max,triangles:c.triangles}})-1);
   chunks.push({...c,kind,name});
  }
 }
 return {doc,chunks};
}

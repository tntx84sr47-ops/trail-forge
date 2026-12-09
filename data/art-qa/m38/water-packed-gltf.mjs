// Offline glTF staging. Padded normalized U8 VEC4 for portable vertex alignment;
// separate tightly packed RG8 sidecar is intended for a future explicit native loader.
export function appendPackedWater(doc,result,encode,append){
 const d=append(doc,result,encode),sidecars={},stats={};
 for(const kind of ['lake','rivers']){
  const m=result[kind],ids=new Map(),norm=[],mask=[];
  for(let i=0;i<m.p.length/3;i++){
   const id=[...m.p.slice(i*3,i*3+3),...m.uv.slice(i*2,i*2+2),...m.col.slice(i*3,i*3+3),m.depth[i],...m.flow.slice(i*2,i*2+2)].map(Math.fround).join(',');
   const n=m.norm.slice(3*i,3*i+3),values=[m.foam[i],m.roughness[i]];
   if(n.length!==3||!n.every(Number.isFinite)||Math.abs(Math.hypot(...n)-1)>1e-6||values.some(x=>!Number.isFinite(x)||x<0||x>1))throw Error('invalid appearance');
   const pair=values.map(x=>Math.round(x*255));
   if(ids.has(id)){const j=ids.get(id);if(!n.every((x,k)=>Math.fround(x)===Math.fround(norm[j*3+k]))||!pair.every((x,k)=>x===mask[j*2+k]))throw Error('nonidentical deduplicated attributes');continue;}
   ids.set(id,ids.size);norm.push(...n);mask.push(...pair);
  }
  const node=d.nodes.find(n=>n.name===kind+'_water_review');if(!node)throw Error('missing water node');
  const prim=d.meshes[node.mesh].primitives[0],count=d.accessors[prim.attributes.POSITION].count;
  if(ids.size!==count||count===0)throw Error('indexed mask count');
  const bytes=new Uint8Array(norm.length*4),dv=new DataView(bytes.buffer);norm.forEach((v,i)=>dv.setFloat32(i*4,v,true));
  const na=d.accessors[prim.attributes.NORMAL],nv=d.bufferViews[na.bufferView];
  if(na.count!==count||nv.byteLength!==bytes.length||nv.byteOffset||na.byteOffset||d.bufferViews.filter(v=>v.buffer===nv.buffer).length!==1)throw Error('normal layout');
  const buffer=b=>({byteLength:b.length,uri:'data:application/octet-stream;base64,'+encode(b)});
  d.buffers[nv.buffer]=buffer(bytes);
  const packed=Uint8Array.from(mask),aligned=new Uint8Array(count*4);
  for(let i=0;i<count;i++){aligned[4*i]=packed[2*i];aligned[4*i+1]=packed[2*i+1];}
  const bi=d.buffers.push(buffer(aligned))-1,vi=d.bufferViews.push({buffer:bi,byteLength:aligned.length,byteStride:4,target:34962})-1;
  prim.attributes._WATER_MASK=d.accessors.push({bufferView:vi,componentType:5121,normalized:true,count,type:'VEC4'})-1;
  sidecars[kind]=packed;stats[kind]={vertices:count,glTFMaskBytes:aligned.length,rg8Bytes:packed.length,floatMaskBytes:count*8};
 }
 d.extras={...d.extras,waterVisual:'opaque static PBR review with geometric normals and depth palette',waterMaskLayout:{attribute:'_WATER_MASK',channels:['foam','roughness','reserved','reserved'],encoding:'normalized U8 VEC4, stride 4',sidecar:'RG8, same POSITION index order; explicit loader required'},nativeAcceptance:false};
 return {doc:d,sidecars,stats};
}

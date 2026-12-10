// Explicit separate appearance variant on the original indexed packed water layout.
// Keep original dedup keys and all geometry/index buffers; change only color and roughness.
export function patchPackedWaterAppearance(source,before,after,decode,encode){
 const d=JSON.parse(JSON.stringify(source)),sidecars={};
 for(const kind of ['lake','rivers']){
  const a=before[kind],b=after[kind],node=d.nodes.find(n=>n.name===kind+'_water_review'),prim=d.meshes[node.mesh].primitives[0],ids=new Map(),colors=[],rough=[];
  for(const k of ['p','norm','uv','depth','flow','foam'])if(a[k]!==b[k])throw Error('appearance must retain source '+k);
  for(let i=0;i<a.p.length/3;i++){
   const id=[...a.p.slice(i*3,i*3+3),...a.uv.slice(i*2,i*2+2),...a.col.slice(i*3,i*3+3),a.depth[i],...a.flow.slice(i*2,i*2+2)].map(Math.fround).join(',');
   const c=b.col.slice(i*3,i*3+3).map(Math.fround),r=Math.round(b.roughness[i]*255);
   if(c.length!==3||c.some(v=>!Number.isFinite(v)||v<0||v>1)||!Number.isInteger(r)||r<0||r>255)throw Error('appearance range');
   if(ids.has(id)){const j=ids.get(id);if(c.some((v,k)=>v!==colors[j*3+k])||r!==rough[j])throw Error('duplicate mismatch');continue;}
   ids.set(id,ids.size);colors.push(...c);rough.push(r);
  }
  const count=d.accessors[prim.attributes.POSITION].count;if(ids.size!==count)throw Error('vertex count');
  const layout=(key,type,component,bytes)=>{const a=d.accessors[prim.attributes[key]],v=d.bufferViews[a.bufferView],buf=d.buffers[v.buffer];if(a.type!==type||a.componentType!==component||a.count!==count||v.byteLength!==bytes||a.byteOffset||v.byteOffset||d.bufferViews.filter(w=>w.buffer===v.buffer).length!==1||buf.byteLength!==bytes)throw Error('unexpected layout '+key);return {a,v,buf};};
  const c=layout('COLOR_0','VEC3',5126,count*12),m=layout('_WATER_MASK','VEC4',5121,count*4);
  if(m.a.normalized!==true)throw Error('mask normalization');
  const bytes=new Uint8Array(count*12),dv=new DataView(bytes.buffer),mask=decode(m.buf.uri.split(',')[1]),rg=new Uint8Array(count*2);
  if(mask.length!==count*4)throw Error('mask length');
  colors.forEach((v,i)=>dv.setFloat32(i*4,v,true));
  for(let i=0;i<count;i++){if(mask[i*4+2]||mask[i*4+3])throw Error('reserved mask');mask[i*4+1]=rough[i];rg[i*2]=mask[i*4];rg[i*2+1]=rough[i];}
  const buffer=b=>({byteLength:b.length,uri:'data:application/octet-stream;base64,'+encode(b)});
  d.buffers[c.v.buffer]=buffer(bytes);d.buffers[m.v.buffer]=buffer(mask);sidecars[kind]=rg;
 }
 d.extras={...d.extras,appearanceVariant:'local shallow and confluence review; separate receipt required',nativeAcceptance:false};
 return {doc:d,sidecars};
}

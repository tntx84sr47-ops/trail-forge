// Read only the exact staged glTF layout. No arbitrary importer reorder or sidecar binding.
export function nativeWaterPayload(doc,decode){
 const out={schema:1,reviewOnly:true,coordinateSpace:'world XYZ, Y up; identity MeshInstance transform',surfaces:{}};
 const read=(id,type,component,count)=>{
  const a=doc.accessors[id],v=doc.bufferViews[a.bufferView],b=doc.buffers[v.buffer],size={5121:1,5123:2,5125:4,5126:4}[component],width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[type];
  if(a.type!==type||a.componentType!==component||a.count!==count||a.sparse||!size||!width||a.byteOffset||v.byteOffset||(v.byteStride&&v.byteStride!==size*width)||v.byteLength!==count*size*width||b.byteLength!==v.byteLength||!b.uri.startsWith('data:application/octet-stream;base64,'))throw Error('unexpected staging accessor');
  const raw=decode(b.uri.split(',')[1]);if(raw.length!==b.byteLength)throw Error('buffer length');const d=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),arr=[];
  for(let i=0;i<count*width;i++){const o=i*size,x=component===5121?d.getUint8(o):component===5123?d.getUint16(o,true):component===5125?d.getUint32(o,true):d.getFloat32(o,true);if(!Number.isFinite(x))throw Error('nonfinite staging attribute');arr.push(x);}
  return arr;
 };
 for(const kind of ['lake','rivers']){
  const n=doc.nodes.find(n=>n.name===kind+'_water_review');if(!n||n.matrix||n.translation||n.rotation||n.scale)throw Error('unexpected water node');
  const p=doc.meshes[n.mesh].primitives[0],at=p.attributes,N=doc.accessors[at.POSITION].count,idx=doc.accessors[p.indices];
  if(![5123,5125].includes(idx.componentType)||idx.count%3||doc.accessors[at._WATER_MASK].normalized!==true)throw Error('unexpected staging mesh');
  const positions=read(at.POSITION,'VEC3',5126,N),normals=read(at.NORMAL,'VEC3',5126,N),colors=read(at.COLOR_0,'VEC3',5126,N),uv=read(at.TEXCOORD_0,'VEC2',5126,N),depth=read(at._DEPTH,'SCALAR',5126,N),flow=read(at._FLOW,'VEC2',5126,N),masks=read(at._WATER_MASK,'VEC4',5121,N),indices=read(p.indices,'SCALAR',idx.componentType,idx.count),uv2=[];
  for(let i=0;i<N;i++){if(depth[i]<0||Math.abs(Math.hypot(...normals.slice(i*3,i*3+3))-1)>1e-6||normals[i*3+1]<=0||masks[i*4+2]||masks[i*4+3])throw Error('invalid native attributes');uv2.push(depth[i],Math.hypot(...flow.slice(i*2,i*2+2)));}
  // glTF front faces CCW; direct Godot ArrayMesh front faces clockwise.
  for(let i=0;i<indices.length;i+=3){const [a,b,c]=indices.slice(i,i+3);if([a,b,c].some(j=>!Number.isInteger(j)||j<0||j>=N))throw Error('index range');const u=positions.slice(b*3,b*3+3).map((v,k)=>v-positions[a*3+k]),v=positions.slice(c*3,c*3+3).map((v,k)=>v-positions[a*3+k]);if(!(u[2]*v[0]-u[0]*v[2]>0))throw Error('unexpected glTF winding');indices[i+1]=c;indices[i+2]=b;}
  out.surfaces[kind]={positions,normals,colors,uv,uv2,masks,indices};
 }
 return out;
}

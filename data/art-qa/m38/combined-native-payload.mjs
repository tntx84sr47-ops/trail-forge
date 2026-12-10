// Explicit native staging conversion for #938 combined scene, not general glTF import.
// Input must be independently verified by host. No trust in guessed importer ordering.
const need=(v,m)=>{if(!v)throw Error(m);};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const layouts={POSITION:['VEC3',5126,3],NORMAL:['VEC3',5126,3],COLOR_0:['VEC3',5126,3],TEXCOORD_0:['VEC2',5126,2],_DEPTH:['SCALAR',5126,1],_FLOW:['VEC2',5126,2],_WATER_MASK:['VEC4',5121,4]};
export function combinedNativePayload(doc,decode,expected){
 need(doc?.asset?.version==='2.0'&&doc.extras?.reviewOnly===true&&doc.extras?.nativeAcceptance===false&&doc.extras?.notRuntime===true,'review scope');
 need(expected&&int(expected.nodes,3,200)&&int(expected.triangles,1,1000000)&&int(expected.rawBytes,1,16000000)&&int(expected.materials,1,8),'expected receipt');
 for(const k of ['nodes','meshes','accessors','bufferViews','buffers','materials','scenes'])need(Array.isArray(doc[k])&&doc[k].length<=2000,'inventory '+k);
 need(doc.scene===0&&doc.scenes.length===1&&doc.buffers.length===1&&doc.nodes.length===expected.nodes&&doc.meshes.length===expected.nodes&&doc.materials.length===expected.materials,'scene inventory');
 const materialNames=['relief','lake_static_water_review','rivers_static_water_review'];
 need(doc.materials.length===3,'native material inventory');
 for(const [i,m] of doc.materials.entries()){
  const p=m?.pbrMetallicRoughness,rough=i===0?.95:.22;
  need(m?.name===materialNames[i]&&p&&Array.isArray(p.baseColorFactor)&&p.baseColorFactor.length===4&&p.baseColorFactor.every(v=>v===1)&&p.metallicFactor===0&&Number.isFinite(p.roughnessFactor)&&Math.abs(p.roughnessFactor-rough)<=1e-6,'native material definition');
  need((m.doubleSided??false)===false&&(m.alphaMode??'OPAQUE')==='OPAQUE'&&!['extensions','normalTexture','occlusionTexture','emissiveTexture'].some(k=>Object.hasOwn(m,k))&&!['baseColorTexture','metallicRoughnessTexture'].some(k=>Object.hasOwn(p,k)),'native material features');
 }
 const b=doc.buffers[0],prefix='data:application/octet-stream;base64,';
 need(b.byteLength===expected.rawBytes&&typeof b.uri==='string'&&b.uri.startsWith(prefix),'combined buffer');
 const encoded=b.uri.slice(prefix.length);need(encoded.length===4*Math.ceil(b.byteLength/3)&&/^[A-Za-z0-9+/]+={0,2}$/.test(encoded),'base64');
 const bytes=decode(encoded);need(bytes instanceof Uint8Array&&bytes.length===b.byteLength,'binary size');
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),usedA=new Set(),usedV=new Set(),usedM=new Set(),usedNames=new Set(),ranges=[];
 function read(id,type,component,width,count,key){
  need(int(id,0,doc.accessors.length-1)&&!usedA.has(id),'accessor '+key);usedA.add(id);
  const a=doc.accessors[id];need(a.type===type&&a.componentType===component&&a.count===count&&!a.sparse&&!a.byteOffset&&(!a.normalized)===(key!=='_WATER_MASK'),'accessor layout '+key);
  need(int(a.bufferView,0,doc.bufferViews.length-1)&&!usedV.has(a.bufferView),'view identity');usedV.add(a.bufferView);
  const v=doc.bufferViews[a.bufferView],size=component===5121?1:component===5123?2:4,stride=size*width,off=v.byteOffset||0;
  need(v.buffer===0&&int(off,0,bytes.length-1)&&off%4===0&&v.byteLength===count*stride&&off+v.byteLength<=bytes.length&&(!v.byteStride||v.byteStride===stride)&&v.target===(key==='indices'?34963:34962),'view layout '+key);
  ranges.push([off,off+v.byteLength]);const out=[];
  for(let i=0;i<count*width;i++){const o=off+i*size,x=component===5121?dv.getUint8(o):component===5123?dv.getUint16(o,true):component===5125?dv.getUint32(o,true):dv.getFloat32(o,true);need(Number.isFinite(x),'nonfinite '+key);out.push(x);}
  return out;
 }
 const roots=doc.scenes[0].nodes,inv=doc.extras.inventory;
 need(Array.isArray(roots)&&roots.length===expected.nodes&&new Set(roots).size===roots.length&&Array.isArray(inv)&&inv.length===roots.length,'root inventory');
 const blocks=[];let total=0;const kinds={terrain:0,lake:0,rivers:0};
 for(const [i,id] of roots.entries()){
  need(int(id,0,doc.nodes.length-1),'root');const n=doc.nodes[id],kind=n.extras?.reviewKind;
  need(typeof n.name==='string'&&!usedNames.has(n.name)&&!n.children&&!n.matrix&&!n.translation&&!n.rotation&&!n.scale&&!n.skin&&!n.extensions&&['terrain','water'].includes(kind),'node layout');usedNames.add(n.name);
  need(inv[i]?.node===id&&inv[i].name===n.name&&inv[i].kind===kind,'node receipt');
  need(int(n.mesh,0,doc.meshes.length-1)&&!usedM.has(n.mesh),'mesh identity');usedM.add(n.mesh);
  const m=doc.meshes[n.mesh];need(m.primitives.length===1,'primitive count');const p=m.primitives[0],at=p.attributes;
  need((p.mode===undefined||p.mode===4)&&!p.targets&&!p.extensions&&int(p.material,0,doc.materials.length-1),'primitive layout');
  const surface=kind==='terrain'?'terrain':n.extras.kind;need(surface==='terrain'||surface==='lake'||surface==='rivers','surface kind');
  need(p.material===['terrain','lake','rivers'].indexOf(surface),'native material assignment');
  need(kind==='terrain'?/^Corridor_\d+_\d+$/.test(n.name):new RegExp('^'+surface+'_\\d+_\\d+$').test(n.name),'node name');
  const keys=kind==='terrain'?['POSITION','NORMAL','COLOR_0','TEXCOORD_0']:Object.keys(layouts);
  need(Object.keys(at).sort().join(',')===[...keys].sort().join(','),'attribute set');
  const count=doc.accessors[at.POSITION]?.count;need(int(count,3,100000),'vertex count');
  const a={};for(const key of keys){const [type,component,width]=layouts[key];a[key]=read(at[key],type,component,width,count,key);}
  const ix=doc.accessors[p.indices];need(ix&&[5123,5125].includes(ix.componentType)&&int(ix.count,3,600000)&&ix.count%3===0,'index layout');
  const indices=read(p.indices,'SCALAR',ix.componentType,1,ix.count,'indices'),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],uv2=[];
  for(let j=0;j<count;j++){
   const pos=a.POSITION.slice(j*3,j*3+3),normal=a.NORMAL.slice(j*3,j*3+3),color=a.COLOR_0.slice(j*3,j*3+3);
   need(Math.abs(Math.hypot(...normal)-1)<1e-5&&normal[1]>0&&color.every(v=>v>=0&&v<=1),'vertex attributes');
   for(let k=0;k<3;k++){min[k]=Math.min(min[k],pos[k]);max[k]=Math.max(max[k],pos[k]);}
   if(kind==='water'){const depth=a._DEPTH[j],flow=a._FLOW.slice(j*2,j*2+2),mask=a._WATER_MASK.slice(j*4,j*4+4);need(depth>=0&&mask[2]===0&&mask[3]===0,'water channels');const speed=Math.hypot(...flow);need(Number.isFinite(Math.fround(speed)),'UV2 Float32 overflow');uv2.push(depth,speed);}
  }
  need(JSON.stringify(min)===JSON.stringify(n.extras.min)&&JSON.stringify(max)===JSON.stringify(n.extras.max)&&JSON.stringify(min)===JSON.stringify(doc.accessors[at.POSITION].min)&&JSON.stringify(max)===JSON.stringify(doc.accessors[at.POSITION].max),'bounds');
  for(let j=0;j<indices.length;j+=3){const [ia,ib,ic]=indices.slice(j,j+3);need([ia,ib,ic].every(v=>int(v,0,count-1)),'index range');const x=a.POSITION.slice(ia*3,ia*3+3),y=a.POSITION.slice(ib*3,ib*3+3),z=a.POSITION.slice(ic*3,ic*3+3);need((y[2]-x[2])*(z[0]-x[0])-(y[0]-x[0])*(z[2]-x[2])>0,'winding');indices[j+1]=ic;indices[j+2]=ib;}
  need(n.extras.triangles===indices.length/3,'triangle receipt');total+=indices.length/3;kinds[surface]+=indices.length/3;
  blocks.push({name:n.name,kind:surface,material:p.material,min,max,positions:a.POSITION,normals:a.NORMAL,colors:a.COLOR_0,uv:a.TEXCOORD_0,indices,...(kind==='water'?{depth:a._DEPTH,flow:a._FLOW,uv2,masks:a._WATER_MASK}:{})});
 }
 need(total===expected.triangles&&kinds.terrain>0&&kinds.lake>0&&kinds.rivers>0&&usedA.size===doc.accessors.length&&usedV.size===doc.bufferViews.length,'complete scene');
 ranges.sort((a,b)=>a[0]-b[0]);let end=0;for(const [a,b] of ranges){need(a>=end&&a-end<4,'overlap or excessive gap');for(let i=end;i<a;i++)need(bytes[i]===0,'nonzero padding');end=b;}need(bytes.length-end<4,'trailing data');for(let i=end;i<bytes.length;i++)need(bytes[i]===0,'nonzero padding');
 return {schema:1,reviewOnly:true,nativeAcceptance:false,coordinateSpace:'world XYZ, Y up; identity MeshInstance transform',winding:'Godot clockwise',materials:JSON.parse(JSON.stringify(doc.materials)),blocks,stats:{nodes:blocks.length,triangles:total,byKind:kinds}};
}

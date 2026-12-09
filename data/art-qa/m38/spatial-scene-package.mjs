// Offline combined static terrain + water review. No runtime ownership.
// Reuse existing spatial exporters; one aligned binary buffer, distinct mesh bounds.
// Deduplicate materials only if the entire JSON definition is identical.
export function combineSpatialScene(parts,decode,encode){
 const doc={asset:{version:'2.0',generator:'M3.8 combined spatial scene review'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],buffers:[],bufferViews:[],accessors:[],extras:{reviewOnly:true,nativeAcceptance:false,notRuntime:true}};
 const names=new Set(),matIds=new Map(),segments=[],ranges=[],inventory=[];let cursor=0;
 const need=(v,m)=>{if(!v)throw Error(m);};
 for(const {kind,doc:d} of parts){
  need(['terrain','water'].includes(kind)&&d.asset.version==='2.0'&&d.scenes.length===1&&d.scene===0,'scene contract');
  need(!d.textures?.length&&!d.images?.length&&!d.skins?.length&&!d.animations?.length&&!d.extensionsUsed?.length,'unexpected resources');
  const bufferMap=d.buffers.map(b=>{
   need(b.uri.startsWith('data:application/octet-stream;base64,'),'buffer URI');
   const bytes=decode(b.uri.split(',')[1]);need(bytes.length===b.byteLength,'buffer length');
   const offset=Math.ceil(cursor/4)*4;segments.push({offset,bytes});cursor=offset+bytes.length;ranges.push({kind,offset,length:bytes.length});return offset;
  });
  const vo=doc.bufferViews.length,ao=doc.accessors.length,mo=doc.meshes.length;
  doc.bufferViews.push(...d.bufferViews.map(v=>{
   need(Number.isInteger(v.buffer)&&v.buffer>=0&&v.buffer<bufferMap.length&&!v.extensions,'view reference');
   const off=v.byteOffset||0;need(Number.isSafeInteger(off)&&off>=0&&Number.isSafeInteger(v.byteLength)&&v.byteLength>0&&off+v.byteLength<=d.buffers[v.buffer].byteLength,'view bounds');
   return {...v,buffer:0,byteOffset:bufferMap[v.buffer]+off};
  }));
  doc.accessors.push(...d.accessors.map(a=>{need(Number.isInteger(a.bufferView)&&a.bufferView>=0&&a.bufferView<d.bufferViews.length&&!a.sparse,'accessor reference');return {...a,bufferView:a.bufferView+vo};}));
  const mm=d.materials.map(m=>{const key=JSON.stringify(m);if(!matIds.has(key))matIds.set(key,doc.materials.push(JSON.parse(key))-1);return matIds.get(key);});
  const remap=i=>{need(Number.isInteger(i)&&i>=0&&i<d.accessors.length,'primitive accessor');return i+ao;};
  for(const m of d.meshes){need(m.primitives.length===1,'single primitive mesh');const p=m.primitives[0];need((p.mode===undefined||p.mode===4)&&!p.targets&&!p.extensions&&Number.isInteger(p.material)&&mm[p.material]!==undefined,'primitive layout');doc.meshes.push({primitives:[{...p,attributes:Object.fromEntries(Object.entries(p.attributes).map(([k,i])=>[k,remap(i)])),indices:remap(p.indices),material:mm[p.material]}]});}
  need(d.scenes[0].nodes.length===d.nodes.length&&new Set(d.scenes[0].nodes).size===d.nodes.length,'flat roots');
  for(const id of d.scenes[0].nodes){
   const n=d.nodes[id];need(n&&!n.children&&!n.matrix&&!n.translation&&!n.rotation&&!n.scale&&!names.has(n.name)&&Number.isInteger(n.mesh)&&n.mesh>=0&&n.mesh<d.meshes.length,'node contract');names.add(n.name);
   const root=doc.nodes.push({...n,mesh:n.mesh+mo,extras:{...n.extras,reviewKind:kind}})-1;doc.scenes[0].nodes.push(root);inventory.push({kind,name:n.name,node:root});
  }
 }
 const bytes=new Uint8Array(Math.ceil(cursor/4)*4);for(const s of segments)bytes.set(s.bytes,s.offset);
 doc.buffers.push({byteLength:bytes.length,uri:'data:application/octet-stream;base64,'+encode(bytes)});
 doc.extras.inventory=inventory;return {doc,rawBytes:bytes.length,paddingBytes:bytes.length-segments.reduce((s,v)=>s+v.bytes.length,0),ranges};
}

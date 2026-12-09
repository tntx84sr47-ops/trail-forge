// M3.8 existing static GLB asset study; no source geometry duplication or gameplay changes.
export function parseStaticGlb(bytes,encode){
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(bytes.length<20||dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2||dv.getUint32(8,true)!==bytes.length)throw Error("invalid GLB");
 let json,bin;
 for(let i=12;i<bytes.length;){if(i+8>bytes.length)throw Error("chunk header");const len=dv.getUint32(i,true),kind=dv.getUint32(i+4,true);i+=8;if(len%4||i+len>bytes.length)throw Error("chunk range");const v=bytes.subarray(i,i+len);i+=len;if(kind===0x4e4f534a){if(json)throw Error("duplicate JSON");json=JSON.parse(Array.from(v,b=>String.fromCharCode(b)).join(""));}else if(kind===0x004e4942){if(bin)throw Error("duplicate BIN");bin=v;}else throw Error("unknown chunk");}
 if(!json||!bin||json.asset.version!=="2.0"||json.buffers?.length!==1||json.buffers[0].uri||json.buffers[0].byteLength>bin.length||json.buffers[0].byteLength<bin.length-3||json.extensionsUsed?.length||json.skins?.length||json.animations?.length||json.images?.length||json.textures?.length)throw Error("unsupported static template");
 json.buffers[0].uri="data:application/octet-stream;base64,"+encode(bin.subarray(0,json.buffers[0].byteLength));
 for(const a of json.accessors)if(a.sparse||!Number.isInteger(a.bufferView))throw Error("unsupported accessor");
 return json;
}
export function buildPropRoster(stage){
 const treeFiles=["PineTree_1","CommonTree_2","BirchTree_1","PineTree_3"],rockFiles=["rock_a","rock_b","rock_c"],houseFiles=["house_a","house_b","house_c"];
 const make=(a,key,scale,yaw)=>({id:a.id,key,translation:[a.x,a.y,a.z],rotation:[0,Math.sin(yaw/2),0,Math.cos(yaw/2)],scale:[scale,scale,scale]});
 const trees=stage.trees.map((a,i)=>make(a,"nature/"+treeFiles[i%4],1.1,((i*2.399963)% (2*Math.PI))));
 const rocks=stage.rocks.map((a,i)=>make(a,"rocks/"+rockFiles[i%3],.77,((i*2.399963)%(2*Math.PI))));
 let houses=0;
 const buildings=stage.buildings.flatMap(a=>{const f=a.type==="house"?houseFiles[houses++%3]:({warehouse:"barn",market:"barn",hall:"hall",workshop:"workshop"})[a.type];return f?[make(a,"village/"+f,1,a.rot)]:[];});
 const omitted=stage.buildings.filter(a=>!buildings.some(b=>b.id===a.id)).map(a=>({id:a.id,reason:"procedural source, no approved static GLB"}));
 omitted.push({id:stage.stable.id,reason:"existing ground-conforming StableView, not static GLB"});
 return {reviewOnly:true,variantPolicy:"deterministic review choice; canonical anchor coordinates, not exact live randomly chosen appearances",instances:[...trees,...rocks,...buildings],omitted};
}
export function composeStaticProps(terrain,templates,roster){
 const d=JSON.parse(JSON.stringify(terrain)),keys=["buffers","bufferViews","accessors","materials","meshes","nodes"];
 const clone=x=>JSON.parse(JSON.stringify(x)),mapping={};
 for(const key of keys)d[key]??=[];
 for(const [name,s] of Object.entries(templates)){
  const off=Object.fromEntries(keys.map(k=>[k,d[k].length]));
  if(s.skins?.length||s.animations?.length||s.extensionsUsed?.length||s.textures?.length)throw Error("not static");
  for(const b of s.buffers)d.buffers.push(clone(b));
  for(const b of s.bufferViews)d.bufferViews.push({...clone(b),buffer:b.buffer+off.buffers});
  for(const a of s.accessors)d.accessors.push({...clone(a),bufferView:a.bufferView+off.bufferViews});
  for(const m of s.materials||[])d.materials.push(clone(m));
  for(const m of s.meshes)d.meshes.push({...clone(m),primitives:m.primitives.map(p=>{
    if((p.mode??4)!==4||p.targets?.length)throw Error("not static triangles");
    return {...clone(p),attributes:Object.fromEntries(Object.entries(p.attributes).map(([k,v])=>[k,v+off.accessors])),...(p.indices!==undefined?{indices:p.indices+off.accessors}:{}),...(p.material!==undefined?{material:p.material+off.materials}:{})};
  })});
  mapping[name]={source:s,meshOffset:off.meshes};
 }
 let propTriangles=0,propPrimitives=0;
 for(const i of roster.instances){
  const entry=mapping[i.key];if(!entry)throw Error("missing asset "+i.key);
  const {source:s,meshOffset}=entry,visited=new Set();
  function copyNode(n){
   if(visited.has(n)||!s.nodes[n])throw Error("invalid template hierarchy");visited.add(n);
   const v=clone(s.nodes[n]);if(v.skin!==undefined||v.camera!==undefined||v.extensions)throw Error("unsupported node");
   if(v.children)v.children=v.children.map(copyNode);
   if(v.mesh!==undefined){for(const p of s.meshes[v.mesh].primitives){propTriangles+=s.accessors[p.indices??p.attributes.POSITION].count/3;propPrimitives++;}v.mesh+=meshOffset;}
   return d.nodes.push(v)-1;
  }
  const children=s.scenes[s.scene??0].nodes.map(copyNode);
  d.scenes[d.scene].nodes.push(d.nodes.push({name:i.id,translation:i.translation,rotation:i.rotation,scale:i.scale,children})-1);
 }
 d.extras={...d.extras,propReview:true,propTriangles,propPrimitives,sharedTemplates:Object.keys(mapping).length,omitted:roster.omitted,notLiveMaterialParity:true};
 return d;
}

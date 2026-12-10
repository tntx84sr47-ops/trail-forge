// M3.8 static review admission, deliberately not a general Khronos validator.
const need=(v,m)=>{if(!v)throw Error(m);};
const integer=(v,lo,hi)=>Number.isSafeInteger(v)&&v>=lo&&v<=hi;
const list=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const unit=v=>Number.isFinite(v)&&v>=0&&v<=1;
function utf8(bytes){
 // Strict UTF-8; no replacement characters or byte-wise Latin-1 decoding.
 const parts=[];for(const b of bytes)parts.push('%'+b.toString(16).padStart(2,'0'));
 try{return decodeURIComponent(parts.join(''));}catch{throw Error('invalid UTF-8 JSON');}
}
export function parseStaticGlb(bytes,encode){
 need(bytes instanceof Uint8Array&&bytes.length>=20&&bytes.length<=16000000,'invalid GLB');
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 need(dv.getUint32(0,true)===0x46546c67&&dv.getUint32(4,true)===2&&dv.getUint32(8,true)===bytes.length,'invalid GLB');
 let json,bin;
 for(let i=12;i<bytes.length;){
  need(i+8<=bytes.length,'chunk header');const len=dv.getUint32(i,true),kind=dv.getUint32(i+4,true);i+=8;
  need(len>0&&len%4===0&&i+len<=bytes.length,'chunk range');const v=bytes.subarray(i,i+len);i+=len;
  if(kind===0x4e4f534a){need(!json&&!bin&&len<=2000000,'JSON chunk must be first');json=JSON.parse(utf8(v));}
  else if(kind===0x004e4942){need(json&&!bin,'BIN chunk must follow JSON');bin=v;}
  else throw Error('unknown chunk');
 }
 need(json&&bin&&json.asset?.version==='2.0'&&Array.isArray(json.buffers)&&json.buffers.length===1,'unsupported static template');
 const buffer=json.buffers[0],size=buffer?.byteLength;
 need(buffer&&!Object.hasOwn(buffer,'uri')&&integer(size,1,bin.length)&&size>=bin.length-3,'embedded buffer length');
 for(let i=size;i<bin.length;i++)need(bin[i]===0,'nonzero BIN padding');
 for(const k of ['extensionsUsed','extensionsRequired','skins','animations','images','textures','cameras'])need(json[k]===undefined||(Array.isArray(json[k])&&json[k].length===0),'unsupported static '+k);
 need(!json.extensions,'unsupported root extensions');
 for(const k of ['accessors','bufferViews','meshes','nodes','scenes'])need(Array.isArray(json[k])&&integer(json[k].length,1,2000),'inventory '+k);
 const mats=json.materials??[];need(Array.isArray(mats)&&mats.length<=2000,'materials');
 for(const m of mats){
  need(m&&typeof m==='object'&&!m.extensions&&!m.normalTexture&&!m.occlusionTexture&&!m.emissiveTexture,'unsupported material');
  need(m.alphaMode===undefined||['OPAQUE','MASK','BLEND'].includes(m.alphaMode),'alpha mode');
  need(m.alphaCutoff===undefined||unit(m.alphaCutoff),'alpha cutoff');
  need(m.doubleSided===undefined||typeof m.doubleSided==='boolean','double sided');
  need(m.emissiveFactor===undefined||(list(m.emissiveFactor,3)&&m.emissiveFactor.every(unit)),'emissive factor');
  const p=m.pbrMetallicRoughness??{};
  need(p&&typeof p==='object'&&!p.baseColorTexture&&!p.metallicRoughnessTexture&&!p.extensions,'unsupported PBR');
  need(p.baseColorFactor===undefined||(list(p.baseColorFactor,4)&&p.baseColorFactor.every(unit)),'base color');
  for(const k of ['metallicFactor','roughnessFactor'])need(p[k]===undefined||unit(p[k]),k);
 }
 const data=new DataView(bin.buffer,bin.byteOffset,size),types={SCALAR:1,VEC2:2,VEC3:3,VEC4:4},components={5121:1,5123:2,5125:4,5126:4};
 for(const v of json.bufferViews){
  need(v&&v.buffer===0&&integer(v.byteOffset??0,0,size-1)&&integer(v.byteLength,1,size)&&(v.byteOffset??0)+v.byteLength<=size&&!v.extensions,'bufferView range');
  need(v.target===undefined||[34962,34963].includes(v.target),'bufferView target');
  need(v.byteStride===undefined||integer(v.byteStride,4,252)&&v.byteStride%4===0,'bufferView stride');
 }
 const rows=[];let total=0;
 for(const a of json.accessors){
  need(a&&!a.sparse&&!a.extensions&&integer(a.bufferView,0,json.bufferViews.length-1)&&Object.hasOwn(types,a.type)&&Object.hasOwn(components,a.componentType)&&integer(a.count,1,1000000),'accessor layout');
  const v=json.bufferViews[a.bufferView],width=types[a.type],component=components[a.componentType],step=v.byteStride??width*component,off=a.byteOffset??0,base=(v.byteOffset??0)+off;
  need(integer(off,0,v.byteLength-1)&&off%component===0&&base%component===0&&step>=width*component&&step%component===0&&off+(a.count-1)*step+width*component<=v.byteLength,'accessor extent/alignment');
  need(a.normalized===undefined||typeof a.normalized==='boolean'&&(!a.normalized||a.componentType!==5126&&a.componentType!==5125),'accessor normalization');
  total+=a.count*width;need(total<=5000000,'accessor component budget');
  const min=Array(width).fill(Infinity),max=Array(width).fill(-Infinity),values=a.type==='SCALAR'?[]:null;
  for(let i=0;i<a.count;i++)for(let k=0;k<width;k++){
   const o=base+i*step+k*component,x=a.componentType===5126?data.getFloat32(o,true):a.componentType===5125?data.getUint32(o,true):a.componentType===5123?data.getUint16(o,true):data.getUint8(o);
   need(Number.isFinite(x),'nonfinite accessor');min[k]=Math.min(min[k],x);max[k]=Math.max(max[k],x);if(values)values.push(x);
  }
  for(const [key,bound] of [['min',min],['max',max]])if(a[key]!==undefined)need(list(a[key],width)&&a[key].every((x,k)=>(a.componentType===5126?Math.fround(x):x)===bound[k]),'accessor '+key);
  rows.push({a,v,values});
 }
 const attr=(id)=>{need(integer(id,0,rows.length-1),'accessor reference');return rows[id];};
 for(const m of json.meshes){
  need(m&&Array.isArray(m.primitives)&&integer(m.primitives.length,1,2000)&&!m.weights&&!m.extensions,'mesh layout');
  for(const p of m.primitives){
   need(p&&(p.mode??4)===4&&p.attributes&&!p.targets&&!p.extensions,'static triangles');
   need(p.material===undefined||integer(p.material,0,mats.length-1),'material reference');
   const {a:pos}=attr(p.attributes.POSITION);
   need(pos.type==='VEC3'&&pos.componentType===5126&&!pos.normalized&&list(pos.min,3)&&list(pos.max,3),'POSITION layout');
   for(const [key,id] of Object.entries(p.attributes)){
    const {a,v}=attr(id);
    need(a.count===pos.count&&(v.target===undefined||v.target===34962),'vertex attribute count/target');
    need(((v.byteOffset??0)+(a.byteOffset??0))%4===0&&(v.byteStride??types[a.type]*components[a.componentType])%4===0,'vertex alignment');
    need(a.componentType===5126&&!a.normalized&&((['POSITION','NORMAL'].includes(key)&&a.type==='VEC3')||(key==='COLOR_0'&&['VEC3','VEC4'].includes(a.type))||(key==='TEXCOORD_0'&&a.type==='VEC2')||(key==='TANGENT'&&a.type==='VEC4')),'unsupported vertex attribute');
   }
   if(p.indices!==undefined){const {a,v,values}=attr(p.indices);need(a.type==='SCALAR'&&[5121,5123,5125].includes(a.componentType)&&!a.normalized&&a.count%3===0&&v.byteStride===undefined&&(v.target===undefined||v.target===34963)&&values.every(x=>x<pos.count),'triangle indices');}
   else need(pos.count%3===0,'triangle count');
  }
 }
 const parents=new Map(),seen=new Set(),visiting=new Set(),nodeId=i=>integer(i,0,json.nodes.length-1);
 for(const [i,n] of json.nodes.entries()){
  need(n&&typeof n==='object'&&!n.extensions&&n.skin===undefined&&n.camera===undefined&&n.weights===undefined,'unsupported node');
  need(n.mesh===undefined||integer(n.mesh,0,json.meshes.length-1),'mesh reference');
  need(n.matrix===undefined||list(n.matrix,16)&&n.translation===undefined&&n.rotation===undefined&&n.scale===undefined,'node matrix');
  for(const [k,w] of [['translation',3],['rotation',4],['scale',3]])need(n[k]===undefined||list(n[k],w)&&n[k].every(x=>Number.isFinite(Math.fround(x))),'node transform');
  if(n.children!==undefined){need(Array.isArray(n.children),'children');for(const child of n.children){need(nodeId(child)&&child!==i&&!parents.has(child),'node hierarchy');parents.set(child,i);}}
 }
 function visit(i){need(!visiting.has(i),'node cycle');if(seen.has(i))return;visiting.add(i);for(const c of json.nodes[i].children??[])visit(c);visiting.delete(i);seen.add(i);}
 for(let i=0;i<json.nodes.length;i++)visit(i);
 need(integer(json.scene??0,0,json.scenes.length-1),'scene reference');
 for(const s of json.scenes){need(s&&Array.isArray(s.nodes)&&new Set(s.nodes).size===s.nodes.length&&s.nodes.every(i=>nodeId(i)&&!parents.has(i)),'scene roots');}
 buffer.uri='data:application/octet-stream;base64,'+encode(bin.subarray(0,size));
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

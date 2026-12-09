/** Offline UV phase diversity for M36 iron equipment. Only periodic ORM; no local masks. */
const ABC='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function decode(uri){
 if(typeof uri!=='string'||!uri.startsWith('data:application/octet-stream;base64,'))throw Error('embedded buffer required');
 const s=uri.split(',')[1],out=new Uint8Array(Math.floor(s.length*3/4)-(s.endsWith('==')?2:s.endsWith('=')?1:0));
 let j=0;for(let i=0;i<s.length;i+=4){const a=ABC.indexOf(s[i]),b=ABC.indexOf(s[i+1]),c=Math.max(0,ABC.indexOf(s[i+2])),d=Math.max(0,ABC.indexOf(s[i+3])),v=(a<<18)|(b<<12)|(c<<6)|d;out[j++]=v>>>16;if(j<out.length)out[j++]=v>>>8;if(j<out.length)out[j++]=v;}
 return out;
}
function encode(bytes){let s='';for(let i=0;i<bytes.length;i+=3){const v=(bytes[i]<<16)|((bytes[i+1]??0)<<8)|(bytes[i+2]??0);s+=ABC[v>>>18]+ABC[(v>>>12)&63]+(i+1<bytes.length?ABC[(v>>>6)&63]:'=')+(i+2<bytes.length?ABC[v&63]:'=');}return 'data:application/octet-stream;base64,'+s;}
export function phaseIslands(uv,indices,seed=42){
 if(!(uv instanceof Float32Array)||uv.length%2||!uv.length||!Number.isSafeInteger(seed)||indices.length%3||!indices.length||uv.some(x=>!Number.isFinite(x)))throw Error('invalid island inputs');
 const n=uv.length/2,parent=Int32Array.from({length:n},(_,i)=>i);
 const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
 const union=(a,b)=>{a=root(a);b=root(b);if(a!==b)parent[Math.max(a,b)]=Math.min(a,b);};
 for(let k=0;k<indices.length;k+=3){const a=indices[k],b=indices[k+1],c=indices[k+2];if([a,b,c].some(i=>!Number.isInteger(i)||i<0||i>=n))throw Error('index bounds');union(a,b);union(a,c);}
 const groups=new Map();for(let i=0;i<n;i++){const r=root(i);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(i);}
 const result=uv.slice(),islands=[];let ordinal=0;
 // Low discrepancy phases; neighboring generation-order components differ without random collisions.
 const fract=x=>x-Math.floor(x),offset=fract((seed>>>0)*.6180339887498949);
 for(const ids of groups.values()){
  const phase=[fract(offset+ordinal*.6180339887498949),fract(offset*.73+ordinal*.4142135623730951)];ordinal++;
  for(const i of ids){result[i*2]=uv[i*2]+phase[0];result[i*2+1]=uv[i*2+1]+phase[1];}
  islands.push({firstVertex:ids[0],vertices:ids.length,phase});
 }
 return {uv:result,islands};
}
/** Position-anchored periodic coordinates: consistent modulo a full texture turn across LODs.
 * Use only on torso iron with repeat ORM; not a tangent-space unwrap.
 */
export function spatialIronUV(positions,indices,seed=42){
 if(!(positions instanceof Float32Array)||positions.length%3||!positions.length||positions.some(x=>!Number.isFinite(x)))throw Error('invalid positions');
 const n=positions.length/3,zero=new Float32Array(n*2),groups=phaseIslands(zero,indices,seed).islands;
 const parent=Int32Array.from({length:n},(_,i)=>i);
 const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
 for(let k=0;k<indices.length;k+=3){const a=root(indices[k]);for(const i of [indices[k+1],indices[k+2]]){const b=root(i),q=root(a);if(q!==b)parent[Math.max(q,b)]=Math.min(q,b);}}
 const tau=2*Math.PI,fract=x=>x-Math.floor(x),phase=fract((seed>>>0)*.6180339887498949),uv=new Float32Array(n*2),angles=new Float64Array(n);
 for(let i=0;i<n;i++){const x=positions[i*3],z=positions[i*3+2];if(Math.hypot(x,z)<.01)throw Error('not torso cylindrical geometry');angles[i]=Math.atan2(x,z);}
 for(let i=0;i<n;i++){
  const a=angles[root(i)],delta=Math.atan2(Math.sin(angles[i]-a),Math.cos(angles[i]-a));
  uv[i*2]=4*(a+delta)/tau+phase;uv[i*2+1]=(positions[i*3+1]-1)/.20+phase*.73;
 }
 // A component crossing the opposite side of its anchor is not a supported torso island.
 for(let k=0;k<indices.length;k+=3){const a=indices[k];for(const b of [indices[k+1],indices[k+2]])if(Math.abs(uv[2*a]-uv[2*b])>2)throw Error('ambiguous cylindrical seam');}
 return {uv,islands:groups.map(({firstVertex,vertices})=>({firstVertex,vertices}))};
}
export function diversifyM36Iron(input,seed=42,mode='island-phase'){
 if(!['island-phase','spatial'].includes(mode))throw Error('unknown UV mode');
 if(!input?.asset?.extras?.m34Bridge||input.asset.extras.m34Phase||input.buffers?.length!==1)throw Error('requires unmodified M34 bridge review copy with one buffer');
 const d=JSON.parse(JSON.stringify(input)),old=decode(d.buffers[0].uri);if(old.length!==d.buffers[0].byteLength)throw Error('buffer length');
 const dv=new DataView(old.buffer),pieces=[],report=[];let offset=old.length;
 function accessor(id,type,allowed){
  const a=d.accessors[id],b=d.bufferViews[a?.bufferView],off=(b?.byteOffset??0)+(a?.byteOffset??0);
  if(!a||!b||b.buffer!==0||b.byteStride||a.sparse||a.normalized||a.type!==type||!allowed.includes(a.componentType)||!Number.isInteger(a.count)||a.count<1)throw Error('unsupported accessor');
  const dim=type==='VEC2'?2:type==='VEC3'?3:1,bytes=a.componentType===5123?2:4,end=off+a.count*dim*bytes;
  if(off%bytes||end>old.length||end>(b.byteOffset??0)+b.byteLength)throw Error('accessor bounds');
  return Array.from({length:a.count*dim},(_,i)=>a.componentType===5126?dv.getFloat32(off+i*4,true):a.componentType===5123?dv.getUint16(off+i*2,true):dv.getUint32(off+i*4,true));
 }
 const meshes=new Set((d.nodes??[]).filter(n=>/^M36_Equipment_/.test(n.name??'')).map(n=>n.mesh));
 for(const n of d.nodes??[])if(meshes.has(n.mesh)&&!/^M36_Equipment_/.test(n.name??''))throw Error('shared mesh outside scope');
 for(const mi of meshes)for(const p of d.meshes[mi].primitives){
  const m=d.materials[p.material];if(m?.name!=='M36 iron')continue;
  const q=m.pbrMetallicRoughness,t=q?.metallicRoughnessTexture,s=d.samplers[d.textures[t?.index]?.sampler];
  if(!t||t.texCoord>0||t.extensions||m.normalTexture||m.occlusionTexture||m.emissiveTexture||q.baseColorTexture||m.extensions||p.extensions||p.mode!==undefined&&p.mode!==4||s?.wrapS!==10497||s?.wrapT!==10497)throw Error('phase requires exclusive repeat ORM on UV0');
  const source=p.attributes.TEXCOORD_0,uv=Float32Array.from(accessor(source,'VEC2',[5126])),indices=accessor(p.indices,'SCALAR',[5123,5125]);
  if(uv.length/2!==d.accessors[p.attributes.POSITION].count)throw Error('UV count');
  const phased=mode==='spatial'?spatialIronUV(Float32Array.from(accessor(p.attributes.POSITION,'VEC3',[5126])),indices,seed):phaseIslands(uv,indices,seed),bytes=new Uint8Array(phased.uv.length*4),view=new DataView(bytes.buffer);
  phased.uv.forEach((x,i)=>view.setFloat32(i*4,x,true));
  const pad=(4-offset%4)%4;if(pad){pieces.push(new Uint8Array(pad));offset+=pad;}
  const bv=d.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.length,target:34962})-1;
  const aid=d.accessors.push({bufferView:bv,componentType:5126,count:uv.length/2,type:'VEC2'})-1;
  p.attributes.TEXCOORD_0=aid;pieces.push(bytes);offset+=bytes.length;
  report.push({mesh:mi,sourceUV:source,outputUV:aid,islands:phased.islands,vertices:uv.length/2,bytes:bytes.length});
 }
 if(!report.length)throw Error('no compatible M36 iron equipment');
 const data=new Uint8Array(offset);data.set(old);let at=old.length;for(const p of pieces){data.set(p,at);at+=p.length;}
 d.buffers[0]={...d.buffers[0],byteLength:data.length,uri:encode(data)};
 const audit={seed,mode,primitives:report.length,islandCount:report.reduce((a,b)=>a+b.islands.length,0),additionalBufferBytes:data.length-old.length,report};
 d.asset.extras={...d.asset.extras,m34Phase:audit};return {doc:d,audit};
}

/** Subtle broad cloth variation in rest space, independent of mesh tessellation.
 * Keep source palette and baked shading; no fabric detail or seam geometry is invented.
 */
export function clothTone(x,y,z,condition=1,seed=42){
 if(![x,y,z,condition].every(Number.isFinite)||condition<0||condition>1||!Number.isSafeInteger(seed))throw Error('invalid cloth tone');
 const phase=(seed>>>0)*.000137;
 const a=Math.sin(11*x+7*z+3*y+phase),b=Math.cos(17*y-5*x+phase*.7),c=Math.sin(6*x-13*z+9*y+phase*1.3);
 return 1+(1-condition)*(.016*a+.012*b+.008*c);
}
export function varyM36Cloth(input,condition=input?.asset?.extras?.m34Bridge?.condition,seed=42){
 if(!input?.asset?.extras?.m34Bridge||input.asset.extras.m34Cloth||input.buffers?.length!==1||!Number.isFinite(condition)||condition<0||condition>1||!Number.isSafeInteger(seed))throw Error('invalid cloth review copy');
 const d=JSON.parse(JSON.stringify(input)),old=decode(d.buffers[0].uri),dv=new DataView(old.buffer);
 if(old.length!==d.buffers[0].byteLength)throw Error('buffer length');
 const pieces=[],report=[];let offset=old.length;
 function read(id){const a=d.accessors[id],b=d.bufferViews[a?.bufferView],o=(b?.byteOffset??0)+(a?.byteOffset??0);
  if(!a||!b||b.buffer!==0||b.byteStride||a.sparse||a.normalized||a.type!=='VEC3'||a.componentType!==5126||!Number.isInteger(a.count)||a.count<1||o%4||o+a.count*12>old.length||o+a.count*12>(b.byteOffset??0)+b.byteLength)throw Error('unsupported vertex accessor');
  return Float32Array.from({length:a.count*3},(_,i)=>dv.getFloat32(o+i*4,true));}
 const meshes=new Set((d.nodes??[]).filter(n=>/^M36_Equipment_/.test(n.name??'')).map(n=>n.mesh));
 for(const n of d.nodes??[])if(meshes.has(n.mesh)&&!/^M36_Equipment_/.test(n.name??''))throw Error('shared mesh outside scope');
 for(const mi of meshes)for(const p of d.meshes[mi].primitives){
  if(d.materials[p.material]?.name!=='M36 padding')continue;
  const source=p.attributes.COLOR_0,pos=read(p.attributes.POSITION),color=read(source);
  if(pos.length!==color.length||color.some(x=>!Number.isFinite(x)||x<0||x>1))throw Error('invalid cloth vertex data');
  const data=new Uint8Array(color.length*4),view=new DataView(data.buffer);let min=1,max=1;
  for(let i=0;i<pos.length;i+=3){const gain=clothTone(pos[i],pos[i+1],pos[i+2],condition,seed);min=Math.min(min,gain);max=Math.max(max,gain);for(let k=0;k<3;k++)view.setFloat32((i+k)*4,Math.min(1,color[i+k]*gain),true);}
  if(condition!==1){const pad=(4-offset%4)%4;if(pad){pieces.push(new Uint8Array(pad));offset+=pad;}
   const bv=d.bufferViews.push({buffer:0,byteOffset:offset,byteLength:data.length,target:34962})-1,aid=d.accessors.push({bufferView:bv,componentType:5126,count:color.length/3,type:'VEC3'})-1;
   p.attributes.COLOR_0=aid;pieces.push(data);offset+=data.length;}
  report.push({mesh:mi,sourceColor:source,outputColor:p.attributes.COLOR_0,vertices:color.length/3,minGain:min,maxGain:max});
 }
 if(!report.length)throw Error('no supported M36 padding');
 if(offset!==old.length){const data=new Uint8Array(offset);data.set(old);let at=old.length;for(const p of pieces){data.set(p,at);at+=p.length;}d.buffers[0]={...d.buffers[0],byteLength:data.length,uri:encode(data)};}
 const audit={condition,seed,additionalBufferBytes:offset-old.length,report};d.asset.extras={...d.asset.extras,m34Cloth:audit};return {doc:d,audit};
}

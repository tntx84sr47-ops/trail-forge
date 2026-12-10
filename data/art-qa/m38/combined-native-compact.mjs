// Compact, separate ART transport format. Little endian, 4-byte aligned streams.
// Roundtrip preserves Float32 source channels; UV2 is derived from depth and flow.
const fail=m=>{throw Error(m);};
const need=(x,m)=>{if(!x)fail(m);};
const int=(v,lo,hi)=>Number.isSafeInteger(v)&&v>=lo&&v<=hi;
const base={positions:3,normals:3,colors:3,uv:2},wet={depth:1,flow:2,masks:4};
const kindNames=['terrain','lake','rivers'],align=n=>Math.ceil(n/4)*4;
const keys=k=>k==='terrain'?base:{...base,...wet};
const isWater=k=>k!=='terrain';
export function packCombinedNative(payload){
 need(payload?.schema===1&&payload.reviewOnly===true&&payload.nativeAcceptance===false&&payload.winding==='Godot clockwise'&&payload.coordinateSpace==='world XYZ, Y up; identity MeshInstance transform','payload scope');
 need(Array.isArray(payload.blocks)&&int(payload.blocks.length,3,200)&&Array.isArray(payload.materials)&&payload.materials.length===3,'payload inventory');
 let cursor=0;const streams=[],blocks=[],names=new Set(),byKind={terrain:0,lake:0,rivers:0};
 function add(values,format,count){
  need(Array.isArray(values)&&values.length===count,'stream count');
  const width=format==='f32'||format==='u32'?4:format==='u16'?2:1,offset=align(cursor),length=count*width;
  cursor=offset+length;need(cursor<=16000000,'binary budget');
  streams.push({values,format,offset,length});return {offset,length,count,format};
 }
 for(const b of payload.blocks){
  need(b&&kindNames.includes(b.kind)&&typeof b.name==='string'&&b.name.length<=64&&!names.has(b.name)&&b.material===kindNames.indexOf(b.kind),'block identity');names.add(b.name);
  const n=b.positions?.length/3;need(int(n,3,100000)&&Array.isArray(b.indices)&&int(b.indices.length,3,600000)&&b.indices.length%3===0,'block counts');
  const attrs={};for(const [k,w] of Object.entries(keys(b.kind)))attrs[k]=add(b[k],k==='masks'?'u8':'f32',n*w);
  if(isWater(b.kind)){
   need(Array.isArray(b.uv2)&&b.uv2.length===2*n,'uv2 layout');
   for(let i=0;i<n;i++){const speed=Math.hypot(b.flow[i*2],b.flow[i*2+1]);need(Number.isFinite(Math.fround(speed)),'UV2 Float32 overflow');need(b.uv2[i*2]===b.depth[i]&&b.uv2[i*2+1]===speed,'uv2 derivation');}
  }
  attrs.indices=add(b.indices,n<=65536?'u16':'u32',b.indices.length);
  for(const v of b.indices)need(int(v,0,n-1),'index range');
  for(const v of [b.min,b.max])need(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite),'bounds');
  byKind[b.kind]+=b.indices.length/3;blocks.push({name:b.name,kind:b.kind,material:b.material,vertices:n,min:[...b.min],max:[...b.max],attrs});
 }
 const total=Object.values(byKind).reduce((s,v)=>s+v,0);
 need(total<=1000000&&kindNames.every(k=>byKind[k]>0)&&payload.stats?.nodes===blocks.length&&payload.stats.triangles===total&&kindNames.every(k=>payload.stats.byKind?.[k]===byKind[k]),'stats');
 const binary=new Uint8Array(align(cursor)),dv=new DataView(binary.buffer);
 for(const s of streams){
  for(let i=0;i<s.values.length;i++){
   const v=s.values[i];if(s.format==='f32'){need(Number.isFinite(v)&&Math.fround(v)===v,'non-Float32 source');dv.setFloat32(s.offset+i*4,v,true);}
   else if(s.format==='u16'){need(int(v,0,65535),'u16');dv.setUint16(s.offset+i*2,v,true);}
   else if(s.format==='u32'){need(int(v,0,4294967295),'u32');dv.setUint32(s.offset+i*4,v,true);}
   else {need(int(v,0,255),'u8');dv.setUint8(s.offset+i,v);}
  }
 }
 return {descriptor:{schema:1,format:'M38-COMPACT-NATIVE-LE',reviewOnly:true,nativeAcceptance:false,coordinateSpace:payload.coordinateSpace,winding:payload.winding,materials:JSON.parse(JSON.stringify(payload.materials)),blocks,stats:{nodes:blocks.length,triangles:total,byKind},bytes:binary.length,...(payload.source?{source:JSON.parse(JSON.stringify(payload.source))}:{})},binary};
}
export function unpackCombinedNative(d,binary){
 need(d?.schema===1&&d.format==='M38-COMPACT-NATIVE-LE'&&d.reviewOnly===true&&d.nativeAcceptance===false&&d.coordinateSpace==='world XYZ, Y up; identity MeshInstance transform'&&d.winding==='Godot clockwise','compact scope');
 need(binary instanceof Uint8Array&&int(d.bytes,1,16000000)&&d.bytes===binary.length&&binary.length%4===0,'binary size');
 need(Array.isArray(d.blocks)&&int(d.blocks.length,3,200)&&Array.isArray(d.materials)&&d.materials.length===3,'descriptor inventory');
 const dv=new DataView(binary.buffer,binary.byteOffset,binary.byteLength),names=new Set(),blocks=[],byKind={terrain:0,lake:0,rivers:0};let cursor=0;
 function read(a,format,count){
  const width=format==='u8'?1:format==='u16'?2:4,offset=align(cursor),length=count*width;
  need(a&&a.offset===offset&&a.length===length&&a.count===count&&a.format===format&&offset+length<=binary.length,'stream layout');
  for(let i=cursor;i<offset;i++)need(binary[i]===0,'padding');
  cursor=offset+length;
  const out=[];for(let i=0;i<count;i++){const o=offset+i*width,v=format==='f32'?dv.getFloat32(o,true):format==='u16'?dv.getUint16(o,true):format==='u32'?dv.getUint32(o,true):dv.getUint8(o);need(Number.isFinite(v),'nonfinite stream');out.push(v);}return out;
 }
 for(const b of d.blocks){
  need(b&&kindNames.includes(b.kind)&&typeof b.name==='string'&&b.name.length<=64&&!names.has(b.name)&&b.material===kindNames.indexOf(b.kind)&&int(b.vertices,3,100000),'block descriptor');names.add(b.name);
  const n=b.vertices,layout=keys(b.kind);need(b.attrs&&Object.keys(b.attrs).sort().join(',')===[...Object.keys(layout),'indices'].sort().join(','),'stream set');
  const out={name:b.name,kind:b.kind,material:b.material,min:b.min,max:b.max};
  for(const [k,w] of Object.entries(layout))out[k]=read(b.attrs[k],k==='masks'?'u8':'f32',n*w);
  const a=b.attrs.indices;need(a&&int(a.count,3,600000)&&a.count%3===0,'index count');out.indices=read(a,n<=65536?'u16':'u32',a.count);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];out.uv2=[];
  for(let i=0;i<n;i++){
   for(let k=0;k<3;k++){const v=out.positions[i*3+k];min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v);need(out.colors[i*3+k]>=0&&out.colors[i*3+k]<=1,'color');}
   need(Math.abs(Math.hypot(...out.normals.slice(i*3,i*3+3))-1)<1e-5&&out.normals[i*3+1]>0,'normal');
   if(isWater(b.kind)){need(out.depth[i]>=0&&out.masks[i*4+2]===0&&out.masks[i*4+3]===0,'water channel');const speed=Math.hypot(out.flow[i*2],out.flow[i*2+1]);need(Number.isFinite(Math.fround(speed)),'UV2 Float32 overflow');out.uv2.push(out.depth[i],speed);}
  }
  if(!isWater(b.kind))delete out.uv2;
  need(JSON.stringify(min)===JSON.stringify(b.min)&&JSON.stringify(max)===JSON.stringify(b.max),'bounds');
  for(let i=0;i<out.indices.length;i+=3){const [a,b,c]=out.indices.slice(i,i+3);need([a,b,c].every(v=>int(v,0,n-1)),'index range');const p=out.positions,u=p[b*3]-p[a*3],v=p[b*3+2]-p[a*3+2],x=p[c*3]-p[a*3],z=p[c*3+2]-p[a*3+2];need(v*x-u*z<0,'winding');}
  byKind[b.kind]+=out.indices.length/3;blocks.push(out);
 }
 need(align(cursor)===binary.length,'trailing data');for(let i=cursor;i<binary.length;i++)need(binary[i]===0,'padding');
 const total=Object.values(byKind).reduce((s,v)=>s+v,0);need(total<=1000000&&kindNames.every(k=>byKind[k]>0)&&d.stats?.nodes===blocks.length&&d.stats.triangles===total&&kindNames.every(k=>d.stats.byKind?.[k]===byKind[k]),'stats');
 return {schema:1,reviewOnly:true,nativeAcceptance:false,coordinateSpace:d.coordinateSpace,winding:d.winding,materials:d.materials,blocks,stats:{nodes:blocks.length,triangles:total,byKind},...(d.source?{source:d.source}:{})};
}

/** M36 near lamellar padding review atlas. Restricted to audited 3x3 panel topology.
 * Replaces existing normal + ORM bindings; no new material or primitive. Not for mid LOD.
 */
import {bakeSeamPanel} from './m34-seam-panel.mjs';
const W=[.025,.035,.045,.055],H=[.030,.045,.060,.075];
export function paddingAtlasLayout(size=512){if(![256,512].includes(size))throw Error('unsupported atlas size');const tile=size/4,gutter=4;return {size,tile,gutter,interior:tile-2*gutter};}
const ABC='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function decode(uri){if(!uri?.startsWith('data:application/octet-stream;base64,'))throw Error('embedded buffer required');const s=uri.split(',')[1],a=new Uint8Array(s.length*3/4-(s.endsWith('==')?2:s.endsWith('=')?1:0));let j=0;for(let i=0;i<s.length;i+=4){const v=(ABC.indexOf(s[i])<<18)|(ABC.indexOf(s[i+1])<<12)|(Math.max(0,ABC.indexOf(s[i+2]))<<6)|Math.max(0,ABC.indexOf(s[i+3]));a[j++]=v>>>16;if(j<a.length)a[j++]=v>>>8;if(j<a.length)a[j++]=v;}return a;}
function encode(a){let s='';for(let i=0;i<a.length;i+=3){const v=(a[i]<<16)|((a[i+1]??0)<<8)|(a[i+2]??0);s+=ABC[v>>>18]+ABC[(v>>>12)&63]+(i+1<a.length?ABC[(v>>>6)&63]:'=')+(i+2<a.length?ABC[v&63]:'=');}return 'data:application/octet-stream;base64,'+s;}
const nearest=(a,x)=>a.reduce((best,v,i)=>Math.abs(v-x)<Math.abs(a[best]-x)?i:best,0);
export function classifyPaddingPanels(pos,uv,indices,size=512){
 const {size:N,tile:T,gutter:G,interior:I}=paddingAtlasLayout(size);
 if(pos.length%27||uv.length!==pos.length/3*2||indices.length!==pos.length/27*24||pos.some(x=>!Number.isFinite(x)))throw Error('not audited 3x3 padding layout');
 const panels=[],count=pos.length/27;
 const dist=(a,b)=>Math.hypot(...[0,1,2].map(k=>pos[a*3+k]-pos[b*3+k]));
 const actualUV=new Float32Array(uv.length);
 const expected=[0,1,3,1,4,3,1,2,4,2,5,4,3,4,6,4,7,6,4,5,7,5,8,7];
 for(let p=0;p<count;p++){
  const start=p*9;
  for(let k=0;k<24;k++)if(indices[p*24+k]!==start+expected[k])throw Error('unexpected panel indices');
  for(let j=0;j<9;j++)if(uv[2*(start+j)]!==(j%3)/2||uv[2*(start+j)+1]!==1-Math.floor(j/3)/2)throw Error('unexpected panel UV');
  let width=0,height=0;for(let k=0;k<3;k++){width+=(dist(start+k*3,start+k*3+1)+dist(start+k*3+1,start+k*3+2))/3;height+=(dist(start+k,start+k+3)+dist(start+k+3,start+k+6))/3;}
  if(width<.020||width>.065||height<.022||height>.085)throw Error('outside atlas dimensions');
  const col=nearest(W,width),row=nearest(H,height),tile=row*4+col,error=Math.max(Math.abs(W[col]/width-1),Math.abs(H[row]/height-1));
  if(error>.25)throw Error('panel metric error exceeds 25%');
  for(let j=0;j<9;j++){const i=start+j;actualUV[2*i]=(col*T+G+.5+uv[2*i]*(I-1))/N;actualUV[2*i+1]=(row*T+G+.5+uv[2*i+1]*(I-1))/N;}
  panels.push({start,width,height,tile,error});
 }
 return {panels,uv:actualUV};
}
export function bakePaddingAtlas(tiles,condition=.5,grade=4,seed=42,size=512){
 const {size:N,tile:T,gutter:G,interior:I}=paddingAtlasLayout(size);
 if(!Array.isArray(tiles)||!tiles.length||tiles.some(t=>!Number.isInteger(t)||t<0||t>15))throw Error('atlas tiles');
 const normal=new Uint8Array(N*N*4),orm=new Uint8Array(normal.length);
 for(let i=0;i<normal.length;i+=4){normal.set([128,128,255,255],i);orm.set([255,232,0,255],i);}
 for(const tile of new Set(tiles)){
  const col=tile%4,row=Math.floor(tile/4),a=bakeSeamPanel('quilt_panel',128,grade,seed,condition,[W[col],H[row]]);
  for(let y=0;y<T;y++)for(let x=0;x<T;x++){
   const ix=Math.min(I-1,Math.max(0,x-G)),iy=Math.min(I-1,Math.max(0,y-G)),dst=((row*T+y)*N+col*T+x)*4;
   // Area-weighted resampling in linear normal/ORM space; normalize averaged normals.
   const x0=ix*128/I,x1=(ix+1)*128/I,y0=iy*128/I,y1=(iy+1)*128/I;
   let nx=0,ny=0,nz=0,ao=0,rough=0,total=0;
   for(let sy=Math.floor(y0);sy<Math.ceil(y1);sy++)for(let sx=Math.floor(x0);sx<Math.ceil(x1);sx++){
    const w=Math.max(0,Math.min(x1,sx+1)-Math.max(x0,sx))*Math.max(0,Math.min(y1,sy+1)-Math.max(y0,sy)),src=(sy*128+sx)*4;
    if(!w)continue;
    nx+=w*(a.normal[src]/127.5-1);ny+=w*(a.normal[src+1]/127.5-1);nz+=w*(a.normal[src+2]/127.5-1);
    ao+=w*a.orm[src];rough+=w*(a.orm[src+1]-a.plain.orm[src+1]);total+=w;
   }
   const l=Math.hypot(nx,ny,nz)||1;
   normal.set([Math.round(127.5*(1+nx/l)),Math.round(127.5*(1+ny/l)),Math.round(127.5*(1+nz/l)),255],dst);
   orm.set([Math.round(ao/total),Math.round(Math.max(0,Math.min(255,232+rough/total))),0,255],dst);
  }
 }
 return {size:N,normal,orm,gutter:G,interior:I};
}
export function applyPaddingAtlas(input,{condition=.5,grade=4,seed=42,size=512,encodePNG}={}){
 const {size:N,gutter:G}=paddingAtlasLayout(size);
 if(!input?.asset?.extras?.m36||input.asset.extras.m34PaddingAtlas||input.buffers?.length!==1||typeof encodePNG!=='function')throw Error('requires original M36 review model');
 const meta=input.asset.extras.m36;if(meta.family!=='lamellar'||meta.lod!=='near'||meta.fit!=='core-fit')throw Error('only audited near lamellar core-fit');
 const d=JSON.parse(JSON.stringify(input)),old=decode(d.buffers[0].uri),dv=new DataView(old.buffer);if(old.length!==d.buffers[0].byteLength)throw Error('buffer length');
 function read(id,dim,component){const a=d.accessors[id],b=d.bufferViews[a?.bufferView],o=(b?.byteOffset??0)+(a?.byteOffset??0),s=component===5126?4:2;
  if(!a||!b||b.buffer!==0||b.byteStride||a.sparse||a.normalized||a.componentType!==component||a.type!==({1:'SCALAR',2:'VEC2',3:'VEC3'}[dim])||o%s||o+a.count*dim*s>old.length||o+a.count*dim*s>(b.byteOffset??0)+b.byteLength)throw Error('unsupported accessor');
  return Array.from({length:a.count*dim},(_,i)=>component===5126?dv.getFloat32(o+i*s,true):dv.getUint16(o+i*s,true));}
 const nodes=d.nodes.filter(n=>n.name==='M36_Equipment_lamellar');if(nodes.length!==1)throw Error('unexpected node');
 const mesh=d.meshes[nodes[0].mesh],prims=mesh.primitives.filter(p=>d.materials[p.material]?.name==='M36 padding');if(prims.length!==1)throw Error('unexpected padding');
 const p=prims[0],m=d.materials[p.material],q=m.pbrMetallicRoughness;
 if(d.meshes.flatMap(m=>m.primitives).filter(v=>v.material===p.material).length!==1||!q?.metallicRoughnessTexture||!m.normalTexture||q.baseColorTexture||m.occlusionTexture||m.emissiveTexture||m.extensions||p.extensions||p.attributes.TANGENT)throw Error('unsupported padding material');
 const classified=classifyPaddingPanels(read(p.attributes.POSITION,3,5126),read(p.attributes.TEXCOORD_0,2,5126),read(p.indices,1,5123),N),tiles=[...new Set(classified.panels.map(p=>p.tile))].sort((a,b)=>a-b),atlas=bakePaddingAtlas(tiles,condition,grade,seed,N);
 const bytes=new Uint8Array(Math.ceil(old.length/4)*4+classified.uv.length*4);bytes.set(old);const off=Math.ceil(old.length/4)*4,v=new DataView(bytes.buffer);classified.uv.forEach((x,i)=>v.setFloat32(off+i*4,x,true));
 const bv=d.bufferViews.push({buffer:0,byteOffset:off,byteLength:classified.uv.length*4,target:34962})-1,aid=d.accessors.push({bufferView:bv,componentType:5126,count:classified.uv.length/2,type:'VEC2'})-1,sourceUV=p.attributes.TEXCOORD_0;p.attributes.TEXCOORD_0=aid;
 d.buffers[0]={...d.buffers[0],byteLength:bytes.length,uri:encode(bytes)};
 const sampler=d.samplers.push({magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071})-1;
 const texture=(name,data)=>{const uri=encodePNG(data,N);if(typeof uri!=='string'||!uri.startsWith('data:image/png;base64,'))throw Error('invalid PNG encoder');return d.textures.push({sampler,source:d.images.push({name,uri})-1})-1;};
 m.normalTexture={index:texture('M34 stitched padding normal',atlas.normal),scale:.65};q.metallicRoughnessTexture={index:texture('M34 stitched padding ORM',atlas.orm)};q.roughnessFactor=1;q.metallicFactor=0;
 const report={panels:classified.panels.length,tiles,sourceUV,outputUV:aid,vertices:classified.uv.length/2,maxRelativeMetricError:Math.max(...classified.panels.map(p=>p.error)),additionalBufferBytes:bytes.length-old.length,atlasSize:N,gutter:G,condition,grade,seed};
 d.asset.extras={...d.asset.extras,m34PaddingAtlas:report};return {doc:d,report,atlas};
}

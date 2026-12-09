import {shadeActorProbe,displayRGB} from './actor-lighting-probe.mjs';
/** Offline reference rasterizer for the portable head and hair glTF (embedded buffers,
 * float vertex attributes / u16 or u32 triangles, static untransformed nodes only).
 * It does NOT import GLTF textures, animation or renderer-specific shading.
 */
const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function decode(s){const b=new Uint8Array(Math.floor(s.length*3/4));let n=0,v=0,bits=0;for(const c of s){if(c==='=')break;const k=chars.indexOf(c);if(k<0)continue;v=(v<<6)|k;bits+=6;if(bits>=8){bits-=8;b[n++]=(v>>bits)&255;}}return b.subarray(0,n);}
function accessor(doc,buffers,i){
 const a=doc.accessors[i],bv=doc.bufferViews[a.bufferView],dv=new DataView(buffers[bv.buffer].buffer,buffers[bv.buffer].byteOffset,buffers[bv.buffer].byteLength);
 const count={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],size={5126:4,5123:2,5125:4}[a.componentType],stride=bv.byteStride??count*size,off=(bv.byteOffset??0)+(a.byteOffset??0);
 if(!count||!size||a.sparse)throw Error('Unsupported accessor');
 const get=a.componentType===5126?'getFloat32':a.componentType===5123?'getUint16':'getUint32';
 return Array.from({length:a.count},(_,r)=>count===1?dv[get](off+r*stride,true):Array.from({length:count},(_,c)=>dv[get](off+r*stride+c*size,true)));
}
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const unit=v=>{const n=Math.hypot(...v);return n?v.map(x=>x/n):[0,1,0];};
function load(doc,isHair){
 const buffers=doc.buffers.map(b=>{if(!b.uri?.startsWith('data:'))throw Error('Expected embedded glTF');return decode(b.uri.split(',')[1]);});
 return doc.meshes.flatMap(m=>m.primitives.map(p=>{
  const mat=doc.materials[p.material].pbrMetallicRoughness;
  return {kind:isHair?'hair':m.name==='eyes'?'eye':'skin',p:accessor(doc,buffers,p.attributes.POSITION),n:accessor(doc,buffers,p.attributes.NORMAL),i:accessor(doc,buffers,p.indices),c:p.attributes.COLOR_0===undefined?null:accessor(doc,buffers,p.attributes.COLOR_0),base:mat.baseColorFactor.slice(0,3)};
 }));
}
export function renderPortableHead(head,hair,width,height,enhanced,{yaw=.30}={}){
 const meshes=[...load(head,false),...load(hair,true)],zbuf=new Float64Array(width*height).fill(-Infinity),pixels=new Uint8ClampedArray(width*height*4);
 const cs=Math.cos(yaw),sn=Math.sin(yaw),scale=height/.405,cx=width*.5,cy=height*.49;
 const view=[sn,0,cs],right=[cs,0,-sn],L=unit([-.65,.56,.48]);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){const a=clamp(1-Math.hypot((i-width/2)/width,(j-height/2)/height));pixels.set([23+19*a,31+20*a,36+20*a,255],(j*width+i)*4);}
 const project=p=>[cx+dot([p[0],p[1],p[2]-.035],right)*scale,cy-p[1]*scale,dot(p,view)];
 const edge=(a,b,x,y)=>(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);
 for(const mesh of meshes){
  const pp=mesh.p.map(project);
  for(let k=0;k<mesh.i.length;k+=3){
   const ids=mesh.i.slice(k,k+3),[a,b,c]=ids.map(i=>pp[i]),area=edge(a,b,c[0],c[1]);
   if(Math.abs(area)<1e-8)continue;
   const loX=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),hiX=Math.min(width-1,Math.ceil(Math.max(a[0],b[0],c[0]))),loY=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),hiY=Math.min(height-1,Math.ceil(Math.max(a[1],b[1],c[1])));
   for(let j=loY;j<=hiY;j++)for(let i=loX;i<=hiX;i++){
    const x=i+.5,y=j+.5,u=edge(b,c,x,y)/area,v=edge(c,a,x,y)/area,w=1-u-v;
    if(Math.min(u,v,w)<-1e-7)continue;
    const depth=u*a[2]+v*b[2]+w*c[2],ix=j*width+i;if(depth<=zbuf[ix])continue;zbuf[ix]=depth;
    const interp=attr=>[0,1,2].map(d=>u*attr[ids[0]][d]+v*attr[ids[1]][d]+w*attr[ids[2]][d]);
    let n=unit(interp(mesh.n));if(mesh.kind==='hair'&&dot(n,view)<0)n=n.map(x=>-x);
    const p=interp(mesh.p),albedo=mesh.c?interp(mesh.c).map((x,i)=>clamp(x*mesh.base[i])):mesh.base;
    const thickness=mesh.kind==='skin'?clamp((Math.abs(p[0])-.083)/.027):0;
    const occ=mesh.kind==='skin'?1-.18*Math.exp(-((p[1]+.105)**2)/.0005)-.10*Math.exp(-((p[1]-.034)**2)/.00017):1;
    const rgb=displayRGB(shadeActorProbe({kind:mesh.kind,albedo,normal:n,view,light:L,thickness,occlusion:occ,enhanced}));
    pixels.set([...rgb,255],ix*4);
   }
  }
 }
 return {pixels,covered:zbuf.reduce((n,z)=>n+(Number.isFinite(z)?1:0),0)};
}

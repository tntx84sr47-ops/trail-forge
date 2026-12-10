// V10.2 portable self-contained glTF 2.0 export; no external packages.
import {groundCluster,CLUSTER_KINDS} from "./m35-ground-cluster.mjs";
import {groundDetailMesh} from "./m35-ground-detail-mesh.mjs";
export function vertexNormals(mesh){
 const {positions:p,indices}=mesh,n=new Float64Array(p.length);
 for(let k=0;k<indices.length;k+=3){
  const [a,b,c]=indices.slice(k,k+3).map(v=>v*3),u=[p[b]-p[a],p[b+1]-p[a+1],p[b+2]-p[a+2]],v=[p[c]-p[a],p[c+1]-p[a+1],p[c+2]-p[a+2]],q=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  for(const i of [a,b,c])for(let j=0;j<3;j++)n[i+j]+=q[j];
 }
 for(let i=0;i<n.length;i+=3){const len=Math.hypot(n[i],n[i+1],n[i+2]);if(len<1e-12){n[i]=0;n[i+1]=1;n[i+2]=0;}else for(let j=0;j<3;j++)n[i+j]/=len;}
 return Array.from(n);
}
const chars="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function base64(bytes){let s="";for(let i=0;i<bytes.length;i+=3){let v=(bytes[i]<<16)|((bytes[i+1]||0)<<8)|(bytes[i+2]||0);s+=chars[(v>>18)&63]+chars[(v>>12)&63]+(i+1<bytes.length?chars[(v>>6)&63]:"=")+(i+2<bytes.length?chars[v&63]:"=");}return s;}
export function buildGroundClusterGltf(seed=42){
 if(!Number.isSafeInteger(seed)||seed>Number.MAX_SAFE_INTEGER-100||seed<Number.MIN_SAFE_INTEGER+100)throw Error("invalid seed");
 const doc={asset:{version:"2.0",generator:"Trail Frontier M3.5 V10.2"},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[{name:"ground detail double-sided",doubleSided:true,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:.88}},{name:"ground detail closed",doubleSided:false,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:.88}}],accessors:[],bufferViews:[],buffers:[]};
 const bytes=[];
 function accessor(values,components,type,target,bounds=false){
  while(bytes.length%4)bytes.push(0);
  const offset=bytes.length,b=new ArrayBuffer(values.length*(type===5126?4:2)),d=new DataView(b);
  values.forEach((v,i)=>type===5126?d.setFloat32(i*4,v,true):d.setUint16(i*2,v,true));bytes.push(...new Uint8Array(b));
  const view=doc.bufferViews.length;doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:b.byteLength,target});
  const a={bufferView:view,componentType:type,count:values.length/components,type:components===3?"VEC3":"SCALAR"};
  if(bounds){a.min=Array(components).fill(Infinity);a.max=Array(components).fill(-Infinity);values.forEach((v,i)=>{const j=i%components;v=Math.fround(v);a.min[j]=Math.min(a.min[j],v);a.max[j]=Math.max(a.max[j],v);});}
  doc.accessors.push(a);return doc.accessors.length-1;
 }
 const entries=[...["stone","root","twig","leaf","needle"].map(kind=>({kind,make:groundDetailMesh})),...CLUSTER_KINDS.map(kind=>({kind,make:groundCluster}))];
 const metrics=[];
 for(let i=0;i<entries.length;i++)for(let lod=0;lod<2;lod++){
  const {kind,make}=entries[i],m=make(kind,seed,lod),name=kind+"_lod"+lod;
  const pos=accessor(m.positions,3,5126,34962,true),normal=accessor(vertexNormals(m),3,5126,34962),color=accessor(m.colors,3,5126,34962),indices=accessor(m.indices,1,5123,34963);
  const mesh=doc.meshes.length;doc.meshes.push({name,primitives:[{attributes:{POSITION:pos,NORMAL:normal,COLOR_0:color},indices,material:m.doubleSided?0:1,mode:4}]});
  const node=doc.nodes.length;doc.nodes.push({name,mesh,translation:[(i%5)*1.3,0,Math.floor(i/5)*2.4+lod*1.1]});doc.scenes[0].nodes.push(node);
  metrics.push({name,vertices:m.positions.length/3,triangles:m.indices.length/3});
 }
 doc.buffers.push({byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+base64(bytes)});
 return {doc,metrics};
}

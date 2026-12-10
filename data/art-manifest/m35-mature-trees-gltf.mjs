// V10.15-ART portable full-crown tree study, original vertex colors.
import {TREE_FORMS,matureTree} from "./m35-mature-trees.mjs";
import {bytesToBase64} from "./m35-refined-textured-gltf.mjs";
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,i)=>v-b[i]);
function normals(m){
 const n=new Float64Array(m.positions.length);
 for(let i=0;i<m.indices.length;i+=3){const ids=m.indices.slice(i,i+3),[a,b,c]=ids.map(j=>m.positions.slice(j*3,j*3+3)),q=cross(sub(b,a),sub(c,a));for(const j of ids)for(let k=0;k<3;k++)n[j*3+k]+=q[k];}
 for(const [a,b] of m.seams)for(let k=0;k<3;k++)n[a*3+k]=n[b*3+k]=n[a*3+k]+n[b*3+k];
 const out=[];for(let i=0;i<n.length;i+=3){const q=Array.from(n.slice(i,i+3)),l=Math.hypot(...q);if(l<1e-12)throw Error("zero normal");out.push(...q.map(v=>v/l));}return out;
}
export function matureTreeGltf(seed=42){
 const d={asset:{version:"2.0",generator:"Trail Frontier M3.5 V10.15-ART"},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[{name:"Original tree vertex colors",doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.84}}],accessors:[],bufferViews:[],buffers:[]},bytes=[];
 function accessor(a,k,type,target,bounds=false){
  while(bytes.length%4)bytes.push(0);const offset=bytes.length,w=type===5126?4:2,b=new ArrayBuffer(a.length*w),v=new DataView(b);
  for(let i=0;i<a.length;i++){if(!Number.isFinite(a[i]))throw Error("invalid accessor");if(w===4)v.setFloat32(i*w,a[i],true);else{if(!Number.isInteger(a[i])||a[i]<0||a[i]>65535)throw Error("index overflow");v.setUint16(i*w,a[i],true);}}
  for(const x of new Uint8Array(b))bytes.push(x);
  const bufferView=d.bufferViews.push({buffer:0,byteOffset:offset,byteLength:b.byteLength,...(target?{target}:{})})-1,acc={bufferView,componentType:type,count:a.length/k,type:k===1?"SCALAR":"VEC"+k};
  if(bounds){acc.min=Array(k).fill(Infinity);acc.max=Array(k).fill(-Infinity);for(let i=0;i<a.length;i++){const x=w===4?Math.fround(a[i]):a[i],j=i%k;acc.min[j]=Math.min(acc.min[j],x);acc.max[j]=Math.max(acc.max[j],x);}}
  return d.accessors.push(acc)-1;
 }
 for(const [i,kind] of TREE_FORMS.entries())for(const lod of [0,1]){
  const m=matureTree(kind,seed,lod,"summer","full"),name=kind+"_lod"+lod,attributes={POSITION:accessor(m.positions,3,5126,34962,true),NORMAL:accessor(normals(m),3,5126,34962),TEXCOORD_0:accessor(m.uv,2,5126,34962),COLOR_0:accessor(m.colors,3,5126,34962)};
  const mesh=d.meshes.push({name,primitives:[{attributes,indices:accessor(m.indices,1,5123,34963,true),material:0,mode:4}],extras:{kind,lod,radius:m.radius,height:m.height,season:"summer",crownMode:"full"}})-1;
  d.scenes[0].nodes.push(d.nodes.push({name,mesh,translation:[i*20,0,lod*20]})-1);
 }
 while(bytes.length%4)bytes.push(0);d.buffers=[{byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+bytesToBase64(bytes)}];return d;
}

/** Node regression on real hero dependency and M36 torso builder, no native renderer. 
 * node data/art-manifest/m34-m36-uv-phase-check.mjs data/art-manifest/hero-portable-complete-body.gltf
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildEquipment} from './m36-portable-equipment.mjs';
import {bridgeM36} from './m34-m36-material-bridge.mjs';
import {diversifyM36Iron} from './m34-m36-uv-phase.mjs';
import {png} from './m34-pbr-export.mjs';
const base=JSON.parse(readFileSync(process.argv[2],'utf8')),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const decode=uri=>Buffer.from(uri.split(',')[1],'base64');
let count=0;const ck=(v,m)=>{assert.ok(v,m);count++};
for(const lod of ['mid','near']){
 const eq=buildEquipment(base,'lamellar',lod,'core-fit');
 const review=bridgeM36(eq.doc,{size:64,grade:4,condition:.5,encodePNG:(a,n)=>'data:image/png;base64,'+png(a,n,false).toString('base64')}).doc;
 const {doc,audit}=diversifyM36Iron(review);
 for(const k of ['nodes','skins','animations','scenes','materials','images','textures','samplers'])ck(same(doc[k],review[k]),k);
 const old=decode(review.buffers[0].uri),next=decode(doc.buffers[0].uri);
 ck(next.subarray(0,old.length).equals(old),'old bytes');ck(next.length===old.length+audit.additionalBufferBytes,'length');
 ck(same(doc.accessors.slice(0,review.accessors.length),review.accessors),'old accessors');
 const dv=new DataView(next.buffer,next.byteOffset,next.byteLength);
 function read(id,dim){const a=doc.accessors[id],b=doc.bufferViews[a.bufferView],o=(b.byteOffset??0)+(a.byteOffset??0);return Array.from({length:a.count*dim},(_,i)=>a.componentType===5126?dv.getFloat32(o+i*4,true):a.componentType===5123?dv.getUint16(o+i*2,true):dv.getUint32(o+i*4,true));}
 let maxError=0,degenerate=0,changed=0;
 for(const q of audit.report){
  const a=read(q.sourceUV,2),b=read(q.outputUV,2),p=doc.meshes[q.mesh].primitives.find(p=>p.attributes.TEXCOORD_0===q.outputUV),ix=read(p.indices,1);
  const original=review.meshes[q.mesh].primitives.find(p=>p.attributes.TEXCOORD_0===q.sourceUV);
  ck(same({...p,attributes:{...p.attributes,TEXCOORD_0:q.sourceUV}},original),'only UV');
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])changed++;
  for(let i=0;i<ix.length;i+=3){
   const [u,v,w]=ix.slice(i,i+3);
   for(const j of [v,w])for(let k=0;k<2;k++)maxError=Math.max(maxError,Math.abs((a[j*2+k]-a[u*2+k])-(b[j*2+k]-b[u*2+k])));
   const cross=z=>(z[v*2]-z[u*2])*(z[w*2+1]-z[u*2+1])-(z[v*2+1]-z[u*2+1])*(z[w*2]-z[u*2]);
   const before=cross(a),after=cross(b);ck(Math.abs(before-after)<1e-6,'UV area');
   if(Math.abs(before)<1e-9){degenerate++;ck(Math.abs(after)<1e-9,'degenerate unchanged');}else ck(Math.sign(before)===Math.sign(after),'orientation');
  }
 }
 ck(maxError<1e-6,'phase gradient');ck(changed>0,'changed');ck(audit.islandCount>10,'islands');
 console.log(JSON.stringify({lod,vertices:eq.audit.vertices,triangles:eq.audit.triangles,islands:audit.islandCount,bytes:audit.additionalBufferBytes,degenerate,maxError}));
}
console.log('M34 UV phase:',count,'assertions passed');

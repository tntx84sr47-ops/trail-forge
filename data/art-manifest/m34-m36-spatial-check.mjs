/** node data/art-manifest/m34-m36-spatial-check.mjs <hero.gltf> */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildEquipment} from './m36-portable-equipment.mjs';
import {bridgeM36} from './m34-m36-material-bridge.mjs';
import {diversifyM36Iron,varyM36Cloth,clothTone} from './m34-m36-uv-phase.mjs';
import {png} from './m34-pbr-export.mjs';
const base=JSON.parse(readFileSync(process.argv[2],'utf8')),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),decode=d=>Buffer.from(d.buffers[0].uri.split(',')[1],'base64');
let count=0;const ck=(v,m)=>{assert.ok(v,m);count++};
function unchanged(a,b){for(const k of ['nodes','skins','animations','scenes','materials','images','textures','samplers'])ck(same(a[k],b[k]),k);const old=decode(a);ck(decode(b).subarray(0,old.length).equals(old),'original bytes');}
function reader(d){const b=decode(d),dv=new DataView(b.buffer,b.byteOffset,b.byteLength);return (id,dim)=>{const a=d.accessors[id],v=d.bufferViews[a.bufferView],o=(v.byteOffset??0)+(a.byteOffset??0);return Array.from({length:a.count*dim},(_,i)=>dv.getFloat32(o+i*4,true));};}
for(const lod of ['mid','near']){
 const eq=buildEquipment(base,'lamellar',lod,'core-fit'),review=bridgeM36(eq.doc,{size:64,grade:4,condition:.5,encodePNG:(a,n)=>'data:image/png;base64,'+png(a,n,false).toString('base64')}).doc;
 const {doc,audit}=diversifyM36Iron(review,42,'spatial');unchanged(review,doc);const read=reader(doc);
 let max=0;for(const q of audit.report){
  const p=doc.meshes[q.mesh].primitives.find(p=>p.attributes.TEXCOORD_0===q.outputUV),pos=read(p.attributes.POSITION,3),uv=read(q.outputUV,2),phase=(42*.6180339887498949)%1;
  for(let i=0;i<pos.length/3;i++){const u=4*Math.atan2(pos[i*3],pos[i*3+2])/(2*Math.PI)+phase,v=(pos[i*3+1]-1)/.20+phase*.73,d=uv[i*2]-u,err=Math.max(Math.abs(d-Math.round(d)),Math.abs(uv[i*2+1]-v));max=Math.max(max,err);ck(err<1e-6,'position-anchored phase');}
 }
 const fresh=varyM36Cloth(doc,1),toned=varyM36Cloth(doc,.5);ck(same(fresh.doc.buffers,doc.buffers),'fresh bytes');ck(same(fresh.doc.meshes,doc.meshes),'fresh meshes');unchanged(doc,toned.doc);const readC=reader(toned.doc);
 for(const q of toned.audit.report){const p=toned.doc.meshes[q.mesh].primitives.find(p=>p.attributes.COLOR_0===q.outputColor),a=readC(q.sourceColor,3),b=readC(q.outputColor,3),pos=readC(p.attributes.POSITION,3);
  for(let i=0;i<a.length;i+=3){const gain=clothTone(pos[i],pos[i+1],pos[i+2],.5);ck(gain>=.982&&gain<=1.018,'tone bound');for(let k=0;k<3;k++)ck(Math.abs(b[i+k]-Math.min(1,a[i+k]*gain))<1e-7,'color');}
 }
 console.log(JSON.stringify({lod,max,ironVertices:audit.report[0].vertices,cloth:toned.audit.report[0]}));
}
console.log('M34 rest-space:',count,'assertions passed');

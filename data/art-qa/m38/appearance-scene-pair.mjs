// Separate explicit appearance package. Never replace canonical #938 output.
import {corridorSpatialGltf} from './corridor-spatial-gltf.mjs';
import {spatialWaterGltf} from './water-spatial-gltf.mjs';
import {combineSpatialScene} from './spatial-scene-package.mjs';
import {bankTerrainPalette} from './local-bank-palette.mjs';
import {localShallowPalette} from './local-shallow-palette.mjs';
import {confluenceAppearance} from './confluence-appearance.mjs';
import {patchPackedWaterAppearance} from './patch-packed-water-appearance.mjs';
export const APPEARANCE_VERSION='m38-local-bank-shallow-confluence-v1';
export function buildAppearancePair(g,terrain,water,packed,decode,encode,{span=100}={}){
 if(![60,100].includes(span))throw Error('review span');
 const palette=bankTerrainPalette(g,terrain,water),shallow=localShallowPalette(g,water),refined=confluenceAppearance(shallow);
 const t=corridorSpatialGltf(g,terrain,encode,{span}),w=spatialWaterGltf(packed,g.w,span,decode,encode);
 const original=combineSpatialScene([{kind:'terrain',doc:t.doc},{kind:'water',doc:w.doc}],decode,encode);
 const td=JSON.parse(JSON.stringify(t.doc));
 // Only replace each existing COLOR_0 buffer, retaining exact block order.
 for(const [i,c] of t.chunks.entries()){
  const p=td.meshes[td.nodes[i].mesh].primitives[0],a=td.accessors[p.attributes.COLOR_0],v=td.bufferViews[a.bufferView];
  if(a.count!==c.vertices||a.componentType!==5126||a.type!=='VEC3'||v.byteLength!==c.vertices*12||v.byteOffset||a.byteOffset||td.bufferViews.filter(x=>x.buffer===v.buffer).length!==1)throw Error('terrain colour layout');
  const bytes=new Uint8Array(v.byteLength),dv=new DataView(bytes.buffer);
  c.sourceVertices.forEach((j,k)=>{for(let q=0;q<3;q++){const x=palette.after[j*3+q];if(!Number.isFinite(x)||x<0||x>1)throw Error('colour range');dv.setFloat32(k*12+q*4,x,true);}});
  td.buffers[v.buffer]={byteLength:bytes.length,uri:'data:application/octet-stream;base64,'+encode(bytes)};
 }
 const wet=patchPackedWaterAppearance(packed,water,refined,decode,encode),wp=spatialWaterGltf(wet.doc,g.w,span,decode,encode);
 const candidate=combineSpatialScene([{kind:'terrain',doc:td},{kind:'water',doc:wp.doc}],decode,encode);
 candidate.doc.extras.appearanceVersion=APPEARANCE_VERSION;
 return {original,candidate,stats:{bank:palette.stats,shallow:shallow.stats,confluence:refined.stats}};
}
// Strict matched package parity: byte differences permitted ONLY in colour and mask G.
export function compareAppearancePair(a,b,decode){
 const need=(v,m)=>{if(!v)throw Error(m);},same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 for(const k of ['asset','scene','scenes','nodes','meshes','materials','accessors','bufferViews'])need(same(a[k],b[k]),'metadata '+k);
 const e={...b.extras};delete e.appearanceVersion;need(b.extras.appearanceVersion===APPEARANCE_VERSION&&same(a.extras,e),'appearance tag');
 need(a.buffers.length===1&&b.buffers.length===1&&a.buffers[0].byteLength===b.buffers[0].byteLength,'buffer size');
 const x=decode(a.buffers[0].uri.split(',')[1]),y=decode(b.buffers[0].uri.split(',')[1]);need(x.length===y.length&&x.length===a.buffers[0].byteLength,'decoded size');
 const allowed=new Uint8Array(x.length),stats={bytes:x.length,changedBytes:0,terrainColorVertices:0,waterColorVertices:0,roughnessVertices:0,vertices:0,triangles:0};
 for(const n of a.nodes){const p=a.meshes[n.mesh].primitives[0],terrain=n.extras.reviewKind==='terrain';stats.triangles+=a.accessors[p.indices].count/3;
  const c=a.accessors[p.attributes.COLOR_0],v=a.bufferViews[c.bufferView];need(c.type==='VEC3'&&c.componentType===5126&&v.byteLength===c.count*12,'color');stats.vertices+=c.count;
  const yd=new DataView(y.buffer,y.byteOffset,y.byteLength);
  for(let i=0;i<c.count;i++){const off=v.byteOffset+i*12;let changed=false;for(let k=0;k<3;k++){const z=yd.getFloat32(off+k*4,true);need(Number.isFinite(z)&&z>=0&&z<=1,'colour value');}for(let k=0;k<12;k++){allowed[off+k]=1;if(x[off+k]!==y[off+k])changed=true;}if(changed)stats[terrain?'terrainColorVertices':'waterColorVertices']++;}
  if(!terrain){const m=a.accessors[p.attributes._WATER_MASK],v=a.bufferViews[m.bufferView];need(m.count===c.count&&m.normalized===true&&v.byteLength===m.count*4,'mask');
   for(let i=0;i<m.count;i++){const off=v.byteOffset+i*4+1;allowed[off]=1;if(x[off]!==y[off])stats.roughnessVertices++;}
  }
 }
 for(let i=0;i<x.length;i++)if(x[i]!==y[i]){need(allowed[i]===1,'nonappearance byte '+i);stats.changedBytes++;}
 return stats;
}

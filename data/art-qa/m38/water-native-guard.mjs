// Strict ART staging boundary, not a general glTF validator or trust authority.
import {nativeWaterPayload} from './water-native-payload.mjs';
const need=(v,m)=>{if(!v)throw Error(m);};
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export function guardedNativePayload(doc,decode){
 need(doc?.asset?.version==='2.0','glTF version');
 for(const key of ['nodes','meshes','accessors','bufferViews','buffers','scenes'])need(Array.isArray(doc[key])&&doc[key].length<=10000,'invalid '+key);
 need(integer(doc.scene,0,doc.scenes.length-1),'scene index');
 const roots=doc.scenes[doc.scene]?.nodes;need(Array.isArray(roots),'scene roots');
 const used=new Set(),meshes=new Set();
 for(const kind of ['lake','rivers']){
  const hits=doc.nodes.map((n,i)=>n?.name===kind+'_water_review'?i:-1).filter(i=>i>=0);
  need(hits.length===1,'ambiguous water node');const id=hits[0],n=doc.nodes[id];
  need(roots.filter(v=>v===id).length===1&&!doc.nodes.some(q=>q?.children?.includes(id)),'water node must be a unique scene root');
  need(!n.children?.length&&!('skin' in n)&&!('weights' in n),'unexpected water node attachments');
  need(integer(n.mesh,0,doc.meshes.length-1)&&!meshes.has(n.mesh),'water mesh identity');meshes.add(n.mesh);
  const ps=doc.meshes[n.mesh]?.primitives;need(Array.isArray(ps)&&ps.length===1,'water primitive count');const p=ps[0];
  need((p.mode===undefined||p.mode===4)&&!p.targets?.length&&!p.extensions,'water primitive mode');
  const at=p.attributes;need(at&&Object.keys(at).sort().join(',')==='COLOR_0,NORMAL,POSITION,TEXCOORD_0,_DEPTH,_FLOW,_WATER_MASK','water attribute set');
  const N=doc.accessors[at.POSITION]?.count;need(integer(N,3,100000),'water vertex budget');
  const idx=doc.accessors[p.indices];need(idx&&integer(idx.count,3,600000)&&idx.count%3===0,'water index budget');
  for(const [key,aId] of [...Object.entries(at),['indices',p.indices]]){
   need(integer(aId,0,doc.accessors.length-1)&&!used.has(aId),'accessor identity');used.add(aId);
   const a=doc.accessors[aId];need(a&&integer(a.bufferView,0,doc.bufferViews.length-1),'bufferView index');
   need(key==='_WATER_MASK'?a.normalized===true:!a.normalized,'unexpected normalization');
   const v=doc.bufferViews[a.bufferView];need(v&&integer(v.buffer,0,doc.buffers.length-1),'buffer index');
   const b=doc.buffers[v.buffer];need(b&&integer(b.byteLength,1,4800000)&&typeof b.uri==='string','buffer budget');
   const prefix='data:application/octet-stream;base64,';need(b.uri.startsWith(prefix),'buffer URI');const s=b.uri.slice(prefix.length);
   need(s.length===4*Math.ceil(b.byteLength/3)&&/^[A-Za-z0-9+/]+={0,2}$/.test(s),'base64 shape');
  }
 }
 const result=nativeWaterPayload(doc,decode);
 for(const m of Object.values(result.surfaces))need(m.colors.every(v=>v>=0&&v<=1),'linear color range');
 return result;
}
export function checkedStagingRow(manifest,expectedPins){
 need(manifest?.schema===1&&manifest.reviewOnly===true&&manifest.nativeAcceptance===false,'review manifest');
 need(manifest.pins?.revision===expectedPins.revision&&Array.isArray(manifest.pins.files)&&manifest.pins.files.length===expectedPins.files.length&&expectedPins.files.every((p,i)=>p.path===manifest.pins.files[i]?.path&&p.sha===manifest.pins.files[i]?.sha),'world pin mismatch');
 need(Array.isArray(manifest.outputs),'manifest outputs');const rows=manifest.outputs.filter(o=>o?.path==='golden-water-staging.gltf');
 need(rows.length===1,'ambiguous staging file');const row=rows[0];need(integer(row.bytes,1,16000000)&&/^[a-f0-9]{64}$/.test(row.sha256),'staging file metadata');return row;
}

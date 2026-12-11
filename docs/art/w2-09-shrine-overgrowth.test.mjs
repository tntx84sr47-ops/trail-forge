// W2-09: full saved-scene route regression, independent of source generators.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {inspectShrinePassage} from './w2-09-shrine-passage.mjs';
export function inspectSavedOvergrowth(assets){
 const scene={visible:true,parent:null},meshes=[],root={name:'gallery',visible:true,parent:scene,updateWorldMatrix(){},traverse(fn){fn(this);meshes.forEach(fn);}};
 scene.traverse=fn=>{fn(scene);root.traverse(fn);};
 function decode(uri){
  const s=uri.split(',')[1],abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',out=[];
  for(let i=0;i<s.length;i+=4){const n=(abc.indexOf(s[i])<<18)|(abc.indexOf(s[i+1])<<12)|(Math.max(0,abc.indexOf(s[i+2]))<<6)|Math.max(0,abc.indexOf(s[i+3]));out.push(n>>16&255);if(s[i+2]!=='=')out.push(n>>8&255);if(s[i+3]!=='=')out.push(n&255);}
  return Uint8Array.from(out);
 }
 for(const [asset,g] of assets.entries()){
  const buffers=g.buffers.map(b=>{const a=decode(b.uri);assert(a.length===b.byteLength);return new DataView(a.buffer);});
  for(const node of g.nodes){
   assert(!node.rotation&&!node.scale&&!node.matrix);
   const m=g.meshes[node.mesh];assert(m.primitives.length===1);const p=m.primitives[0],a=g.accessors[p.attributes.POSITION],b=g.bufferViews[a.bufferView],v=buffers[b.buffer];
   assert(a.componentType===5126&&a.type==='VEC3'&&b.byteStride===60);
   const pos=Array.from({length:a.count},(_,j)=>[0,1,2].map(k=>v.getFloat32(b.byteOffset+(a.byteOffset??0)+j*60+k*4,true)));
   const ix=g.accessors[p.indices],ib=g.bufferViews[ix.bufferView];assert(ix.componentType===5123);
   const indices=Array.from({length:ix.count},(_,j)=>buffers[ib.buffer].getUint16(ib.byteOffset+(ix.byteOffset??0)+j*2,true));
   assert(indices.every(i=>i<pos.length));
   const t=node.translation??[0,0,0],matrix=[1,0,0,0,0,1,0,0,0,0,1,0,...t,1];
   meshes.push({name:asset+':'+node.name,visible:true,parent:root,isMesh:true,matrixWorld:{elements:matrix},geometry:{attributes:{position:{itemSize:3,count:pos.length,getX:i=>pos[i][0],getY:i=>pos[i][1],getZ:i=>pos[i][2]}},index:{count:indices.length,getX:i=>indices[i]}}});
  }
 }
 const rows=[];try{for(let z=2;z>=-10;z-=.5){
  globalThis.window={__tf:{scene,state:{},game:{heightAt:()=>0}},__tfB1:{dg:()=>({door:{x:0,z},boss:{x:0,z:z-10}})}};
  const p=inspectShrinePassage({rootName:'gallery',halfDepth:.3});assert(p.hits===0,'obstructed at '+z);assert(p.triangles===12824);rows.push({z,triangles:p.triangles,hits:p.hits});
 }}finally{delete globalThis.window;}
 return {assets:assets.length,meshes:meshes.length,probes:rows.length,triangles:rows[0].triangles,triangleTests:rows.reduce((s,x)=>s+x.triangles,0),hits:rows.reduce((s,x)=>s+x.hits,0),rows};
}
if(process.argv.includes('--run')){
 const names=['w2-09-shrine-gallery.gltf','w2-09-shrine-vault-addon.gltf','w2-09-shrine-entrance-addon.gltf','w2-09-shrine-overgrowth-addon.gltf'];
 console.log(JSON.stringify(inspectSavedOvergrowth(names.map(n=>JSON.parse(readFileSync(new URL(n,import.meta.url),'utf8')))),null,2));
}

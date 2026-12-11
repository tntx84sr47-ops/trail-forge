// W2-09 offline vault regression; no renderer or physics.
import assert from 'node:assert/strict';
import {buildVaultGallery} from './w2-09-shrine-vault.mjs';
import {buildShrineArch} from './w2-09-shrine-arch.mjs';
import {inspectShrinePassage} from './w2-09-shrine-passage.mjs';
export function testVault(){
 const g=buildVaultGallery(),sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 let edges=0,minVolume=Infinity;
 for(const p of g.pieces){
  let vol=0;const m=new Map();
  for(let i=p.firstTriangle*3;i<(p.firstTriangle+p.triangles)*3;i+=3){
   const [a,b,c]=g.indices.slice(i,i+3).map(k=>g.rows[k]),xyz=[a,b,c].map(v=>v.slice(0,3)),n=cross(sub(xyz[1],xyz[0]),sub(xyz[2],xyz[0]));
   assert(Math.hypot(...n)>1e-10&&dot(n,a.slice(3,6))>0,p.name+' winding');
   vol+=dot(xyz[0],cross(xyz[1],xyz[2]))/6;
   const keys=xyz.map(v=>v.map(x=>Math.round(x*1e8)).join(','));
   for(let j=0;j<3;j++){const a=keys[j],b=keys[(j+1)%3],key=a<b?a+'|'+b:b+'|'+a,v=m.get(key)??[0,0];v[0]++;v[1]+=a<b?1:-1;m.set(key,v);}
  }
  assert(vol>1e-8&&[...m.values()].every(v=>v[0]===2&&v[1]===0),p.name+' closed positive volume');
  edges+=m.size;minVolume=Math.min(minVolume,vol);
 }
 assert(g.pieces.length===164&&g.indices.length/3===2176);
 const base=buildShrineArch({lod:1}).vertices.map(v=>v.p),points=g.base.indices.map(i=>g.base.rows[i].slice(0,3)),extra=g.indices.map(i=>g.rows[i].slice(0,3)),I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
 const meshes=[],scene={visible:true,parent:null},root={name:'gallery',visible:true,parent:scene,updateWorldMatrix(){},traverse(fn){fn(this);meshes.forEach(fn)}};scene.traverse=fn=>{fn(scene);root.traverse(fn)};
 for(const [name,pts,z] of [...g.base.stations.map((z,i)=>['arch_'+i,base,z]),['masonry',points,0],['vault',extra,0]]){
  const m=I.slice();m[14]=z;meshes.push({name,visible:true,parent:root,isMesh:true,matrixWorld:{elements:m},geometry:{attributes:{position:{itemSize:3,count:pts.length,getX:i=>pts[i][0],getY:i=>pts[i][1],getZ:i=>pts[i][2]}}}});
 }
 const checks=[];try{for(let z=2;z>=-10;z-=.5){
  globalThis.window={__tf:{scene,state:{},game:{heightAt:()=>0}},__tfB1:{dg:()=>({door:{x:0,z},boss:{x:0,z:z-10}})}};
  const a=inspectShrinePassage({rootName:'gallery',halfDepth:.3});assert(a.hits===0,'blocked at '+z);assert(a.triangles===7360);checks.push(a.triangles);
 }}finally{delete globalThis.window;}
 return {pieces:g.pieces.length,edges,minVolume,routeProbes:checks.length,triangleTests:checks.reduce((s,x)=>s+x,0)};
}
console.log(JSON.stringify(testVault(),null,2));

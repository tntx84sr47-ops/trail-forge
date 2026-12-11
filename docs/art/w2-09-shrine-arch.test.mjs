import assert from 'node:assert/strict';
import {buildShrineArch,archAudit} from './w2-09-shrine-arch.mjs';
import {inspectShrinePassage} from './w2-09-shrine-passage.mjs';
const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function clearance(model){
 const points=model.vertices.map(v=>v.p);
 const scene={visible:true,parent:null};
 const root={name:'review',visible:true,parent:scene,updateWorldMatrix(){},traverse(fn){fn(this);fn(mesh);}};
 const mesh={name:'arch',visible:true,parent:root,isMesh:true,matrixWorld:{elements:I},geometry:{attributes:{position:{itemSize:3,count:points.length,getX:i=>points[i][0],getY:i=>points[i][1],getZ:i=>points[i][2]}}}};
 scene.traverse=fn=>{fn(scene);root.traverse(fn);};
 globalThis.window={__tf:{scene,state:{},game:{heightAt:()=>0}},__tfB1:{dg:()=>({door:{x:0,z:0},boss:{x:0,z:-10}})}};
 try{return inspectShrinePassage({rootName:'review'});}finally{delete globalThis.window;}
}
function closed(model){
 let minVolume=Infinity,edgesChecked=0;
 const key=p=>p.map(v=>Math.round(v*1e8)).join(',');
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 for(const p of model.pieces){
  let vol=0;const edges=new Map();
  for(let i=p.firstTriangle*3;i<(p.firstTriangle+p.triangles)*3;i+=3){
   const a=model.vertices[i].p,b=model.vertices[i+1].p,c=model.vertices[i+2].p;
   const n=cross(b,c);vol+=(a[0]*n[0]+a[1]*n[1]+a[2]*n[2])/6;
   const ks=[key(a),key(b),key(c)];
   for(let j=0;j<3;j++){const x=ks[j],y=ks[(j+1)%3],k=x<y?x+'|'+y:y+'|'+x;const o=edges.get(k)??[0,0];o[0]++;o[1]+=x<y?1:-1;edges.set(k,o);}
  }
  for(const [k,v] of edges)assert(v[0]===2&&v[1]===0,p.name+' open or reversed edge '+k);
  assert(vol>1e-8,p.name+' nonpositive signed volume');minVolume=Math.min(minVolume,vol);edgesChecked+=edges.size;
 }
 return {minVolume,edgesChecked};
}
const receipts=[];
for(const seed of [1,42,913,20261211])for(const lod of [0,1]){
 const m=buildShrineArch({seed,lod}),a=archAudit(m),c=closed(m),p=clearance(m);
 assert(a.normalError<1e-8&&a.windingError<1e-8&&a.tangentError<1e-8);
 assert.equal(p.status,'CLEAR_SURFACES');
 assert.equal(p.hits,0);assert.equal(p.triangles,a.triangles);
 assert.deepEqual(m,buildShrineArch({seed,lod}));
 receipts.push({seed,lod,...a,...c,clearance:p.status});
}
assert(receipts[1].triangles<receipts[0].triangles);
assert.throws(()=>buildShrineArch({lod:2}),/Invalid arch options/);
assert.throws(()=>buildShrineArch({seed:NaN}),/Invalid arch options/);
console.log(JSON.stringify(receipts,null,2));

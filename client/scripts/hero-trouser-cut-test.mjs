import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {trouserCut} from '../src/render/gfx/hero-trouser-cut.mjs';
const d=JSON.parse(readFileSync(new URL('../../data/art-manifest/hero-connected-outfit.json',import.meta.url))),t=JSON.parse(readFileSync(new URL('../../data/art-manifest/hero-outfit-tailoring.json',import.meta.url)));
const old=new Map();for(let i=0;i<d.sourceIds.length;i++)if(d.region[i]===0)old.set(d.sourceIds[i],t.positions.slice(i*3,i*3+3));
const cross=(a,b,c)=>{const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];};
let triangles=0,minArea=Infinity,minBand=1,minOld=1,weights=0;
for(let i=0;i<=100;i++){
 const r=trouserCut(d,t,i/100);assert.ok(r);assert.equal(r.positions.length/3,1202);assert.equal(r.indices.length/3,2060);assert.deepEqual(r.loops.map(x=>x.length).sort((a,b)=>a-b),[20,20,38]);assert.equal(r.waist.length,38);
 const edges=new Map(),weld=new Map(),cuffs=new Set(r.loops.filter(l=>l.length===20).flat());
 for(let j=0;j<r.sourceIds.length;j++){
  const p=r.positions.slice(j*3,j*3+3),w=r.skinWeights.slice(j*4,j*4+4),id=r.sourceIds[j];assert.ok(w.every(v=>v>=0&&v<=1)&&Math.abs(w.reduce((a,b)=>a+b,0)-1)<1e-12);assert.ok(r.skinIndices.slice(j*4,j*4+4).every(v=>v>=0&&v<5));weights++;
  if(weld.has(id))assert.ok(p.every((v,k)=>Math.abs(v-weld.get(id)[k])<1e-12));else weld.set(id,p);
  if(cuffs.has(id)){assert.ok(p[1]>=.217&&p[1]<=.270);assert.ok(Math.hypot(p[0]-Math.sign(p[0])*.1,p[2])<=.064);}
  if(r.waist.includes(id)){assert.ok(Math.abs(p[1]-r.target)<1e-12&&Math.abs((p[0]/r.rx)**2+(p[2]/r.rz)**2-1)<1e-12);assert.equal(w[0],1);assert.equal(r.skinIndices[j*4],0);}
 }
 for(let j=0;j<r.indices.length;j+=3){
  const ids=r.indices.slice(j,j+3),p=ids.map(k=>r.positions.slice(k*3,k*3+3)),n=cross(...p),a=Math.hypot(...n);minArea=Math.min(minArea,a/2);assert.ok(a>1e-8);triangles++;
  if(j<1756*3){const o=cross(...ids.map(k=>old.get(r.sourceIds[k]))),dot=n.reduce((s,v,k)=>s+v*o[k],0)/(a*Math.hypot(...o));assert.ok(dot>0);minOld=Math.min(minOld,dot);}
  else{const c=p.reduce((v,q)=>[v[0]+q[0],v[1]+q[2]],[0,0]),dot=(n[0]*c[0]+n[2]*c[1])/(a*Math.hypot(...c));assert.ok(dot>0);minBand=Math.min(minBand,dot);}
  for(let k=0;k<3;k++){const a=r.sourceIds[ids[k]],b=r.sourceIds[ids[(k+1)%3]],key=a<b?a+':'+b:b+':'+a;edges.set(key,(edges.get(key)||0)+1);}
 }
 assert.ok([...edges.values()].every(n=>n===1||n===2));assert.equal([...edges.values()].filter(n=>n===1).length,78);
}
console.log({triangles,weights,minArea,minBand,minOld});

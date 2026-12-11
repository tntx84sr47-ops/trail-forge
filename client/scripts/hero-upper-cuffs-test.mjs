import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {upperGarmentCut,tailorUpperGarment} from '../src/render/gfx/hero-upper-garment-cut.mjs';
import {refineUpperSilhouette,buildUpperFinish} from '../src/render/gfx/hero-upper-garment-finish.mjs';
import {rebuildUpperCuffs} from '../src/render/gfx/hero-upper-cuffs.mjs';
const data=JSON.parse(readFileSync(new URL('../../data/art-manifest/hero-connected-outfit.json',import.meta.url))),tailoring=JSON.parse(readFileSync(new URL('../../data/art-manifest/hero-outfit-tailoring.json',import.meta.url)));
const source=upperGarmentCut(data,tailoring);
const cross=(p,ids)=>{const [a,b,c]=ids.map(i=>p.slice(i*3,i*3+3)),u=b.map((v,k)=>v-a[k]),v=c.map((v,k)=>v-a[k]);return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];};
let cases=0,faces=0,cuffFaces=0,weights=0,minArea=Infinity,poseMin=Infinity,poseMax=0,poseLow=0,posedFaces=0;
const rx=(p,a)=>[p[0],p[1]*Math.cos(a)-p[2]*Math.sin(a),p[1]*Math.sin(a)+p[2]*Math.cos(a)];
const rz=(p,a)=>[p[0]*Math.cos(a)-p[1]*Math.sin(a),p[0]*Math.sin(a)+p[1]*Math.cos(a),p[2]];
for(const age of [14,25,42])for(const build of [0,.5,1]){
 const c=refineUpperSilhouette(tailorUpperGarment(source,build,age)),r=rebuildUpperCuffs(c),finish=buildUpperFinish(r),n=r.sourceIds.length,edges=new Map(),rep=new Map(),rest=[];
 assert.equal(n,1701);assert.equal(r.indices.length/3,3140);assert.equal(r.newCuffTriangles,672);assert.deepEqual(r.rings,[28,28]);assert.equal(finish.positions.length/3,2412);assert.equal(finish.indices.length/3,3688);
 for(let i=0;i<n;i++){
  const id=r.sourceIds[i],p=r.positions.slice(i*3,i*3+3),w=r.skinWeights.slice(i*4,i*4+4);
  if(rep.has(id))assert.ok(p.every((v,k)=>Math.abs(v-r.positions[rep.get(id)*3+k])<1e-12));else rep.set(id,i);
  assert.ok(w.every(v=>v>=0&&v<=1)&&Math.abs(w.reduce((s,v)=>s+v,0)-1)<1e-12);weights++;
 }
 for(let i=0;i<r.indices.length;i+=3){
  const ix=r.indices.slice(i,i+3),v=cross(r.positions,ix),a=Math.hypot(...v)/2;assert.ok(a>1e-7);minArea=Math.min(minArea,a);rest.push(a*2);faces++;
  if(i/3>=r.cutFaces){const p=[0,1,2].map(k=>ix.reduce((s,j)=>s+r.positions[j*3+k],0)/3),rad=[p[0]-.3*Math.sign(p[0]),0,p[2]];assert.ok(v[0]*rad[0]+v[2]*rad[2]>0);cuffFaces++;}
  for(let j=0;j<3;j++){const a=r.sourceIds[ix[j]],b=r.sourceIds[ix[(j+1)%3]],key=a<b?a+':'+b:b+':'+a,row=edges.get(key)??[];row.push(a<b?1:-1);edges.set(key,row);}
 }
 const boundary=new Set([...edges].filter(([k,v])=>v.length===1).map(([k])=>k));
 assert.equal(boundary.size,124);assert.ok([...edges.values()].every(v=>v.length===1||v.length===2&&v[0]!==v[1]));
 for(const loop of Object.values(r.loops))for(let i=0;i<loop.ids.length;i++){const a=loop.ids[i],b=loop.ids[(i+1)%loop.ids.length];assert.ok(boundary.delete(a<b?a+':'+b:b+':'+a));}assert.equal(boundary.size,0);
 for(const side of [-1,1])for(const id of r.loops[side>0?'rightCuff':'leftCuff'].ids){
  const i=rep.get(id),p=r.positions.slice(i*3,i*3+3);assert.equal(p[1],.854);assert.ok(Math.abs(((p[0]-side*.3)/.038)**2+(p[2]/.035)**2-1)<1e-12);assert.equal(r.skinIndices[i*4],side>0?2:4);assert.equal(r.skinWeights[i*4],1);
 }
 for(const swing of [-.55,0,.55])for(const bend of [0,.5,1.1])for(const raise of [0,.35]){
  const p=[];
  for(let i=0;i<n;i++){const src=r.positions.slice(i*3,i*3+3),dst=[0,0,0];for(let j=0;j<4;j++){const id=r.skinIndices[i*4+j],w=r.skinWeights[i*4+j];if(!w)continue;let v=src;if(id){const side=id<=2?1:-1;v=[src[0]-side*.3,src[1]-1.42,src[2]];if(id===2||id===4){v=rx([v[0],v[1]+.3,v[2]],-bend);v[1]-=.3;}v=rz(rx(v,side*swing),side*raise);v=[v[0]+side*.3,v[1]+1.42,v[2]];}for(let k=0;k<3;k++)dst[k]+=v[k]*w;}p.push(...dst);}
  for(let i=0;i<r.indices.length;i+=3){const ratio=Math.hypot(...cross(p,r.indices.slice(i,i+3)))/rest[i/3];assert.ok(Number.isFinite(ratio)&&ratio>0);poseMin=Math.min(poseMin,ratio);poseMax=Math.max(poseMax,ratio);if(ratio<.15)poseLow++;posedFaces++;}
 }
 cases++;
}
assert.equal(cases,9);assert.equal(faces,28260);assert.equal(cuffFaces,6048);assert.equal(weights,15309);assert.equal(posedFaces,508680);
console.log({cases,faces,cuffFaces,weights,minArea,posedFaces,poseMin,poseMax,poseLow});

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {trouserCut} from '../src/render/gfx/hero-trouser-cut.mjs';
import {cuffWeight,segmentedCuffPoint,connectedCuffFit} from '../src/render/gfx/hero-cuff-fit.mjs';
import {recessBootCollar} from '../src/render/gfx/hero-boot-study.mjs';
const d=JSON.parse(readFileSync(new URL('../../data/art-manifest/hero-connected-outfit.json',import.meta.url))),t=JSON.parse(readFileSync(new URL('../../data/art-manifest/hero-outfit-tailoring.json',import.meta.url)));
const cross=(a,b,c)=>{const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];};
let triangles=0,weights=0,minDot=1,maxRadius=0,segmented=0;
for(let b=0;b<=100;b++){
 const r=trouserCut(d,t,b/100),s=connectedCuffFit(r),cuffs=new Set(r.loops.filter(l=>l.length===20).flat());
 for(let i=0;i<s.sourceIds.length;i++){
  const q=s.skinWeights.slice(i*4,i*4+4),ids=s.skinIndices.slice(i*4,i*4+4);assert.ok(q.every(x=>x>=0&&x<=1)&&Math.abs(q.reduce((a,b)=>a+b,0)-1)<1e-12&&ids.every(x=>x>=0&&x<=6));weights++;
  if(cuffs.has(s.sourceIds[i])){const x=s.positions[i*3],z=s.positions[i*3+2];maxRadius=Math.max(maxRadius,Math.hypot(x-Math.sign(x)*.1,z));assert.equal(q[0],1);assert.equal(ids[0],x>0?5:6);}
 }
 for(let j=0;j<s.indices.length;j+=3){const ids=s.indices.slice(j,j+3),a=cross(...ids.map(i=>r.positions.slice(i*3,i*3+3))),v=cross(...ids.map(i=>s.positions.slice(i*3,i*3+3))),ar=Math.hypot(...v),dot=a.reduce((sum,x,i)=>sum+x*v[i],0)/(Math.hypot(...a)*ar);assert.ok(ar>1e-8&&dot>0);minDot=Math.min(minDot,dot);triangles++;}
}
assert.ok(maxRadius<=.047+1e-12);
for(let r=.04;r<=.09;r+=.005){let last=-Infinity;for(let i=0;i<=290;i++){const y=-.785+i/1000,p=segmentedCuffPoint(r,y,0);assert.ok(p[1]>last&&cuffWeight(y)>=0&&cuffWeight(y)<=1);if(i===0){assert.ok(p[0]<=.047+1e-12&&Math.abs(p[1]+.66)<1e-12);assert.equal(cuffWeight(y),1);}last=p[1];segmented++;}}
for(const n of [24,48]){
 const s={positions:[],uv:[],colors:[],indices:[]};
 for(const y of [0,.185])for(let j=0;j<n;j++){const a=j*2*Math.PI/n;s.positions.push(.065*Math.cos(a),y,.064*Math.sin(a));s.uv.push(j/n,y/.185);s.colors.push(.4,.3,.2);}
 for(let j=0;j<n;j++){const k=(j+1)%n;s.indices.push(j,j+n,k,k,j+n,k+n);}
 s.positions.push(0,0,0,0,.185,0);s.uv.push(.5,0,.5,1);s.colors.push(.4,.3,.2,.4,.3,.2);
 for(let j=0;j<n;j++)s.indices.push(2*n,j,(j+1)%n);
 for(let j=0;j<n;j++)s.indices.push(2*n+1,n+(j+1)%n,n+j);
 const exterior=s.positions.slice(0,2*n*3);recessBootCollar(s,n);assert.deepEqual(s.positions.slice(0,2*n*3),exterior);assert.equal(s.positions.length/3,4*n+2);assert.equal(s.indices.length/3,8*n);
 const edges=new Map();for(let i=0;i<s.indices.length;i+=3){const ids=s.indices.slice(i,i+3),v=cross(...ids.map(k=>s.positions.slice(k*3,k*3+3)));assert.ok(Math.hypot(...v)>1e-9);for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],key=a<b?a+':'+b:b+':'+a;edges.set(key,(edges.get(key)||0)+1);}}assert.ok([...edges.values()].every(v=>v===2));
}
console.log({triangles,weights,minDot,maxRadius,segmented});

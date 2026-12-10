import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {upperGarmentCut,fitUpperGarment} from '../src/render/gfx/hero-upper-garment-cut.mjs';
const data=JSON.parse(readFileSync(new URL('../../data/art-manifest/hero-connected-outfit.json',import.meta.url))),tailoring=JSON.parse(readFileSync(new URL('../../data/art-manifest/hero-outfit-tailoring.json',import.meta.url)));
const c=upperGarmentCut(data,tailoring),n=c.positions.length/3;
assert.equal(n,1431);assert.equal(c.indices.length/3,2616);
assert.deepEqual(Object.fromEntries(Object.entries(c.loops).map(([k,v])=>[k,v.ids.length])),{leftCuff:14,waist:38,neck:30,rightCuff:14});
const seen=new Map(),adj=new Map();
for(let i=0;i<n;i++){
 const id=c.sourceIds[i],p=c.positions.slice(i*3,i*3+3),w=c.skinWeights.slice(i*4,i*4+4);
 assert.ok(w.every(x=>x>=0&&x<=1)&&Math.abs(w.reduce((a,b)=>a+b,0)-1)<1e-12);assert.ok(c.skinIndices.slice(i*4,i*4+4).every(x=>x>=0&&x<5));
 if(seen.has(id))assert.deepEqual(p,seen.get(id));else seen.set(id,p);
}
for(let i=0;i<c.indices.length;i+=3){const tri=c.indices.slice(i,i+3).map(j=>c.sourceIds[j]);for(let k=0;k<3;k++){const a=tri[k],b=tri[(k+1)%3];if(!adj.has(a))adj.set(a,new Set());if(!adj.has(b))adj.set(b,new Set());adj.get(a).add(b);adj.get(b).add(a);}}
const stack=[c.sourceIds[0]],connected=new Set();while(stack.length){const id=stack.pop();if(connected.has(id))continue;connected.add(id);stack.push(...adj.get(id));}
assert.equal(connected.size,1354);
const cross=(p,ids)=>{const [a,b,c]=ids.map(i=>p.slice(i*3,i*3+3)),u=b.map((v,k)=>v-a[k]),v=c.map((v,k)=>v-a[k]);return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];};
let triangles=0,minDot=1,minRatio=Infinity,maxRatio=0,maxMove=0;
for(let i=0;i<=20;i++){
 const f=fitUpperGarment(c,i/20);assert.deepEqual(f.indices,c.indices);assert.deepEqual(f.skinWeights,c.skinWeights);
 for(let j=0;j<n;j++){const p=f.positions.slice(j*3,j*3+3),q=c.positions.slice(j*3,j*3+3),d=Math.hypot(...p.map((v,k)=>v-q[k]));maxMove=Math.max(maxMove,d);if(q[1]>=1.2||Math.abs(q[0])<=.21)assert.equal(d,0);}
 for(let j=0;j<c.indices.length;j+=3){const ix=c.indices.slice(j,j+3),u=cross(c.positions,ix),v=cross(f.positions,ix),a=Math.hypot(...u),b=Math.hypot(...v),ratio=b/a,dot=u.reduce((s,x,k)=>s+x*v[k],0)/(a*b);assert.ok(Number.isFinite(ratio)&&ratio>.30&&dot>.65);minDot=Math.min(minDot,dot);minRatio=Math.min(minRatio,ratio);maxRatio=Math.max(maxRatio,ratio);triangles++;}
}
assert.equal(triangles,54936);console.log({vertices:n,welded:seen.size,triangles,minDot,minRatio,maxRatio,maxMove});

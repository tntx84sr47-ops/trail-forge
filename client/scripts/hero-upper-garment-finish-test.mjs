import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {upperGarmentCut,tailorUpperGarment} from '../src/render/gfx/hero-upper-garment-cut.mjs';
import {refineUpperSilhouette,buildUpperFinish} from '../src/render/gfx/hero-upper-garment-finish.mjs';
const data=JSON.parse(readFileSync(new URL('../../data/art-manifest/hero-connected-outfit.json',import.meta.url))),tailoring=JSON.parse(readFileSync(new URL('../../data/art-manifest/hero-outfit-tailoring.json',import.meta.url)));
const source=upperGarmentCut(data,tailoring);
const cross=(p,ids)=>{const [a,b,c]=ids.map(i=>p.slice(i*3,i*3+3)),u=b.map((v,k)=>v-a[k]),v=c.map((v,k)=>v-a[k]);return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];};
let cases=0,faces=0,details=0,minDot=1,minRatio=Infinity,maxRatio=0,maxMove=0,minExtraArea=Infinity,weights=0;
for(const age of [14,25,42])for(const build of [0,.5,1]){
 const c=tailorUpperGarment(source,build,age),r=refineUpperSilhouette(c),a=buildUpperFinish(r);
 assert.equal(a.positions.length/3,2142);assert.equal(a.indices.length/3,3164);assert.equal(a.patternVertices,651);assert.equal(a.collarVertices,60);
 assert.deepEqual(a.positions.slice(0,r.positions.length),r.positions);assert.deepEqual(a.indices.slice(0,r.indices.length),r.indices);
 for(let i=0;i<r.positions.length;i+=3){const q=r.positions.slice(i,i+3),p=c.positions.slice(i,i+3),d=Math.hypot(...q.map((x,k)=>x-p[k]));maxMove=Math.max(maxMove,d);if(p[1]<=1.055||p[1]>=1.53||Math.abs(p[0])>=.30)assert.equal(d,0);}
 for(let i=0;i<c.indices.length;i+=3){const ids=c.indices.slice(i,i+3),u=cross(c.positions,ids),v=cross(r.positions,ids),x=Math.hypot(...u),y=Math.hypot(...v),ratio=y/x,dot=u.reduce((s,w,k)=>s+w*v[k],0)/(x*y);assert.ok(dot>.85&&ratio>.46&&ratio<1.11);minDot=Math.min(minDot,dot);minRatio=Math.min(minRatio,ratio);maxRatio=Math.max(maxRatio,ratio);faces++;}
 for(let i=c.indices.length;i<a.indices.length;i+=3){const area=Math.hypot(...cross(a.positions,a.indices.slice(i,i+3)))/2;assert.ok(area>2.5e-6);minExtraArea=Math.min(minExtraArea,area);details++;}
 for(let i=0;i<a.skinWeights.length;i+=4){const q=a.skinWeights.slice(i,i+4);assert.ok(q.every(v=>v>=-1e-9&&v<=1+1e-9)&&Math.abs(q.reduce((s,v)=>s+v,0)-1)<1e-12);assert.ok(a.skinIndices.slice(i,i+4).every(v=>v>=0&&v<5));weights++;}
 cases++;
}
assert.equal(cases,9);assert.equal(faces,23544);assert.equal(details,4932);assert.equal(weights,19278);assert.ok(maxMove>.04&&maxMove<.042);console.log({cases,faces,details,weights,minDot,minRatio,maxRatio,maxMove,minExtraArea});

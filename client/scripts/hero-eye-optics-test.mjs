import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compactEye,binocularAngles} from '../src/render/gfx/hero-eye-optics.mjs';
const load=name=>JSON.parse(readFileSync(new URL('../../data/art-manifest/'+name+'.json',import.meta.url),'utf8'));
const base=load('hero-authored-head'),young=load('hero-authored-morphs'),targets=load('hero-authored-age-targets');
let states=0,maxError=0;
for(const [age,c,m] of [[14,.28,0],[25,0,0],[42,0,.30]]){
 const p=base.eyes.positions.map((x,i)=>x+young.eyes[i]*(1-c-m)+(targets.child.eyes[i]??young.eyes[i])*c+(targets.old.eyes[i]??young.eyes[i])*m);
 const eyes=[-1,1].map(sign=>compactEye(p,p.map(()=>0),base.eyes.uv,base.eyes.indices,sign));
 for(let i=0;i<2;i++){
  const e=eyes[i],ids=base.eyes.indices.filter((j,k,a)=>a.slice(k-k%3,k-k%3+3).every(v=>p[3*v]*[-1,1][i]>0));
  assert.equal(e.positions.length/3,48);assert.equal(e.indices.length/3,86);
  assert.ok(e.center[2]-e.pivot[2]>.005&&e.center[2]-e.pivot[2]<.007);
  for(let k=0;k<ids.length;k++){const j=e.indices[k],orig=ids[k];for(let q=0;q<3;q++)assert.ok(Math.abs(e.positions[j*3+q]+e.center[q]-p[orig*3+q])<1e-12);for(let q=0;q<2;q++)assert.equal(e.uv[j*2+q],base.eyes.uv[orig*2+q]);}
 }
 const centers=eyes.map(e=>e.pivot),mid=centers[0].map((x,k)=>(x+centers[1][k])/2);
 for(const dist of [.8,1.5,3,8])for(let iy=-14;iy<=14;iy++)for(let ip=-6;ip<=6;ip++){
  const yaw=iy/100,pitch=ip/100,angles=binocularAngles(centers,yaw,pitch,dist),target=[mid[0]+Math.sin(yaw)*Math.cos(pitch)*dist,mid[1]-Math.sin(pitch)*dist,mid[2]+Math.cos(yaw)*Math.cos(pitch)*dist];
  for(let i=0;i<2;i++){const [x,y]=angles[i],dir=[Math.sin(y)*Math.cos(x),-Math.sin(x),Math.cos(y)*Math.cos(x)],d=target.map((v,k)=>v-centers[i][k]),len=Math.hypot(...d);maxError=Math.max(maxError,Math.hypot(...dir.map((v,k)=>v*len-d[k])));states++;}
 }
 console.log('age',age,'pivot shifts mm',eyes.map(e=>(e.center[2]-e.pivot[2])*1000));
}
assert.equal(states,9048);assert.ok(maxError<1e-10);assert.equal(binocularAngles([[0,0,0],[0,0,0]],0,0,.1),null);
console.log({states,maxError});

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildLowerTargets,lowerGoal,stepLower} from '../src/render/gfx/hero-lower-face.mjs';
import {buildBrowTargets} from '../src/render/gfx/hero-brow-motion.mjs';
const load=n=>JSON.parse(readFileSync(new URL('../../data/art-manifest/'+n+'.json',import.meta.url),'utf8'));
const a=load('hero-authored-head'),y=load('hero-authored-morphs'),t=load('hero-authored-age-targets'),e=load('hero-authored-expression');
const blocked=e.targets.filter(x=>x.name.includes('closure')).flatMap(x=>x.data.filter((_,i)=>i%4===0)),bs=new Set(blocked),ix=a.head.indices,src=a.head.sourceMap;
const sparse=e.targets.map(x=>{const m=new Map();for(let j=0;j<x.data.length;j+=4)m.set(x.data[j],x.data.slice(j+1,j+4));return src.flatMap(i=>m.get(i)??[0,0,0]);});
const normal=(p,i,j,k)=>{const ax=p[j*3]-p[i*3],ay=p[j*3+1]-p[i*3+1],az=p[j*3+2]-p[i*3+2],bx=p[k*3]-p[i*3],by=p[k*3+1]-p[i*3+1],bz=p[k*3+2]-p[i*3+2];return [ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx];};
let states=0,triStates=0,minRatio=Infinity,maxDisplacement=0;
for(const [age,c,m] of [[14,.28,0],[25,0,0],[42,0,.30]]){
 const morph=k=>a[k].positions.map((x,i)=>x+y[k][i]*(1-c-m)+(t.child[k][i]??y[k][i])*c+(t.old[k][i]??y[k][i])*m);
 const ep=morph('eyes'),mid=k=>{const v=ep.filter((_,i)=>i%3===k);return(Math.min(...v)+Math.max(...v))/2;},off=[mid(0),mid(1)-.03,mid(2)-.14],p=morph('head').map((x,i)=>x-off[i%3]);
 const targets=buildLowerTargets(p,src,blocked).map(x=>x.delta),brows=buildBrowTargets(p,src,blocked).map(x=>x.delta),touched=new Set(),seam=new Map();
 for(let i=0;i<src.length;i++){const d=targets.map(v=>v.slice(i*3,i*3+3));if(d.some(v=>Math.hypot(...v)>0)){touched.add(i);assert.ok(!bs.has(src[i]));}const v=d.flat(),old=seam.get(src[i]);if(old)assert.deepEqual(v,old);else seam.set(src[i],v);}
 assert.ok(targets.every(d=>d.some(v=>v!==0)));
 const triangles=[];for(let i=0;i<ix.length;i+=3){const q=ix.slice(i,i+3);if(q.some(j=>touched.has(j)))triangles.push(q);}
 for(const blink of [0,1])for(const jaw of [0,.11,.22])for(const brow of [0,.65]){
  const baseline=p.map((v,i)=>v+blink*(sparse[0][i]+sparse[1][i])+jaw*sparse[2][i]+brow*brows.reduce((s,d)=>s+d[i],0)),norms=triangles.map(q=>normal(baseline,...q));
  for(let mask=0;mask<16;mask++){
   const w=targets.map((_,i)=>mask&(1<<i)?.55:0),pose=baseline.map((v,i)=>v+targets.reduce((s,d,k)=>s+d[i]*w[k],0));
   for(const j of touched)maxDisplacement=Math.max(maxDisplacement,Math.hypot(...pose.slice(j*3,j*3+3).map((x,k)=>x-baseline[j*3+k])));
   for(let j=0;j<triangles.length;j++){const v=norms[j],n=normal(pose,...triangles[j]),a0=Math.hypot(...v),a1=Math.hypot(...n);if(a0>2e-12){minRatio=Math.min(minRatio,a1/a0);assert.ok(a1>=2e-12);assert.ok(v.reduce((s,x,k)=>s+x*n[k],0)>=0);}triStates++;}states++;
  }
 }
 console.log({age,touched:touched.size,triangles:triangles.length});
}
let motionStates=0;
for(const mode of ['quiet','focused','effort'])for(const dt of [1/120,1/60,1/30,.1]){let q=[0,0,0,0];for(let j=0;j<600;j++){q=stepLower(q,lowerGoal(mode,3.4*Math.sin(j*.03),.14*Math.sin(j*.02),.11+.11*Math.cos(j*.03),j*dt),dt);assert.ok(q.every(v=>Number.isFinite(v)&&v>=0&&v<=.55));motionStates++;}}
assert.equal(states,576);assert.equal(triStates,710016);assert.equal(motionStates,7200);assert.ok(minRatio>.95&&maxDisplacement<.0011);
console.log({states,triStates,motionStates,minRatio,maxDisplacement});

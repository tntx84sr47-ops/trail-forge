import assert from 'node:assert/strict';
import {splitHeroSurfaceIndices,exposedHeroCut,wantsHeroSurface} from '../client/src/actors/hero-live-surface-policy.mjs';
let checks=0;
const check=(actual,expected)=>{assert.deepEqual(actual,expected);checks++;};
for(const top of ['tee','vest','long']) for(const bottom of ['jeans','cargo','shorts']) {
  check(exposedHeroCut('arm',top,bottom),top==='tee'?-.215:top==='vest'?-.05:null);
  check(exposedHeroCut('leg',top,bottom),bottom==='shorts'?-.285:null);
  check(exposedHeroCut('other',top,bottom),null);
}
for(const lite of [false,true]) for(const query of ['', '?herosurface=1','?herosurface=0','?herosurface=10','?gpu=1&herosurface=1']) check(wantsHeroSurface(query,lite),!lite&&['?herosurface=1','?gpu=1&herosurface=1'].includes(query));
// Deterministic cylinder-ring triangles, including seam duplicates and end caps.
for(const segments of [8,16,20,24,36,48]) for(const rings of [5,9,17,33]) {
 const y=[],idx=[];
 for(let i=0;i<rings;i++)for(let j=0;j<=segments;j++)y.push(-.8+i*.9/(rings-1));
 for(let i=0;i<rings-1;i++)for(let j=0;j<segments;j++) {const a=i*(segments+1)+j,b=a+1,c=a+segments+1,d=c+1;idx.push(a,c,b,b,c,d);}
 const lo=y.length,hi=lo+1;y.push(-.8,.1);
 for(let j=0;j<segments;j++)idx.push(lo,j,j+1,hi,(rings-1)*(segments+1)+j+1,(rings-1)*(segments+1)+j);
 const tri = a=>Array.from({length:a.length/3},(_,i)=>a.slice(i*3,i*3+3).join(',')).sort();
 for(const cut of [-1,-.8,-.566,-.285,-.215,-.05,.1,1]) {
  const before=idx.slice(),s=splitHeroSurfaceIndices(idx,y,cut);
  check(idx,before);check(s.clothCount+s.skinCount,idx.length);check(tri(s.indices),tri(idx));
  for(let i=0;i<s.indices.length;i+=3){const a=s.indices[i],b=s.indices[i+1],c=s.indices[i+2];check((y[a]+y[b]+y[c])/3<cut,i>=s.clothCount);}
 }
}
for(const bad of [[0,1],[0,1,9],[0,-1,1],[0,.5,1]]){assert.throws(()=>splitHeroSurfaceIndices(bad,[0,1,2],0));checks++;}
assert.throws(()=>splitHeroSurfaceIndices([0,1,2],[0,NaN,2],0));checks++;
assert.throws(()=>splitHeroSurfaceIndices([0,1,2],[0,1,2],NaN));checks++;
console.log(checks+' surface partition assertions passed');

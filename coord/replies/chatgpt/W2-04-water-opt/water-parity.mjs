import assert from 'node:assert/strict';
import {Ln as terrain} from './game/assets/create-game-DiBP3iiC.js';
import {Aa as old} from './game/assets/horse-gear-play-DbjdS2U1.js';
import {Aa as opt} from './candidate/game/assets/horse-gear-play-DbjdS2U1.js';
let checks=0, callsOld=0,callsNew=0;const kinds={},sources={};
for(const seed of [42,43,44,2026])for(const map of ['moontrail','florida'])for(const v of [1,2]){
 const c=terrain(seed,map,v), points=[];let rng=seed;
 const rand=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<500;i++)points.push([rand()*2000-1000,rand()*2000-1000]);
 for(let a=0;a<48;a++){let yaw=a*Math.PI/24;for(const r of [0,40,80,91.99,92,92.01,95,105])points.push([c.lake.x+r*Math.sin(yaw),c.lake.z+r*Math.cos(yaw)]);}
 for(const b of c.world2?.bridges??[])for(const f of [-1,-.5,0,.5,1])for(const k of [-1,-.5,0,.5,1])points.push([b.x+f*b.length*Math.sin(b.yaw)+k*b.width*Math.cos(b.yaw),b.z+f*b.length*Math.cos(b.yaw)-k*b.width*Math.sin(b.yaw)]);
 for(const r of c.world2?.rivers??[])for(let i=0;i<r.pts.length;i+=3){let p=r.pts[i];for(const dx of [0,-r.width/2,r.width/2,-r.width,r.width])points.push([p.x+dx,p.z]);}
 let local=0;for(const delta of [0,-.75,.75]){
  const a={...c,heightAt:(x,z)=>{callsOld++;return c.heightAt(x,z)+delta}},b={...c,heightAt:(x,z)=>{callsNew++;return c.heightAt(x,z)+delta}};
  for(const [x,z] of points)for(const swim of [1.3,.9]){const p=old(a,x,z,swim),q=opt(b,x,z,swim);assert.deepEqual(q,p,JSON.stringify({seed,map,v,x,z,swim,delta}));checks++;local++;kinds[p.kind]=(kinds[p.kind]??0)+1;sources[p.source??'none']=(sources[p.source??'none']??0)+1;}
 }
 console.log(JSON.stringify({seed,map,v,checks:local}));
}
console.log(JSON.stringify({checks,callsOld,callsNew,kinds,sources}));

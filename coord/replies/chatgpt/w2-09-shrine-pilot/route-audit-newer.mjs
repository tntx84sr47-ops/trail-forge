import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {t as createGame} from '../newer/game/assets/create-game-DYeFn_qJ.js';
import {o as world2Spaces,O as DUNGEON_DEFS} from '../newer/game/assets/spaces-DU3fjeeg.js';
import {dungeonArtLayout} from './dungeon-art-layout-newer.js';
// Visual review corridor only, not game navigation. Preserve world/quest anchors.
const seeds=[...Array.from({length:32},(_,i)=>i),42,43,123,56584].slice(Number(process.argv[3]||0),Number(process.argv[4]||36)), X=Array.from({length:25},(_,i)=>(i-12)*.05), N=98, Z=i=>-5.35+i*.1, offsets=[-.25,-.20,-.15,-.10,-.05,0,.05,.10,.15,.20,.25], angle=(dy,dist)=>Math.atan(Math.abs(dy)/dist)*180/Math.PI;
const rows=[];let queries=0;
for(const seed of seeds){
 const g=createGame({seed,mapId:'moontrail',worldV:2}),d=world2Spaces(seed,'moontrail').dungeons.find(d=>d.id==='flooded_shrine'),p=dungeonArtLayout(d,DUNGEON_DEFS[d.id])[0],c=Math.cos(p.yaw),s=Math.sin(p.yaw),y=g.heightAt(p.x,p.z),water=g.waterLevel-y;
 const h=(x,z)=>{queries++;return g.heightAt(p.x+c*x+s*z,p.z-s*x+c*z)-y;};
 const local=a=>({x:c*(a.x-p.x)-s*(a.z-p.z),z:s*(a.x-p.x)+c*(a.z-p.z)}),resources=g.state.resources.map(local).filter(q=>Math.abs(q.x)<2&&q.z>-7&&q.z<6);
 // sampled centerline with 0.50m-wide strip, fixed endpoints and bounded lateral movement.
 function cross(x,z){const hs=offsets.map(a=>h(x+a,z));return {grade:Math.max(...hs.slice(1).map((v,j)=>angle(v-hs[j],.05))),dry:Math.min(...hs)>=water+.1};}
 const cache=new Map();const hc=(x,z)=>{const key=Math.round(x*800)*100000+Math.round(z*800);if(!cache.has(key))cache.set(key,h(x,z));return cache.get(key);};
 function edge(x1,z1,x2,z2){const length=Math.hypot(x2-x1,z2-z1),n=4;let worst=0,wet=false,blocked=false;let prev;
  for(let j=0;j<=n;j++){const x=x1+(x2-x1)*j/n,z=z1+(z2-z1)*j/n,hs=offsets.map(a=>hc(x+a,z));wet||=Math.min(...hs)<water+.1;blocked||=resources.some(q=>Math.hypot(q.x-x,q.z-z)<1.05);worst=Math.max(worst,...hs.slice(1).map((v,k)=>angle(v-hs[k],.05)));if(prev)worst=Math.max(worst,...hs.map((v,k)=>angle(v-prev[k],length/n)));prev=hs;}
  return {worst,valid:!wet&&!blocked,length};
 }
 const edges=[];for(let i=1;i<N;i++){const layer=[];for(let j=0;j<X.length;j++){const a=[];for(let k=Math.max(0,j-1);k<=Math.min(X.length-1,j+1);k++)a.push({k,...edge(X[k],Z(i-1),X[j],Z(i))});layer.push(a);}edges.push(layer);}
 // Minimax slope DP with fixed x=0 start/end. Tie-break length, then centrality.
 const start=12;let dp=X.map((_,j)=>j===start?{m:0,len:0,bias:0}:null),parents=[];
 for(const layer of edges){const next=[],pp=[];for(let j=0;j<X.length;j++){let best=null,bk=-1;for(const e of layer[j]){const old=dp[e.k];if(!old||!e.valid)continue;const a={m:Math.max(old.m,e.worst),len:old.len+e.length,bias:old.bias+Math.abs(X[j])};if(!best||a.m<best.m-1e-10||(Math.abs(a.m-best.m)<1e-10&&(a.len<best.len-1e-10||(Math.abs(a.len-best.len)<1e-10&&a.bias<best.bias)))){best=a;bk=e.k;}}next.push(best);pp.push(bk);}parents.push(pp);dp=next;}
 const direct=edges.map(a=>a[start].find(e=>e.k===start));const baseline={maxGrade:Math.max(...direct.map(e=>e.worst)),valid:direct.every(e=>e.valid),length:9.7};
 let path=null,optimized=null;if(dp[start]){let j=start;path=[{x:0,z:Z(N-1)}];for(let i=N-2;i>=0;i--){j=parents[i][j];assert(j>=0);path.push({x:X[j],z:Z(i)});}path.reverse();assert.equal(path[0].x,0);assert.equal(path.at(-1).x,0);optimized=dp[start];assert(!baseline.valid||optimized.m<=baseline.maxGrade+1e-8);}
 // Independent denser sample at 0.0125 m along the edges and 0.025 across.
 function verify(path){let maxLong=0,maxCross=0,minDry=Infinity,minResource=Infinity;const off=Array.from({length:21},(_,i)=>(i-10)*.025);for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],length=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(length/.0125);let old;for(let k=0;k<=n;k++){const x=a.x+(b.x-a.x)*k/n,z=a.z+(b.z-a.z)*k/n,hs=off.map(v=>h(x+v,z));minDry=Math.min(minDry,...hs.map(v=>v-water));for(const q of resources)minResource=Math.min(minResource,Math.hypot(x-q.x,z-q.z));for(let j=1;j<hs.length;j++)maxCross=Math.max(maxCross,angle(hs[j]-hs[j-1],.025));if(old)for(let j=0;j<hs.length;j++)maxLong=Math.max(maxLong,angle(hs[j]-old[j],length/n));old=hs;}}
  return {maxLong,maxCross,maxGrade:Math.max(maxLong,maxCross),minDry,minResource:Number.isFinite(minResource)?minResource:null};}
 const directPath=Array.from({length:N},(_,i)=>({x:0,z:Z(i)})), denseBase=verify(directPath),denseOpt=path?verify(path):null;
 // Dense result is independent; a coarse optimizer is not allowed to replace a better straight path.
 const eligible=x=>x&&x.minDry>=.1&&(x.minResource===null||x.minResource>=1.05)&&x.maxGrade<=20;
 const chose=eligible(denseBase)?'straight':eligible(denseOpt)?'offset':'hold';
 const terrain=Array.from({length:61},(_,i)=>Array.from({length:195},(_,j)=>h((i-30)*.05,-5.35+j*.05)));
 rows.push({seed,door:p,water,baseline,optimized,denseBase,denseOpt,chose,path,terrain});
 console.log(seed,baseline.maxGrade.toFixed(2),optimized?.m.toFixed(2),denseBase.maxGrade.toFixed(2),denseOpt?.maxGrade.toFixed(2),chose);
}
const result={scope:'sampled terrain-only visual corridor, not collision, navigation or stair approval',grid:{x:-1.5,z:-5.35,step:.05},policy:{width:.5,lateralMax:.6,gradeMax:20,wetClearance:.1,resourceRadius:1.05},queries,rows};writeFileSync(process.argv[2],JSON.stringify(result));console.log('queries',queries,'choices',Object.fromEntries(['straight','offset','hold'].map(k=>[k,rows.filter(r=>r.chose===k).length])));

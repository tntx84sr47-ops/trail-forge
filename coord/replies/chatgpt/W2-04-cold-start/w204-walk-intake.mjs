import {t as createGame} from './game/assets/create-game-DiBP3iiC.js';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import os from 'node:os';
const stat=a=>{let s=[...a].sort((x,y)=>x-y);return {n:s.length,mean:a.reduce((x,y)=>x+y,0)/a.length,p95:s[Math.ceil(s.length*.95)-1],max:s.at(-1),over25:s.filter(x=>x>25).length,over50:s.filter(x=>x>50).length,over100:s.filter(x=>x>100).length}};
const rows=[];
for(const rep of [1,2])for(const seed of [42,43])for(const worldV of (rep===1?[1,2]:[2,1]))for(const meters of [30,80,130]){
 const g=createGame({seed,worldV,mapId:'moontrail'});g.command({type:'setChildMode',on:true});
 for(let i=0;i<200;i++){g.step();g.drainEvents();}
 const control=[];for(let i=0;i<20;i++){let a=performance.now();g.step();control.push(performance.now()-a);g.drainEvents();}
 const start={...g.state.player.position};const target={x:start.x+meters,z:start.z};const tick=g.state.tickNo;
 let a=performance.now();let accepted=g.command({type:'walkTo',...target});const commandMs=performance.now()-a;
 const timings=[];let dist=0,prev=start,maxJump=0,events=0;
 for(let i=0;i<1400;i++){
  a=performance.now();g.step();timings.push(performance.now()-a);events+=g.drainEvents().length;
  const p=g.state.player.position;const d=Math.hypot(p.x-prev.x,p.z-prev.z);dist+=d;maxJump=Math.max(maxJump,d);prev={...p};
  if(![p.x,p.y,p.z].every(Number.isFinite))throw Error('nonfinite');
  if(!g.state.walkTarget)break;
 }
 if(g.state.tickNo-tick!==timings.length)throw Error('tick count');
 const end={...g.state.player.position};const remaining=Math.hypot(target.x-end.x,target.z-end.z);
 const row={rep,seed,worldV,meters,accepted,commandMs,control:stat(control),firstMs:timings[0],rest:timings.length>1?stat(timings.slice(1)):null,all:stat(timings),lateHitches:timings.flatMap((ms,i)=>i>0&&ms>50?[{step:i+1,ms}]:[]),start,target,end,remaining,dist,maxJump,walkActive:!!g.state.walkTarget,events};rows.push(row);
 console.log(JSON.stringify({rep,seed,worldV,meters,first:row.firstMs,restMax:row.rest?.max,steps:timings.length,remaining,dist,maxJump,active:row.walkActive}));
}
const result={scope:'actual original compiled core, child-mode walkTo command and synchronous tick, no position injection, accelerated; no renderer/real device',build:'01b4a3edae5226a379a4b374b44d2b82a8779835',chunkHash:createHash('sha256').update(readFileSync(new URL('./game/assets/create-game-DiBP3iiC.js',import.meta.url))).digest('hex'),node:process.version,platform:os.platform(),arch:os.arch(),rows};writeFileSync(new URL('./walk-receipt.json',import.meta.url),JSON.stringify(result,null,2));

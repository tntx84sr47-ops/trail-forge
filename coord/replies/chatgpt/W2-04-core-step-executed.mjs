import {t as createGame} from './game/assets/create-game-BSKN8Lva.js';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import os from 'node:os';
const quant=(a,p)=>a[Math.ceil(a.length*p)-1];
const stat=a=>{const s=[...a].sort((a,b)=>a-b);return {n:a.length,mean:a.reduce((x,y)=>x+y,0)/a.length,p50:quant(s,.5),p95:quant(s,.95),p99:quant(s,.99),max:s.at(-1),over25:a.filter(x=>x>25).length,over50:a.filter(x=>x>50).length}};
const rows=[];
for(const rep of [1,2]) for(const seed of [42,43]) for(const worldV of (rep===1?[1,2]:[2,1])){
 const g=createGame({seed,worldV,mapId:'moontrail'});const target=g.state.villages.find(v=>v.id==='lakeside')?.center??g.state.villages[0].center;
 for(let i=0;i<100;i++){g.step();g.drainEvents();}
 for(const [phase,n] of [['idle',600],['walk',1200]]){
  const start={...g.state.player.position},sim0=g.state.simTime,tick0=g.state.tickNo,dt=[],cmd=[],events=[];let path=0,prev=start;
  for(let i=0;i<n;i++){
   if(phase==='walk'&&i%10===0){const p=g.state.player.position;const a=performance.now();g.command({type:'look',yaw:Math.atan2(target.x-p.x,target.z-p.z),pitch:0});g.command({type:'move',x:0,z:Math.hypot(target.x-p.x,target.z-p.z)>3?1:0,sprint:false});cmd.push(performance.now()-a);}
   const a=performance.now();g.step();dt.push(performance.now()-a);const b=g.drainEvents();events.push(b.length);const p=g.state.player.position;path+=Math.hypot(p.x-prev.x,p.z-prev.z);prev={...p};if(!Number.isFinite(p.x)||!Number.isFinite(p.z)||!Number.isFinite(p.y))throw Error('nonfinite position');
  }
  const end={...g.state.player.position};if(g.state.tickNo-tick0!==n)throw Error('tick count');
  rows.push({rep,seed,worldV,phase,simSeconds:g.state.simTime-sim0,steps:g.state.tickNo-tick0,stats:stat(dt),command:cmd.length?stat(cmd):null,start,end,path,distanceToTarget:Math.hypot(end.x-target.x,end.z-target.z),villageCount:g.state.villages.length,pop:g.state.villages.reduce((a,v)=>a+v.population.length,0),resources:g.state.resources.length,events:events.reduce((a,b)=>a+b,0)});
 }
 console.log(JSON.stringify(rows.slice(-2)));
}
const result={scope:'original compiled core; step only at actual 20Hz; no browser/renderer/real device; movement command cost separately; events drain outside timed sample; accelerated simulation no realtime pacing',build:'5e33e153c14c3f1d7ebac395516ee84c47327bf1',chunkHash:createHash('sha256').update(readFileSync(new URL('./game/assets/create-game-BSKN8Lva.js',import.meta.url))).digest('hex'),node:process.version,platform:os.platform(),arch:os.arch(),rows};writeFileSync(new URL('./core-receipt.json',import.meta.url),JSON.stringify(result,null,2));

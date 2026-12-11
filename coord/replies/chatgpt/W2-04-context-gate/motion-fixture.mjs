import assert from 'node:assert/strict';
import {t as createGame} from '../w204-adopt/game/assets/create-game-DYeFn_qJ.js';
for(const seed of [42,43]) for(const mapId of ['moontrail','florida']){
  const g=createGame({seed,worldV:2,mapId});
  const s=g.state,c=s.camp,p=s.player;
  // Reproduce the existing goCamp test helper's player placement, not a natural journey.
  p.position.x=c.x+3.4;p.position.z=c.z+3.2;
  p.position.y=g.heightAt(p.position.x,p.position.z)+1;
  p.yaw=Math.atan2(c.x-p.position.x,c.z-p.position.z);p.pitch=-.12;
  g.command({type:'setChildMode',on:false});
  for(let i=0;i<60;i++)g.tick(1/30);
  const start={...p.position},tick=s.tickNo;
  g.command({type:'look',yaw:p.yaw+Math.PI,pitch:-.1});
  g.command({type:'move',x:0,z:1,sprint:false});
  for(let i=0;i<30;i++)g.tick(1/30);
  g.command({type:'move',x:0,z:0});
  const end=s.player.position,distance=Math.hypot(end.x-start.x,end.z-start.z),ticks=s.tickNo-tick;
  assert(ticks>0);assert(distance>.2);
  console.log(JSON.stringify({seed,mapId,ticks,distance}));
}

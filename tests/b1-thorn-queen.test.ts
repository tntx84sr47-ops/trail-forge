import {describe,it,expect} from 'vitest';
import {createGame} from '../shared/index.ts';
import {spawnBoss,tickBosses,hurtBoss} from '../shared/combat/bosses.ts';
import {thornStations,thornCharge,thornLitCount,tickThornMushrooms,thornSporeMultiplier,thornVulnerability,type ThornArena} from '../shared/combat/boss-thorn-queen.ts';
import type {GameEvent} from '../shared/types.ts';
describe('B1 Thorn Queen mushrooms',()=>{
 it('charges exactly at 30 ticks, no extra speed from two players, resets an incomplete charge',()=>{
  const b:ThornArena={home:{x:12,z:-15}},p=thornStations(b.home)[0]!;
  for(let i=0;i<29;i++)tickThornMushrooms(b,.05,[p,p]);
  expect(thornLitCount(b)).toBe(0);expect(thornCharge(b,0)).toBeCloseTo(1.45);
  tickThornMushrooms(b,.05,[]);expect(thornCharge(b,0)).toBe(0);
  for(let i=0;i<30;i++)tickThornMushrooms(b,.05,[p,p]);
  expect(thornLitCount(b)).toBe(1);tickThornMushrooms(b,.05,[]);
  expect(thornLitCount(b)).toBe(1);expect(thornSporeMultiplier(b)).toBeCloseTo(.82);
 });
 it('all four independently charge, save round trip, no invalid time or repeated bonus',()=>{
  const b:ThornArena={home:{x:0,z:0}},p=thornStations(b.home);
  tickThornMushrooms(b,Infinity,p);tickThornMushrooms(b,10,p);expect(thornLitCount(b)).toBe(0);
  for(let i=0;i<30;i++)tickThornMushrooms(b,.05,p);
  const restored:ThornArena=JSON.parse(JSON.stringify(b));
  expect(thornLitCount(restored)).toBe(4);expect(thornVulnerability(restored)).toBe(1.5);
  expect(thornSporeMultiplier(restored)).toBeCloseTo(.28);
  tickThornMushrooms(restored,.05,p);expect(restored).toEqual(b);
 });
 it('actual world boss tick: remote live member charges, offline and resting cannot, spore hits never hurt Family HP',()=>{
  const g=createGame({seed:42}),s=g.state;s.familyMode=true;
  const env={events:[] as GameEvent[],heightAt:g.heightAt},b=spawnBoss(s,'boss_thorn_queen',s.player.position.x+12,s.player.position.z,env)!;
  expect(g.addPlayer('p2',{profile:'adult',char:'jacqueline'})).toBe(true);
  const p=thornStations(b.home),remote=s.slices.p2!.player.position;
  Object.assign(remote,p[0]!);g.setOnline('p2',false);
  for(let i=0;i<30;i++)tickBosses(s,.05,env);expect(thornLitCount(b)).toBe(0);
  g.setOnline('p2',true);s.combat!.rest.p2=10;
  for(let i=0;i<30;i++)tickBosses(s,.05,env);expect(thornLitCount(b)).toBe(0);
  s.combat!.rest.p2=0;
  for(let i=0;i<30;i++)tickBosses(s,.05,env);expect(thornLitCount(b)).toBe(1);
  // Force the phase-three telegraphed attack only, not the weakening effect.
  b.phase=3;b.mode='telegraph';b.cur='spore_cloud';b.t=2;b.aim={x:remote.x,z:remote.z,yaw:0};
  const hp=s.slices.p2!.vitals.hp,sta=s.slices.p2!.vitals.stamina;
  tickBosses(s,.05,env);
  expect(s.slices.p2!.vitals.hp).toBe(hp);
  expect(s.slices.p2!.vitals.stamina).toBeCloseTo(Math.max(0,sta-28*.82));
 });
 it('full mushrooms increase effective hit once, finishing event still exactly once in both modes',()=>{
  for(const family of [true,false]){
   const g=createGame({seed:43}),s=g.state;s.familyMode=family;
   const e={events:[] as GameEvent[],heightAt:g.heightAt},b=spawnBoss(s,'boss_thorn_queen',s.player.position.x+12,s.player.position.z,e)!;
   b.thorn={charge:[1.5,1.5,1.5,1.5]};const initial=b.bar;
   hurtBoss(s,b,10,e,'sling');expect(b.bar).toBe(initial-15);
   hurtBoss(s,b,b.bar,e,'sling');hurtBoss(s,b,b.bar,e,'sling');
   expect(b.mode).toBe(family?'calmed':'defeated');
   expect(e.events.filter(x=>x.type==='boss'&&(x.name==='calmed'||x.name==='defeated'))).toHaveLength(1);
  }
 });
});

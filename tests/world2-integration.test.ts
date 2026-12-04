import {describe,it,expect} from 'vitest';
import {createGame} from '../shared/index.ts';
import {WORLD2_HALF,world2Home} from '../shared/world2-spawn.ts';
describe('world2 population integration',()=>{
 it('populates only v2, unique ids, unchanged starter core, deterministic',()=>{
  const a=createGame({seed:7,worldV:2}),b=createGame({seed:7,worldV:2}),old=createGame({seed:7,worldV:1});
  const far=a.state.resources.filter(r=>r.id.startsWith('w2r'));
  expect(far.length).toBeGreaterThan(700);expect(a.state.animals.filter(r=>r.id.startsWith('w2a')).length).toBeGreaterThan(120);
  expect(new Set(a.state.resources.map(r=>r.id)).size).toBe(a.state.resources.length);
  expect(new Set(a.state.animals.map(r=>r.id)).size).toBe(a.state.animals.length);
  expect(a.state.resources).toEqual(b.state.resources);
  expect(old.state.resources.some(r=>r.id.startsWith('w2r'))).toBe(false);
  expect(old.state.animals.some(r=>r.id.startsWith('w2a'))).toBe(false);
  expect(far.every(r=>Math.hypot(r.x-a.state.camp.x,r.z-a.state.camp.z)>=110)).toBe(true);
 });
 it('new game repopulates once and uses the new map, room serialization round trips',()=>{
  const a=createGame({seed:7,worldV:2});
  a.command({type:'newGame',mapId:'florida',character:'hero'});
  const far=a.state.resources.filter(r=>r.id.startsWith('w2r'));
  expect(far.length).toBeGreaterThan(700);
  expect(new Set(a.state.resources.map(r=>r.id)).size).toBe(a.state.resources.length);
  const b=createGame({seed:7,worldV:2,mapId:'florida'});
  expect(b.deserialize(a.serialize())).toBe(true);
  expect(b.state.resources).toEqual(a.state.resources);
  expect(b.state.animals).toEqual(a.state.animals);
 });
 it('regional birds have local homes and do not steer to camp',()=>{
  const g=createGame({seed:7,worldV:2}),a=g.state.animals.find(a=>a.id.startsWith('w2a')&&a.anim==='fly'&&Math.hypot(a.x,a.z)>350)!;
  expect(a).toBeDefined();const home=world2Home(a)!;expect(home).not.toBeNull();
  g.state.animals=[a];a.x=home.x+home.radius+3;a.z=home.z;a.yaw=Math.PI/2;
  g.tick(.05);
  expect(a.x).toBeLessThan(home.x+home.radius+3);
  expect(Math.abs(a.z-home.z)).toBeLessThan(1);
 });
 it('v2 player is no longer clamped to v1 800m boundary',()=>{
  const g=createGame({seed:7,worldV:2});g.state.player.position.x=950;g.state.player.position.z=0;g.state.player.position.y=g.heightAt(950,0)+1;
  g.tick(.05);expect(g.state.player.position.x).toBeGreaterThan(900);
  g.state.player.position.x=WORLD2_HALF+30;g.tick(.05);expect(g.state.player.position.x).toBeLessThanOrEqual(WORLD2_HALF);
 });
});

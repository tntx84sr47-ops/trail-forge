import {describe,it,expect} from 'vitest';
import {createGame} from '../shared/index.ts';
import {ensureQuests} from '../shared/quests.ts';
import {tickQuestSites} from '../shared/quest-sites.ts';
import type {GameEvent} from '../shared/types.ts';

function fixture(){
 const g=createGame({seed:42,worldV:2}),q=ensureQuests(g.state),env={events:[] as GameEvent[]};
 const forest=g.state.villages.find(v=>v.id==='forest')!;
 const stay=()=>{g.state.player.position.x=forest.center.x;g.state.player.position.z=forest.center.z;};
 stay();q.active={ch4_thorn:{step:'night_defense',count:0,since:0}};
 const tick=(time:number,dt=.1)=>{g.state.timeOfDay=time;tickQuestSites(g.state,dt,env);};
 return {g,q,stay,tick};
}
describe('T24 night defence isolation',()=>{
 it('one complete observed night; independent worlds do not share the clock',()=>{
  const a=fixture(),b=fixture();
  a.tick(.5);a.tick(.9);b.tick(.9);b.tick(.2);
  expect(b.q.active.ch4_thorn?.step).toBe('night_defense');
  a.tick(.05);a.tick(.2);expect(a.q.active.ch4_thorn?.step).toBe('done');
 });
 it('departure even for a fraction of a second disqualifies the night',()=>{
  const a=fixture();a.tick(.5);a.tick(.9);
  a.g.state.player.position.x+=200;a.tick(.95,.01);a.stay();a.tick(.05);a.tick(.2);
  expect(a.q.active.ch4_thorn?.step).toBe('night_defense');
  a.tick(.9);a.tick(.05);a.tick(.2);expect(a.q.active.ch4_thorn?.step).toBe('done');
 });
 it('midnight activation cannot award a partial night; next full night works',()=>{
  const a=fixture();a.q.active={};a.tick(.5);a.tick(.9);
  a.q.active={ch4_thorn:{step:'night_defense',count:0,since:0}};
  a.tick(.05);a.tick(.2);expect(a.q.active.ch4_thorn?.step).toBe('night_defense');
  a.tick(.9);a.tick(.05);a.tick(.2);expect(a.q.active.ch4_thorn?.step).toBe('done');
 });
 it('tracker is serialized with the quest, old saves start unarmed',()=>{
  const a=fixture();a.tick(.5);a.tick(.9);
  a.g.state.quests=JSON.parse(JSON.stringify(a.q));a.tick(.05);a.tick(.2);
  expect(ensureQuests(a.g.state).active.ch4_thorn?.step).toBe('done');
  const b=fixture();b.tick(.05);b.tick(.2);expect(b.q.active.ch4_thorn?.step).toBe('night_defense');
 });
});

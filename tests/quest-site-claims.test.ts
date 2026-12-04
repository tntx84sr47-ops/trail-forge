import {describe,it,expect} from 'vitest';
import {createGame} from '../shared/index.ts';
import {ensureQuests} from '../shared/quests.ts';
import {activeSites,questSites,tickQuestSites} from '../shared/quest-sites.ts';
import type {GameEvent} from '../shared/types.ts';
import defs from '../data/quests.json';

describe('T-24 active site claims',()=>{
 it('canon site signal has one owning quest step',()=>{
   const signals=defs.quests.flatMap(q=>q.steps.flatMap(s=>('goals' in s?s.goals??[]:'goal' in s&&s.goal?[s.goal]:[]).map(g=>g.signal))).filter(s=>/^(poi:|lantern:|find:crew_mark)/.test(s));
   expect(new Set(signals).size).toBe(signals.length);
 });
 it('early exploration cannot consume future objectives; legacy premature flags cannot block them',()=>{
   const g=createGame({seed:42,worldV:2}),q=ensureQuests(g.state),env={events:[] as GameEvent[]};
   const site=questSites(2).find(s=>s.signal==='poi:moon_grotto')!;
   g.state.player.position.x=site.x;g.state.player.position.z=site.z;
   q.active={};expect(activeSites(g.state)).toEqual([]);
   tickQuestSites(g.state,1,env);expect(q.flags['site:'+site.id]).toBeUndefined();
   q.flags['site:'+site.id]=true; // simulate a save made with the old eager visit flag
   q.active={ch3_shrine:{step:'enter',count:0,since:0}};
   expect(activeSites(g.state).map(s=>s.id)).toEqual([site.id]);
   tickQuestSites(g.state,1,env);
   expect(q.flags['site-claim:ch3_shrine:enter:'+site.id]).toBe(true);
   expect(q.active.ch3_shrine?.step).not.toBe('enter');
 });
 it('crew marks are distinct, not repeatable by standing on one',()=>{
   const g=createGame({seed:42,worldV:2}),q=ensureQuests(g.state),env={events:[] as GameEvent[]};
   q.active={ch3_shrine:{step:'crew_marks',count:0,since:0}};
   const marks=activeSites(g.state);expect(marks).toHaveLength(3);
   const visit=(s:typeof marks[number])=>{g.state.player.position.x=s.x;g.state.player.position.z=s.z;tickQuestSites(g.state,1,env);};
   visit(marks[0]!);expect(q.active.ch3_shrine?.count).toBe(1);
   visit(marks[0]!);expect(q.active.ch3_shrine?.count).toBe(1);
   visit(marks[1]!);expect(q.active.ch3_shrine?.count).toBe(2);
   visit(marks[2]!);expect(q.active.ch3_shrine?.step).not.toBe('crew_marks');
 });
});

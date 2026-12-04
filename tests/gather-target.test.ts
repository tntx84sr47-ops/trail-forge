import {describe,it,expect} from 'vitest';
import {selectGatherTarget,gatherToolFits} from '../shared/gather-target.ts';
import type {ResourceNode} from '../shared/types.ts';
const node=(id:string,kind:ResourceNode['kind'],x:number,hp=5):ResourceNode=>({id,kind,x,z:0,y:0,hp,maxHp:5,respawn:0});
describe('one gather target for action and cue',()=>{
 it('matches action reach, not the old 7.5m preview',()=>{
  expect(selectGatherTarget([node('far','tree',7)],{x:0,z:0},'axe')).toBeNull();
  expect(selectGatherTarget([node('edge','tree',6.5)],{x:0,z:0},'axe')?.id).toBe('edge');
 });
 it('preserves carcass/stone priority, tool matching and dead-node exclusion',()=>{
  const nodes=[node('scrap','scrap',1),node('stone','stone',5),node('dead','carcass',1,0),node('live','carcass',6),node('tree','tree',2)];
  expect(selectGatherTarget(nodes,{x:0,z:0},'pick')?.id).toBe('live');
  expect(selectGatherTarget(nodes.slice(0,3),{x:0,z:0},'pick')?.id).toBe('stone');
  expect(selectGatherTarget(nodes,{x:0,z:0},'sickle')).toBeNull();
  expect(gatherToolFits('carcass','pick')).toBe(true);
  expect(selectGatherTarget(nodes,{x:0,z:0},'net_gun')).toBeNull();
 });
 it('within same priority prefers nearest and retains original tie order',()=>{
  expect(selectGatherTarget([node('a','tree',3),node('b','tree',2),node('c','tree',2)],{x:0,z:0},'axe')?.id).toBe('b');
 });
});

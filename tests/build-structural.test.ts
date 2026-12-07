import {describe,it,expect} from 'vitest';
import {structuralLoads} from '../shared/build-loads.ts';
import {structuralStability} from '../shared/build-stability.ts';
import {blocksOverlap} from '../shared/build-volumes.ts';
import type {PlacedBuild} from '../shared/types.ts';
const b=(uid:string,id:PlacedBuild['id'],x:number,y:number,z:number,more:Partial<PlacedBuild>={}):PlacedBuild=>({uid,id,x,y,z,rot:0,mat:'wood',hp:100,...more});
const structure=()=>[
 b('base','foundation',0,0,0),
 b('left','wall',0,.25,-1),
 b('right','wall',0,.25,1),
 b('floor','roof',0,2.45,0),
];
describe('modular structural preview',()=>{
 it('shares floor weight across two connected walls without duplicating mass',()=>{
  const p=structure(),loads=structuralLoads(p,new Set(['base']));
  expect(loads.get('left')!.load).toBeCloseTo(1.65);
  expect(loads.get('right')!.load).toBeCloseTo(1.65);
  expect(loads.get('base')!.load).toBeCloseTo(5.3);
  expect(loads.get('floor')!.supported).toBe(true);
  expect([...structuralLoads([...p].reverse(),new Set(['base']))]).toEqual([...loads]);
 });
 it('redistributes after support removal and rejects unsupported floor',()=>{
  const p=structure();
  const a=structuralLoads(p.filter(x=>x.uid!=='right'),new Set(['base']));
  expect(a.get('left')!.load).toBeCloseTo(2.3);
  const lost=structuralStability(p.filter(x=>x.uid!=='base'),new Set());
  expect(lost.get('floor')!.stability).toBe(0);
 });
 it('accounts for equipment mass and damaged capacity',()=>{
  const p=structure();p[0]!.hp=30;
  const a=structuralLoads(p,new Set(['base']),new Map([['base',10]]));
  expect(a.get('base')!.capacity).toBeCloseTo(7.2);
  expect(a.get('base')!.overloaded).toBe(true);
 });
 it('allows touching storeys and rejects volumetric collisions',()=>{
  const a=b('a','wall',0,0,0);
  expect(blocksOverlap(a,b('b','wall',0,2.2,0))).toBe(false);
  expect(blocksOverlap(a,b('b','wall',0,2.19,0))).toBe(true);
  expect(blocksOverlap(a,b('b','wall',0,0,0,{rot:Math.PI/2}))).toBe(true);
  expect(blocksOverlap(a,b('b','wall',0,0,2))).toBe(false);
 });
});

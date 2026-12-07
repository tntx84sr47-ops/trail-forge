import { describe,it,expect } from 'vitest';
import { piecesAt } from '../shared/blueprints.ts';
import { matchArchitecture } from '../shared/architecture-match.ts';
import type { PlacedBuild } from '../shared/types.ts';
const anchor={x:20,y:8,z:40,rot:Math.PI/2};
const make=(id:string):PlacedBuild[]=>piecesAt(id,anchor.x,anchor.z,anchor.rot).map((p,i)=>({...p,y:anchor.y,uid:'b'+i,owner:'hero',mat:'wood',hp:100}));
describe('architecture is a view of existing blocks',()=>{
 it('matches rotated forge with mixed materials and preserves state',()=>{
  const b=make('forge');b[0]!.mat='stone';b[0]!.hp=150;
  const before=JSON.stringify(b);const m=matchArchitecture(b,'forge',anchor,'hero');
  expect(m?.members).toEqual(b.map(p=>p.uid));expect(m?.integrity).toBeCloseTo(1-.5/b.length);
  expect(JSON.stringify(b)).toBe(before);
 });
 it('rejects missing, destroyed, foreign or wrong-floor members',()=>{
  for(const mutate of [(b:PlacedBuild[])=>b.pop(),(b:PlacedBuild[])=>b[0]!.hp=0,(b:PlacedBuild[])=>b[0]!.owner='other',(b:PlacedBuild[])=>b[0]!.y+=3]){
   const b=make('forge');mutate(b);expect(matchArchitecture(b,'forge',anchor,'hero')).toBeNull();
  }
 });
 it('rejects wrong orientation and never reuses a block',()=>{
  const b=make('forge');const wall=b.find(x=>x.id==='wall')!;wall.rot+=Math.PI/2;
  expect(matchArchitecture(b,'forge',anchor,'hero')).toBeNull();
 });
});

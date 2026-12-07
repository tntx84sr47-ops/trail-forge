import {describe,it,expect} from 'vitest';
import {socketsOf,nearestBuildSocket} from '../shared/build-sockets.ts';
import type {PlacedBuild} from '../shared/types.ts';
const block=(props:Partial<PlacedBuild>={}):PlacedBuild=>({uid:'a',id:'foundation',mat:'wood',hp:100,x:0,y:5,z:0,rot:0,...props});
describe('modular construction sockets',()=>{
 it('offers four edges and four foundation extensions',()=>{
  const s=socketsOf(block());
  expect(s.filter(x=>x.kind==='edge')).toHaveLength(4);
  expect(s.filter(x=>x.kind==='extension')).toHaveLength(4);
  expect(nearestBuildSocket([block()],'wall',{x:0,y:5.25,z:1,rot:0})).toMatchObject({parent:'a',kind:'edge',y:5.25});
 });
 it('rotates edges and aligns the upper floor with wall top',()=>{
  const wall=block({id:'wall',rot:Math.PI/2});
  expect(nearestBuildSocket([wall],'roof',{x:1,y:7.2,z:0,rot:Math.PI/2})).toMatchObject({kind:'floor',parent:'a'});
  expect(nearestBuildSocket([wall],'wall',{x:0,y:7.2,z:0,rot:Math.PI/2})).toMatchObject({kind:'stack'});
 });
 it('rejects dead or native supports, occupied sockets, wrong floor and invalid coordinates',()=>{
  const wanted={x:0,y:5.25,z:1,rot:0};
  expect(nearestBuildSocket([block({hp:0})],'wall',wanted)).toBeNull();
  expect(nearestBuildSocket([block({native:true})],'wall',wanted)).toBeNull();
  expect(nearestBuildSocket([block(),block({uid:'b',id:'wall',...wanted})],'wall',wanted)).toBeNull();
  expect(nearestBuildSocket([block()],'wall',{...wanted,y:8})).toBeNull();
  expect(nearestBuildSocket([block()],'wall',{...wanted,x:NaN})).toBeNull();
 });
});

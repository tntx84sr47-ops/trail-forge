import {describe,it,expect} from 'vitest';
import {triangleRangeCount} from '../client/src/render/gfx/triangle-count';
describe('T30 geometry range and instance count',()=>{
 it('counts full and clipped instance ranges',()=>{
  expect(triangleRangeCount(12,0,Infinity,7)).toBe(28);
  expect(triangleRangeCount(12,0,6,7)).toBe(14);
  expect(triangleRangeCount(12,12,3,7)).toBe(0);
 });
 it('counts only visible intersecting material groups',()=>{
  const groups=[{start:0,count:6,visible:true},{start:6,count:6,visible:false}];
  expect(triangleRangeCount(12,0,Infinity,1,groups)).toBe(2);
  expect(triangleRangeCount(12,3,6,2,groups)).toBe(2);
  expect(triangleRangeCount(12,0,Infinity,3,groups.map(g=>({...g,visible:true})))).toBe(12);
 });
});

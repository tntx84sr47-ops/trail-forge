import {describe,it,expect} from 'vitest';
import {bladePosition} from '../client/src/render/gfx/grass-shape';
describe('T30 tapered grass geometry',()=>{
 it('keeps base at ground, narrows tip, bends and shortens without changing vertex count',()=>{
  expect(bladePosition(0,0,0)).toEqual([0,0,0]);
  const left=bladePosition(-.06,.55,0),right=bladePosition(.06,.55,0);
  expect(right[0]-left[0]).toBeCloseTo(.006);
  expect(right[1]).toBeCloseTo(.4015);expect(right[2]).toBeCloseTo(.095);
  for(let i=0;i<=100;i++){const y=.55*i/100,a=bladePosition(-.06,y,0),b=bladePosition(.06,y,0);expect(b[0]).toBeGreaterThan(a[0]);expect([...a,...b].every(Number.isFinite)).toBe(true);}
 });
});
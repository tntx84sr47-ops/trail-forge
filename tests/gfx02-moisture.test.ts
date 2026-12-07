import {describe,it,expect} from 'vitest';
import {stepSurfaceWetness as step} from '../client/src/render/gfx/surface-moisture.ts';
describe('GFX-02 material moisture',()=>{
 it('preserves zero elapsed time and bounds invalid inputs',()=>{
  expect(step(.5,1,1,1,0)).toBeCloseTo(.5);
  expect(step(NaN,1,NaN,NaN,NaN)).toBe(0);
  for(let i=0;i<4;i++)for(const rain of [0,.3,1])for(const dt of [0,1,120,10000]){
   const wet=step(.5,i,rain,.8,dt);expect(wet).toBeGreaterThanOrEqual(0);expect(wet).toBeLessThanOrEqual(1);
  }
 });
 it('stone dries faster than soil, sunlight faster than night',()=>{
  expect(step(1,2,0,1,30)).toBeLessThan(step(1,1,0,1,30));
  expect(step(1,1,0,1,30)).toBeLessThan(step(1,1,0,0,30));
 });
 it('soaks in rain and is independent of subdivision',()=>{
  for(let i=0;i<4;i++){
   expect(step(0,i,1,.5,10)).toBeGreaterThan(0);
   expect(step(step(.2,i,.6,.8,3),i,.6,.8,7)).toBeCloseTo(step(.2,i,.6,.8,10),10);
  }
 });
});

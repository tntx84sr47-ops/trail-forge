import {describe,it,expect} from 'vitest';
import {morningMist,clothingWetness,natureWeather} from '../shared/environment-response.ts';
describe('environment response',()=>{
 it('concentrates dawn mist in damp lowlands',()=>{
  expect(morningMist(.25,0,1)).toBeCloseTo(1);
  expect(morningMist(.25,60,1)).toBeLessThan(.01);
  expect(morningMist(.5,0,1)).toBe(0);
  expect(morningMist(.25,0,0)).toBeLessThan(morningMist(.25,0,1));
 });
 it('soaks exposed clothing and dries it faster near heat',()=>{
  const e={rain:1,immersed:false,sheltered:false,fireHeat:0,daylight:0,wind:0};
  const wet=clothingWetness(0,e,60);
  expect(wet).toBeGreaterThan(.8);
  expect(clothingWetness(0,{...e,sheltered:true},60)).toBe(0);
  const dry={...e,rain:0,sheltered:true};
  expect(clothingWetness(wet,{...dry,fireHeat:1},30)).toBeLessThan(clothingWetness(wet,dry,30));
  expect(clothingWetness(0,{...e,immersed:true},10)).toBeGreaterThan(.99);
 });
 it('keeps proposed economic modifiers bounded',()=>{
  const clear=natureWeather({rain:0,storm:0,soilWetness:0,daylight:1});
  const storm=natureWeather({rain:1,storm:1,soilWetness:1,daylight:1});
  expect(clear.cropGrowth).toBe(1);
  expect(storm.cropGrowth).toBeCloseTo(1.06);
  expect(storm.fishActivity).toBeCloseTo(.94);
  expect(storm.wildlifeActivity).toBe(.75);
  expect(storm.roadFriction).toBeCloseTo(.92);
 });
});
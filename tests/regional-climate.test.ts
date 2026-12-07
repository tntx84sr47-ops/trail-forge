import {describe,it,expect} from 'vitest';
import {regionalFronts,sampleRegionalWeather,regionalWetness,regionalForecast,regionalLightning,routeWeatherForecast} from '../shared/regional-weather.ts';
import {advanceSkyClock,normalizeSkyClock} from '../shared/world-climate.ts';
import {puddleSite,puddleWater} from '../client/src/render/puddle-model.ts';
import {stepWeatherEnvelope} from '../client/src/render/gfx/weather-envelope.ts';
describe('regional climate',()=>{
 it('is deterministic and bounded',()=>{
  for(let t=0;t<7200;t+=30){
   const f=regionalFronts(42,t,true);
   expect(f).toEqual(regionalFronts(42,t,true));
   expect(f.length).toBeLessThanOrEqual(2);
   for(const v of f){expect(v.strength).toBeGreaterThanOrEqual(0);expect(v.strength).toBeLessThanOrEqual(1);}
   expect(regionalLightning(42,t,true)).toEqual(regionalLightning(42,t,true));
  }
 });
 it('has clear weather outside a storm and clouds at the fringe',()=>{
  const f=[{x:0,z:0,radius:200,kind:'storm' as const,strength:1}];
  expect(sampleRegionalWeather(f,0,0).kind).toBe('storm');
  expect(sampleRegionalWeather(f,220,0).rain).toBe(0);
  expect(sampleRegionalWeather(f,220,0).cloud).toBeGreaterThan(0);
  expect(sampleRegionalWeather(f,400,0)).toEqual({kind:'clear',rain:0,cloud:0});
 });
 it('reconstructs bounded history and forecast',()=>{
  expect(regionalWetness(42,0,true,10000,10000)).toBe(0);
  expect(regionalWetness(42,3600,true,0,0)).toBeGreaterThanOrEqual(0);
  expect(regionalWetness(42,3600,true,0,0)).toBeLessThanOrEqual(1);
  expect(regionalForecast(42,3600,true,0,0).map(v=>v.offset)).toEqual([0,120,300,600]);
 });
 it('uses bounded custom clock settings',()=>{
  const c=normalizeSkyClock({daylightSeconds:600,nightSeconds:300});
  expect(advanceSkyClock(.25,600,c)).toBeCloseTo(.75);
  expect(advanceSkyClock(.75,300,c)).toBeCloseTo(.25);
  expect(normalizeSkyClock({daylightSeconds:0,nightSeconds:Infinity})).toEqual({daylightSeconds:300,nightSeconds:3600});
 });
 it('fills basins and evaporates water',()=>{
  expect(puddleSite(0,0,()=>10,0)).toBeNull();
  expect(puddleSite(0,0,(x,z)=>10+.1*(x*x+z*z),0)).not.toBeNull();
  const wet=puddleWater(0,1,1,120);
  expect(wet).toBeGreaterThan(.4);
  expect(puddleWater(wet,0,1,120)).toBeLessThan(puddleWater(wet,0,0,120));
 });
 it('smooths local weather targets',()=>{
  const out={rain:0,cloud:0,fog:0,wind:0};
  stepWeatherEnvelope(out,'clear',1,{rain:1,cloud:1,fog:.5,wind:1});
  expect(out.rain).toBeGreaterThan(0);expect(out.rain).toBeLessThan(1);
  const before=out.rain;stepWeatherEnvelope(out,'clear',1);
  expect(out.rain).toBeLessThan(before);
 });
});

describe('trade route climate',()=>{
 it('weights forecast by distance and rejects degenerate routes',()=>{
   const path=[{x:10000,z:10000},{x:10034,z:10000}];
   const f=routeWeatherForecast(42,600,true,path)!;
   expect(f.travelSeconds).toBeCloseTo(10);
   expect(f.rainShare).toBe(0);
   expect(f.stormShare).toBe(0);
   expect(routeWeatherForecast(42,600,true,[path[0]!,path[0]!])).toBeNull();
   expect(routeWeatherForecast(42,600,true,path,0)).toBeNull();
 });
 it('repeats the same forecast and bounds all exposure shares',()=>{
   const path=[{x:-900,z:-900},{x:0,z:0},{x:900,z:900}];
   for(let t=0;t<3600;t+=300){
     const f=routeWeatherForecast(42,t,true,path)!;
     expect(f).toEqual(routeWeatherForecast(42,t,true,path));
     expect(f.rainShare).toBeGreaterThanOrEqual(f.stormShare);
     expect(f.rainShare).toBeLessThanOrEqual(1);
   }
 });
});

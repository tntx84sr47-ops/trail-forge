/** Node-only verification; run from any working directory with Node 20+. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sampleLighting,chooseShadow,selectFixtures,srgbToLinear} from './cinematic-lighting.mjs';
const spec=JSON.parse(readFileSync(new URL('../../../../data/art/cinematic-lighting-v1.json',import.meta.url),'utf8'));
let checks=0,samples=0;
const check=(condition,label)=>{checks++;assert.ok(condition,label);};
check(spec.keys[0].hour===0&&spec.keys.every((k,i)=>k.hour<24&&(!i||k.hour>spec.keys[i-1].hour)),'sorted cyclic keys');
for(let i=0;i<1440;i++)for(const weather of Object.keys(spec.weather))for(const zone of Object.keys(spec.zones)){
 const s=sampleLighting(spec,{hour:i/60,weather,zone});samples++;
 check(s.sky>=spec.limits.minSky,'ambient floor');
 check(s.extinction>=0&&s.extinction<=spec.limits.maxFogExtinction,'fog range');
 check(s.exposureGain>0&&Math.abs(s.exposureEV)<=spec.limits.maxExposureEV,'EV range');
 check(Math.abs(Math.hypot(...s.sunDirection)-1)<1e-10,'sun unit vector');
 check(Math.abs(Math.hypot(...s.moonDirection)-1)<1e-10,'moon unit vector');
 check([s.sunColor,s.moonColor,s.skyColor,s.groundColor,s.horizonColor].every(c=>c.every(v=>v>=0&&v<=1)),'linear RGB range');
}
const sample=(o)=>sampleLighting(spec,o);
for(const h of [...spec.keys.map(k=>k.hour),5.5,6.5,18.5,19.5,24]){
 const a=sample({hour:h-1e-6}),b=sample({hour:h+1e-6});
 for(const k of ['sun','moon','sky','exposureEV','extinction'])check(Math.abs(a[k]-b[k])<.0001,'continuous '+k+' at '+h);
}
for(const weather of Object.keys(spec.weather))for(const nextWeather of Object.keys(spec.weather)){
 const a=sample({hour:17,weather}),b=sample({hour:17,nextWeather,weather:nextWeather});
 assert.deepEqual(sample({hour:17,weather,nextWeather,weatherMix:0}),a);
 assert.deepEqual(sample({hour:17,weather,nextWeather,weatherMix:1}),b);checks+=2;
}
const noon=sample({hour:13}),night=sample({hour:0}),storm=sample({hour:13,weather:'storm'});
check(noon.sun>night.sun&&night.moon>noon.moon,'day/night');
check(storm.sun<noon.sun&&storm.extinction>noon.extinction,'weather response');
check(chooseShadow(sample({tier:'low'}))==='none','low no shadow');
check(chooseShadow(noon)==='sun'&&chooseShadow(night)==='moon','dominant shadow');
check(chooseShadow({...noon,sun:.3,moon:.35},'sun')==='sun','shadow hysteresis');
check(chooseShadow({...noon,sun:.1,moon:.4},'sun')==='moon','shadow change');
const fixtures=Array.from({length:12},(_,i)=>({id:String(i).padStart(2,'0'),kind:'lantern',position:[i*.3,0,0]}));
for(const tier of Object.keys(spec.tiers)){
 const s=sample({tier}),out=selectFixtures(spec,s,fixtures,[0,0,0]);
 check(out.length===spec.tiers[tier].localLights,'fixture cap '+tier);
 check(out.filter(x=>x.shadow).length===spec.tiers[tier].localShadowLights,'shadow fixture cap '+tier);
 assert.deepEqual(out,selectFixtures(spec,s,[...fixtures].reverse(),[0,0,0]));checks++;
}
check(srgbToLinear('#808080')[0]>.21&&srgbToLinear('#808080')[0]<.22,'sRGB decoding');
check(Math.abs(Math.exp(-((noon.fogExp2Density*spec.referenceDistanceM)**2))-Math.exp(-noon.extinction*spec.referenceDistanceM))<1e-10,'matched reference-distance transmission');
console.log(JSON.stringify({stage:'M3.7',samples,checks,status:'PASS',scope:'numeric only; no renderer/device'}));

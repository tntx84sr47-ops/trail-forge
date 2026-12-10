import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EnvironmentAdaptation,adaptationRates as r} from './environment-adaptation.mjs';
import {sampleLighting} from './cinematic-lighting.mjs';
const spec=JSON.parse(readFileSync(new URL('../../../../data/art/cinematic-lighting-v1.json',import.meta.url),'utf8'));
let checks=0;const check=(x,m)=>{checks++;assert.ok(x,m);};
const a=new EnvironmentAdaptation();
const bright={exposureGain:2**(-.65),sky:1,extinction:.001,skyColor:[.7,.8,.9],horizonColor:[.8,.8,.8]};
const dark={exposureGain:2**.65,sky:.18,extinction:.02,skyColor:[.1,.2,.3],horizonColor:[.1,.1,.2]};
let s=a.step(bright,0);check(Math.abs(s.exposureEV+.65)<1e-12,'initialize');
let rise=null,fall=null;
for(let i=1;i<=240;i++){
 const p=s;s=a.step(dark,1/60);
 check(s.exposureEV>=p.exposureEV&&s.exposureEV-p.exposureEV<=r.exposureUp/60+1e-12,'rise rate');
 check(s.sky<=p.sky+1e-12&&s.sky>=.18-1e-12,'ambient darkening');
 check(s.extinction>=p.extinction&&s.extinction-p.extinction<=r.fog/60+1e-12,'fog rate');
 if(rise===null&&Math.abs(s.exposureEV-.65)<1e-10)rise=i/60;
}
for(let i=1;i<=240;i++){
 const p=s;s=a.step(bright,1/60);
 check(s.exposureEV<=p.exposureEV&&p.exposureEV-s.exposureEV<=r.exposureDown/60+1e-12,'fall rate');
 if(fall===null&&Math.abs(s.exposureEV+.65)<1e-10)fall=i/60;
}
check(rise>2.8&&rise<3&&fall>.85&&fall<.9,'asymmetric time');
a.reset();a.step(bright,0);check(a.step(dark,100).exposureEV<=-.65+.045+1e-12,'suspension cap');
for(const dt of [1/30,1/60,1/120]){
 a.reset();a.step(bright,0);for(let i=0;i<Math.round(1/dt);i++)s=a.step(dark,dt);
 check(Math.abs(s.exposureEV-(-.20))<1e-10,'one second frame rate invariance');
}
a.reset();a.step(dark,0);check(Math.abs(a.step(bright,0).exposureEV-.65)<1e-12,'zero dt');
for(const p of [{...dark,sky:NaN},{...dark,exposureGain:0},{...dark,skyColor:[2,0,0]}]){
 let rejected=false;try{a.step(p,.1)}catch{rejected=true;}check(rejected,'invalid target');
}
let frames=0,maxRawDelta=0,maxFilteredDelta=0,previous=null,rawPrev=null;
const zones=Object.keys(spec.zones),weathers=Object.keys(spec.weather);
a.reset();
for(let i=0;i<14400;i++){
 const t=sampleLighting(spec,{hour:i/600,zone:zones[Math.floor(i/47)%zones.length],weather:weathers[Math.floor(i/113)%4]});
 const v=a.step(t,1/60);
 check(v.exposureEV>=-.65-1e-12&&v.exposureEV<=.65+1e-12,'EV cap');
 check(v.sky>=.18-1e-12&&v.extinction>=0&&v.extinction<=.02,'ambient and fog bounds');
 check([...v.skyColor,...v.horizonColor].every(x=>x>=0&&x<=1),'color bounds');
 if(previous!==null){
  maxRawDelta=Math.max(maxRawDelta,Math.abs(t.exposureEV-rawPrev));
  maxFilteredDelta=Math.max(maxFilteredDelta,Math.abs(v.exposureEV-previous));
  check(v.exposureEV-previous<=r.exposureUp/60+1e-12&&previous-v.exposureEV<=r.exposureDown/60+1e-12,'EV slope');
 }
 previous=v.exposureEV;rawPrev=t.exposureEV;frames++;
}
console.log(JSON.stringify({suite:'M37 environment adaptation',checks,status:'PASS',frames,rise,fall,maxRawDelta,maxFilteredDelta}));

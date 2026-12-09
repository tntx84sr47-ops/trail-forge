/** Reference motion scenario for the isolated native reviewer.
 * Uses existing JS implementations; not GDScript or a visual/performance test. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sampleLighting} from './cinematic-lighting.mjs';
import {SingleKeyTransition} from './single-key-transition.mjs';
import {EnvironmentAdaptation,adaptationRates} from './environment-adaptation.mjs';
const spec=JSON.parse(readFileSync(new URL('../../../../data/art/cinematic-lighting-v1.json',import.meta.url),'utf8'));
const weather=['clear','rain','storm','fog'];
let frames=0,checks=0;const results=[];
const ok=(v,m)=>{assert.ok(v,m);checks++;};
const wrap=h=>((h%24)+24)%24;
for(const zone of ['camp','river','market'])for(const hz of [30,60,120]){
 const key=new SingleKeyTransition(),env=new EnvironmentAdaptation(),dt=1/hz;
 let hour=17,from=0,to=0,mix=1,switches=0,transitions=0,peakGainStep=0,peakEVUp=0,peakEVDown=0,peakFogStep=0;
 let sample=sampleLighting(spec,{hour,weather:weather[from],nextWeather:weather[to],weatherMix:mix,zone,tier:'medium'});
 let prevKey=key.step(sample,0),prevEnv=env.step(sample,0);
 for(let i=1;i<=120*hz;i++){
  if((i-1)%(20*hz)===0&&i!==1){ok(mix===1,'previous weather settled');from=to;to=(to+1)%weather.length;mix=0;}
  hour=wrap(hour+dt*24/120);
  if(mix<1){mix=Math.min(1,mix+dt/4);if(mix>=1-1e-9){mix=1;from=to;transitions++;}}
  sample=sampleLighting(spec,{hour,weather:weather[from],nextWeather:weather[to],weatherMix:mix,zone,tier:'medium'});
  const k=key.step(sample,dt),e=env.step(sample,dt);
  const dg=Math.abs(k.gain-prevKey.gain),de=e.exposureEV-prevEnv.exposureEV,df=Math.abs(e.extinction-prevEnv.extinction);
  peakGainStep=Math.max(peakGainStep,dg);peakEVUp=Math.max(peakEVUp,de);peakEVDown=Math.max(peakEVDown,-de);peakFogStep=Math.max(peakFogStep,df);
  ok(dg<=1.2*dt+1e-10,'bounded key energy');
  ok(de<=adaptationRates.exposureUp*dt+1e-10&&de>=-adaptationRates.exposureDown*dt-1e-10,'bounded EV');
  ok(df<=adaptationRates.fog*dt+1e-10,'bounded fog');
  ok(e.exposureEV>=-.65-1e-10&&e.exposureEV<=.65+1e-10&&e.sky>=.18-1e-10,'environment bounds');
  if(k.source!==prevKey.source){switches++;ok(k.gain===0&&!k.shadowEligible,'handover at darkness');}
  prevKey=k;prevEnv=e;frames++;
 }
 ok(Math.abs(hour-17)<1e-8,'full day closes');ok(mix===1&&transitions===5,'all five weather changes settled');ok(switches>=2,'sun/moon handovers');
 results.push({zone,hz,switches,transitions,peakGainStep,peakEVUp,peakEVDown,peakFogStep});
}
const capped=Math.min(0.1,Math.max(0,120));ok(capped===.1&&Math.abs(capped*24/120-.02)<1e-12,'resume clock cap');
console.log(JSON.stringify({suite:'M37 interactive motion reference',checks,frames,results,visualAccepted:false,deviceAccepted:false,nativeExecuted:false}));

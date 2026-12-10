import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SingleKeyTransition} from './single-key-transition.mjs';
import {sampleLighting} from './cinematic-lighting.mjs';
const spec=JSON.parse(readFileSync(new URL('../../../../data/art/cinematic-lighting-v1.json',import.meta.url),'utf8'));
let checks=0,changes=0,hotSwaps=0,maxDelta=0;const check=(x,m)=>{checks++;assert.ok(x,m);};
const p=new SingleKeyTransition();
const first=p.step({sun:1,moon:0},0);check(first.source==='sun'&&first.gain===1,'static first');
const abrupt=[];let old=first;
for(let i=1;i<=180;i++){
 const s=p.step({sun:0,moon:.7},1/60);
 check(Math.abs(s.gain-old.gain)<=.0200000001,'slew');
 if(s.source!==old.source){check(s.gain===0&&!s.shadowEligible,'dark swap');changes++;}
 if(i%15===0)abrupt.push({seconds:i/60,gain:s.gain,source:s.source});
 old=s;
}
check(old.source==='moon'&&old.gain===.7,'settled moon');
check(changes===1,'one swap');
p.reset();p.step({sun:1,moon:0},0);
check(p.step({sun:0,moon:1},10).gain>=.88-1e-12,'suspension cap');
p.reset();p.step({sun:.4,moon:.4},0);
for(let i=0;i<120;i++)check(p.step({sun:.4,moon:.4+(i%2?.03:-.03)},1/60).source==='sun','hysteresis');
for(const invalid of [{sun:NaN,moon:0,dt:0},{sun:-1,moon:0,dt:0},{sun:1,moon:0,dt:-1}]){let failed=false;try{p.step(invalid,invalid.dt)}catch{failed=true;}check(failed,'reject invalid');}
let naturalSwaps=0,naturalHotSwaps=0,oldRaw=null,oldState=null;
for(const weather of Object.keys(spec.weather)){
 p.reset();oldRaw=null;oldState=null;
 // 24h in 240 real seconds: deliberately accelerated synthetic clock, not the live cycle.
 for(let i=0;i<=14400;i++){
  const s=sampleLighting(spec,{hour:i/600,weather}),raw=s.sun>=s.moon?'sun':'moon',state=p.step(s,1/60);
  if(oldState){const delta=Math.abs(state.gain-oldState.gain);maxDelta=Math.max(maxDelta,delta);check(delta<=.0200000001,'natural gain slew');if(state.source!==oldState.source){naturalSwaps++;if(state.gain>0)naturalHotSwaps++;check(state.gain===0,'natural dark switch');}}
  if(oldRaw!==null&&raw!==oldRaw&&s[raw]>.025)hotSwaps++;
  check(Number.isFinite(state.gain)&&state.gain>=0&&state.gain<=3.1,'gain range');
  oldState=state;oldRaw=raw;
 }
}
check(naturalHotSwaps===0,'no bright source switches');
console.log(JSON.stringify({suite:'M37 single key transition',checks,status:'PASS',naturalSwaps,naturalHotSwaps,rawHotSwaps:hotSwaps,maxDelta,abrupt,scope:'numeric reference only'}));

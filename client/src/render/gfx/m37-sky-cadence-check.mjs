/** Offline reference for N1a sky palette cadence. Not a renderer or GPU test.
 * Mirrors the isolated GDScript reviewer's chosen 1s / .025 linear-RGB policy. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sampleLighting} from './cinematic-lighting.mjs';
const spec=JSON.parse(readFileSync(new URL('../../../../data/art/cinematic-lighting-v1.json',import.meta.url),'utf8'));
const interval=1,threshold=.025,weather=['clear','rain','storm','fog'];
const palette=s=>[s.skyColor,s.horizonColor,s.horizonColor.map((x,i)=>x+(s.groundColor[i]-x)*.35),s.groundColor].flat();
const delta=(a,b)=>Math.max(...a.map((x,i)=>Math.abs(x-b[i])));
function step(state,p,rawDt){
 const dt=Math.max(0,Math.min(.1,rawDt)),elapsed=Math.min(interval,state.elapsed+dt);
 if(!state.last||(elapsed+1e-9>=interval&&delta(p,state.last)>=threshold))return {last:[...p],elapsed:0,writes:state.writes+1};
 return {...state,elapsed};
}
let checks=0,frames=0;const ok=(v,m)=>{assert.ok(v,m);checks++;};
const results=[];
for(const zone of ['camp','river','market'])for(const hz of [30,60,120]){
 let hour=17,from=0,to=0,mix=1;
 const start=palette(sampleLighting(spec,{hour,zone,weather:weather[0]}));
 let state=step({last:null,elapsed:0,writes:0},start,0),lastWrite=0,maxJump=0,maxStale=0,sumStale=0,sumFixed=0,peakFixed=0;
 for(let i=1;i<=120*hz;i++){
  const dt=1/hz;
  if((i-1)%(20*hz)===0&&i!==1){from=to;to=(to+1)%4;mix=0;}
  hour=(hour+dt*.2)%24;
  if(mix<1){mix=Math.min(1,mix+dt/4);if(mix>=1-1e-9){mix=1;from=to;}}
  const p=palette(sampleLighting(spec,{hour,zone,weather:weather[from],nextWeather:weather[to],weatherMix:mix}));
  const next=step(state,p,dt);
  if(next.writes!==state.writes){
   ok(i/hz-lastWrite>=1-1e-9,'minimum write interval');ok(delta(next.last,state.last)>=threshold,'minimum palette difference');
   maxJump=Math.max(maxJump,delta(next.last,state.last));lastWrite=i/hz;
  }
  const stale=delta(p,next.last),fixed=delta(p,start);
  ok(stale>=0&&stale<=1&&next.last.every(x=>x>=0&&x<=1),'palette bounds');
  maxStale=Math.max(maxStale,stale);peakFixed=Math.max(peakFixed,fixed);sumStale+=stale;sumFixed+=fixed;
  state=next;frames++;
 }
 ok(state.writes<=121,'max palette commits');ok(sumStale<sumFixed,'lower average mismatch than fixed sampled starting palette');
 results.push({zone,hz,writes:state.writes,meanStale:sumStale/(120*hz),meanFixed:sumFixed/(120*hz),maxStale,peakFixed,maxJump});
}
const p=Array(12).fill(.4),q=Array(12).fill(.8);
let state=step({last:null,elapsed:0,writes:0},p,0);
for(let i=0;i<600;i++)state=step(state,p,1/60);
ok(state.writes===1,'no redundant stationary commits');
state=step(state,q,0);ok(state.writes===2,'eligible changed palette');
state=step(state,p,180);ok(state.writes===2&&state.elapsed===.1,'suspension not caught up');
for(let i=0;i<9;i++)state=step(state,p,.1);
ok(state.writes===3,'new update after actual accumulated time');
console.log(JSON.stringify({suite:'M37 sky cadence reference',checks,frames,results,nativeExecuted:false,visualAccepted:false,deviceAccepted:false}));

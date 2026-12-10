import assert from 'node:assert/strict';
import {createM37WebFogBridge} from './m37-web-fog-bridge.mjs';
const fog={isFogExp2:true,density:.00085,color:{r:.4,g:.5,b:.6}};
const clear=.00085, rain=.0013*(1+.25*.65),storm=.0018*1.25,mist=.0032*1.1;
const T=(d,z)=>Math.exp(-d*d*z*z);
let assertions=0,cases=0;const ok=(v,m)=>{assert.ok(v,m);assertions++;};
const test=(name,fn)=>{fn();cases++;console.log(name+': PASS');};
function write(b,d,dt=1/60,on=true){fog.density=d;return b.step(fog,dt,on);}
const results=[];
test('disabled and first admitted frame exactly legacy',()=>{const b=createM37WebFogBridge();ok(!write(b,mist,1/60,false));ok(fog.density===mist);ok(write(b,clear));ok(fog.density===clear);});
test('constant target partition invariance at three rates',()=>{const vals=[];for(const hz of [30,60,120]){const b=createM37WebFogBridge();write(b,clear,0);for(let i=0;i<hz*2;i++)write(b,mist,1/hz);vals.push(fog.density);}ok(vals.every(x=>Math.abs(x-vals[0])<1e-14));});
test('all authored noon weather transitions bounded and settle',()=>{for(const from of [clear,rain,storm,mist])for(const to of [clear,rain,storm,mist])for(const hz of [30,60,120]){const b=createM37WebFogBridge();write(b,from,0);let old=from,peak=0;for(let i=0;i<8*hz;i++){write(b,to,1/hz);const v=fog.density;ok(v>=Math.min(from,to)-1e-14&&v<=Math.max(from,to)+1e-14,'bounds');ok(Math.abs(Math.log(v/old))<=1/hz+1e-12,'rate');ok(Math.abs(v-to)<=Math.abs(old-to)+1e-14,'monotone');peak=Math.max(peak,Math.abs(T(v,200)-T(old,200)));old=v;}ok(Math.abs(old-to)<1e-8,'settled');if(from===clear&&to===mist)results.push({hz,peak,instant:Math.abs(T(to,200)-T(from,200))});}});
test('suspension cap and zero delta',()=>{const b=createM37WebFogBridge();write(b,clear,0);write(b,mist,3600);ok(Math.abs(Math.log(fog.density/clear)-.1)<1e-12);const prev=fog.density;write(b,storm,0);ok(Math.abs(fog.density-prev)<1e-14);});
test('disable/readmit and explicit reset',()=>{const b=createM37WebFogBridge();write(b,clear,0);write(b,mist);ok(!write(b,mist,1/60,false));ok(fog.density===mist);ok(write(b,rain));ok(fog.density===rain);b.reset();ok(write(b,storm));ok(fog.density===storm);});
test('invalid input remains untouched and resets',()=>{const b=createM37WebFogBridge();write(b,clear);for(const [d,dt] of [[0,.01],[-1,.01],[NaN,.01],[.03,.01],[mist,NaN],[mist,-1]]){ok(!write(b,d,dt));ok(Object.is(fog.density,d));}ok(write(b,mist));ok(fog.density===mist);const other={isFogExp2:false,density:clear};ok(!b.step(other,.01,true));ok(other.density===clear);});
test('retargeting, no color or identity changes',()=>{const b=createM37WebFogBridge(),color=fog.color;let seed=42;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);write(b,clear,0);for(let i=0;i<10000;i++){const d=[clear,rain,storm,mist][Math.floor(rand()*4)];write(b,d,rand()*.1);ok(fog.density>=clear-1e-14&&fog.density<=mist+1e-14);ok(fog.color===color&&color.r===.4&&color.g===.5&&color.b===.6);}});
console.log(JSON.stringify({cases,assertions,results,synthetic:true,rendererExecuted:false}));

import assert from 'node:assert/strict';
import {createM37WebKeyBridge} from './m37-web-key-bridge.mjs';
const RAD=Math.PI/180;
const rig={sun:{position:{x:0,y:10,z:0},color:{r:1,g:.8,b:.6},intensity:2,castShadow:true,shadow:{mapSize:2048}},sunTarget:{position:{x:0,y:0,z:0}}};
function legacy(deg,gain=2,offset=0){const a=deg*RAD;Object.assign(rig.sunTarget.position,{x:offset,y:3,z:0});Object.assign(rig.sun.position,{x:offset+10*Math.sin(a),y:3+10*Math.cos(a),z:0});rig.sun.intensity=gain;Object.assign(rig.sun.color,{r:1,g:.8,b:.6});}
const pose=()=>{const a=rig.sun.position,b=rig.sunTarget.position;return [(a.x-b.x)/10,(a.y-b.y)/10,(a.z-b.z)/10];};
const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a.reduce((n,x,i)=>n+x*b[i],0))))/RAD;
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++;};
let cases=0;const test=(name,fn)=>{fn();cases++;console.log(name+': PASS');};
test('disabled is exactly legacy',()=>{const b=createM37WebKeyBridge();legacy(60);const before=JSON.stringify(rig);ok(b.step(rig,1/60,false)===false);ok(JSON.stringify(rig)===before);});
test('admission initializes without a flash',()=>{const b=createM37WebKeyBridge();legacy(42,.7);const before=JSON.stringify(rig);ok(b.step(rig,1/60,true));ok(JSON.stringify(rig)===before);});
test('large jump retires old key before turning',()=>{const b=createM37WebKeyBridge();legacy(0,1);b.step(rig,0,true);let old=pose(),switched=false;for(let i=0;i<130;i++){legacy(120,1,i*.1);b.step(rig,1/60,true);const p=pose(),v=rig.sun.intensity;if(angle(old,p)>1){ok(v===0,'turn while dark');switched=true;}if(!switched)ok(angle(p,[0,1,0])<1e-5,'old direction follows moving target');ok(v>=0&&v<=1);old=p;}ok(switched);ok(Math.abs(rig.sun.intensity-1)<1e-8);});
test('small change is angular-rate bounded',()=>{const b=createM37WebKeyBridge();legacy(0);b.step(rig,0,true);let old=pose();for(let i=0;i<60;i++){legacy(20);b.step(rig,1/60,true);const p=pose();ok(angle(old,p)<=.75+1e-5);old=p;}ok(angle(old,[Math.sin(20*RAD),Math.cos(20*RAD),0])<1e-5);});
test('lower legacy intensity always wins',()=>{const b=createM37WebKeyBridge();legacy(0,2);b.step(rig,0,true);legacy(150,.1);b.step(rig,.016,true);ok(rig.sun.intensity<=.1);});
test('disable and readmission follow fresh legacy',()=>{const b=createM37WebKeyBridge();legacy(0);b.step(rig,0,true);legacy(150);b.step(rig,.016,true);legacy(150);const before=JSON.stringify(rig);ok(!b.step(rig,.016,false));ok(JSON.stringify(rig)===before);ok(b.step(rig,.016,true));ok(JSON.stringify(rig)===before);});
test('invalid inputs leave host unchanged',()=>{const b=createM37WebKeyBridge();legacy(30);const before=JSON.stringify(rig);ok(!b.step(rig,NaN,true));ok(JSON.stringify(rig)===before);legacy(0);rig.sun.position.x=NaN;ok(!b.step(rig,.016,true));ok(Number.isNaN(rig.sun.position.x));});
test('suspension delta capped',()=>{const b=createM37WebKeyBridge();legacy(0,1);b.step(rig,0,true);legacy(120,1);b.step(rig,180,true);ok(Math.abs(rig.sun.intensity-.88)<1e-12);ok(angle(pose(),[0,1,0])<1e-5);});
test('deterministic stress, no shadow allocation or overdrive',()=>{let seed=42;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);const b=createM37WebKeyBridge(),shadow=rig.sun.shadow;for(let i=0;i<10000;i++){const gain=rand()*3,deg=rand()*360;legacy(deg,gain,rand()*100);b.step(rig,[0,1/120,1/60,1/30,.1,3][i%6],i%101!==0);ok(Number.isFinite(rig.sun.intensity)&&rig.sun.intensity>=0&&rig.sun.intensity<=gain+1e-12);ok(Math.abs(Math.hypot(...pose())-1)<1e-9);ok(rig.sun.shadow===shadow&&rig.sun.castShadow===true);}});
console.log(JSON.stringify({suite:'M37 web key continuity candidate',cases,checks,synthetic:true,rendererExecuted:false,visualAccepted:false,deviceAccepted:false}));

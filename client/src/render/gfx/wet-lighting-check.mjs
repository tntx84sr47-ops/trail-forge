import assert from 'node:assert/strict';
import {wetOptics,wetMaterial,puddleCoverage,waterFresnel,reflectedWater,rainRipple} from './wet-lighting-optics.mjs';
import {renderWetPanel} from './wet-lighting-study.mjs';
let checks=0;const check=(x,m)=>{checks++;assert.ok(x,m);};
for(const kind of Object.keys(wetOptics))for(const metalness of [0,.8,1]){
 const base={kind,albedo:[.24,.52,.17],roughness:.82,metalness};
 let prev=wetMaterial(base);
 for(let i=0;i<=100;i++){
  const w=i/100,m=wetMaterial({...base,wetness:w}),sheltered=wetMaterial({...base,wetness:w,shelter:1});
  check(m.albedo.every((c,j)=>c<=prev.albedo[j]+1e-12&&c>=0),'no artificial whitening');
  check(m.roughness<=prev.roughness+1e-12&&m.roughness>=.04,'bounded smoothness');
  check(m.coat>=prev.coat-1e-12&&m.coat<=.85&&m.metalness===metalness,'dielectric film preserves metal');
  check(JSON.stringify(sheltered)===JSON.stringify(wetMaterial(base)),'sheltered receiver');
  prev=m;
 }
}
const p={wetness:1,depressionM:.03,slopeDeg:0,material:'soil',receiverValid:true};
check(puddleCoverage(p)===1,'saturated depression');
for(const o of [{receiverValid:false},{standingWater:true},{depressionM:0},{slopeDeg:8},{shelter:1},{material:'grass'},{drainage:1},{wetness:.4}]){
 check(puddleCoverage({...p,...o})===0,'mask exclusion '+JSON.stringify(o));
}
let prev=0;for(let i=0;i<=100;i++){const x=puddleCoverage({...p,wetness:i/100});check(x>=prev&&x<=1,'smooth wetness mask');prev=x;}
prev=1;for(let i=0;i<=100;i++){const f=waterFresnel(i/100);check(f<=prev+1e-12&&f>=.02037-1e-12,'Fresnel bounds');prev=f;}
const sky=[.6,.7,.8],body=[.1,.2,.3],normal=[0,1,0],view=[1,.1,0];
const fallback=reflectedWater({body,sky,normal,view,local:[1,1,1],confidence:0});
check(fallback.localConfidence===0,'unverified reflection disabled');
check(JSON.stringify(fallback.rgb)===JSON.stringify(reflectedWater({body,sky,normal,view}).rgb),'fallback exactly sky');
check(reflectedWater({body,sky,normal,view,local:[NaN,1,1],confidence:1}).localConfidence===0,'invalid reflection fallback');
check(JSON.stringify(reflectedWater({body,sky,normal,view,coverage:0}).rgb)===JSON.stringify(body),'zero reflection coverage');
for(const tier of ['low','medium','high','ultra'])for(let i=0;i<400;i++){
 const x=i*.113,z=i*.091,n=rainRipple(x,z,i*.017,1,3,tier);
 check(Math.abs(Math.hypot(...n)-1)<1e-12&&n[1]>.95,'unit upward ripple');
 check(JSON.stringify(n)===JSON.stringify(rainRipple(x,z,i*.017,1,3,tier)),'deterministic field');
}
check(JSON.stringify(rainRipple(1,2,3,0,0,'ultra'))==='[0,1,0]','dry no ripple');
check(JSON.stringify(rainRipple(1,2,3,1,80,'ultra'))==='[0,1,0]','far no ripple');
const a=renderWetPanel(160,100,false),b=renderWetPanel(160,100,true);
check(a.length===b.length&&a.length===64000,'matched raster dimensions');
let changed=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])changed++;
check(changed>8000,'render changes');
console.log(JSON.stringify({suite:'M3.7 wet optics',checks,status:'PASS',changedPixels:changed,scope:'numeric and CPU preview only'}));

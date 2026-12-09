import assert from 'node:assert/strict';
import {volumeProfiles,portalVisibility,phaseGain,mediumDensity,integrateVolume,compositeVolume} from './volume-lighting-reference.mjs';
import {renderForgeVolume} from './volume-lighting-study.mjs';
let checks=0;const check=(x,m)=>{checks++;assert.ok(x,m);};
const portal={verified:true,center:[0,2,0],normal:[1,0,0],u:[0,0,1],v:[0,1,0],halfWidth:1,halfHeight:.5,transmission:.8};
check(portalVisibility([3,2,0],[-1,0,0],portal)===.8,'open');
for(const p of [[3,3,0],[3,2,2],[-1,2,0]])check(portalVisibility(p,[-1,0,0],portal)===0,'opaque wall');
check(portalVisibility([3,2,0],[1,0,0],portal)===0,'sun wrong side');
check(portalVisibility([3,2,0],[-1,0,0],{...portal,verified:false})===0,'missing evidence');
check(portalVisibility([3,2,0],[-1,0,0],{...portal,u:[1,0,0]})===0,'invalid basis');
const m={extinction:.08,albedo:.7,visibility:1,light:[1,.8,.6]};
const base={origin:[0,0,0],direction:[0,0,1],depth:10,cosTheta:0,g:0,sample:()=>m};
for(const tier of Object.keys(volumeProfiles))for(let i=0;i<=100;i++){
 const depth=i*.8,r=integrateVolume({...base,depth,tier,experimentalVerified:true}),p=volumeProfiles[tier],len=Math.min(depth,p.maxDistance);
 check(r.samples<=p.steps,'bounded samples');
 check(Math.abs(r.transmission-Math.exp(-m.extinction*len))<1e-10,'analytic extinction');
 for(let k=0;k<3;k++)check(Math.abs(r.radiance[k]-(1-r.transmission)*m.albedo*m.light[k])<1e-10,'analytic source');
}
const dark=integrateVolume({...base,sample:()=>({...m,visibility:0})});
check(dark.radiance.every(x=>x===0),'opaque shadow no source');
check(integrateVolume({...base,sample:()=>({...m,visibility:undefined})}).radiance.every(x=>x===0),'unknown visibility fails closed');
check(integrateVolume({...base,tier:'experimental'}).samples===0,'experimental requires verified flag');
let maxPoint=0;integrateVolume({...base,depth:2,sample:p=>{maxPoint=Math.max(maxPoint,p[2]);return m;}});
check(maxPoint<2,'opaque depth clip');
check(JSON.stringify(compositeVolume([1,.5,.25],{transmission:1,radiance:[0,0,0]}))==='[1,0.5,0.25]','neutral composite');
for(let i=0;i<=100;i++){check(phaseGain(i/50-1,.45)>=0&&phaseGain(i/50-1,.45)<=4,'phase bound');check(mediumDensity(i)<=mediumDensity(Math.max(0,i-1)),'height decay');}
const a=renderForgeVolume(100,70,false),b=renderForgeVolume(100,70,true);
check(a.length===b.length&&a.length===28000,'matched image');
let changed=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])changed++;
check(changed>1000,'visible numerical change');
console.log(JSON.stringify({suite:'M3.7 volume',checks,status:'PASS',changedPixels:changed,scope:'CPU only'}));

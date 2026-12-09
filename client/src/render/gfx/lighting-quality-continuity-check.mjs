import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {plannedFixtureCap,LightingQualityContinuity} from './lighting-quality-continuity.mjs';
import {LightingFrameCoordinator} from './lighting-frame-coordinator.mjs';
const spec=JSON.parse(readFileSync(new URL('../../../../data/art/cinematic-lighting-v1.json',import.meta.url),'utf8'));
const frontier=JSON.parse(readFileSync(new URL('../../../../data/art/frontier-x-v1.json',import.meta.url),'utf8'));
let checks=0;const check=(x,m)=>{checks++;assert.ok(x,m);};
const keys=['lighting','fog','shadow','fixtures','wet','foliage','actor','contact','reflection','bloom','volume'];
const features=[...keys,'shadow1024','shadow2048','localLights','localShadow1','volumetricFog'];
const yes=Object.fromEntries(features.map(k=>[k,true]));
const ctx={tier:'ultra',gates:{wd4:true,m38:true,adapter:true,rollback:true,volumeAccepted:true},ownership:{...Object.fromEntries(keys.map(k=>[k,'m37'])),nativeContact:'disabled',legacyVolume:'disabled'},capabilities:{...yes,paths:yes},requireLightingBudget:true};
const base={schema:1,authority:'world-quality',level:'full',thermal:'nominal',memory:'normal',deviceLost:false,renderFailure:false};
const budget=(now,extra={})=>({...base,issuedAt:now,expiresAt:now+5,...extra});
const fixtures=Array.from({length:8},(_,i)=>({id:'l'+i,kind:'lantern',position:[i*.4,1,0]}));
const c=new LightingFrameCoordinator();
const tick=(now,extra={},tier='ultra')=>c.step(spec,frontier,{...ctx,tier,nowSeconds:now,lightingBudget:budget(now,extra)},{hour:20,weather:'clear',zone:'camp',viewer:[0,1.6,0],anchor:[0,0,0],dt:1/60,fixtures,distance:10});
let o;
for(let i=0;i<90;i++)o=tick(i/60);
const before=o.commands.fixtures,ids=before.map(f=>f.id);
check(before.every(f=>f.alpha===1&&f.intensity>0),'settled fixtures');
let prev=before,maximumTailStep=0;
for(let i=0;i<24;i++){
 const now=2+i/60;o=tick(now,{prepare:{localLights:2,deadline:2.5}});
 const f=o.commands.fixtures;
 check(f.length===5&&o.commands.qualityTransition.preparing,'current hard cap during preparation');
 for(let j=0;j<2;j++)check(f[j].id===ids[j]&&f[j].intensity===before[j].intensity,'retained light unchanged');
 for(let j=2;j<5;j++){
  check(f[j].intensity<=prev[j].intensity+1e-12,'tail monotone');
  maximumTailStep=Math.max(maximumTailStep,Math.abs(f[j].intensity-prev[j].intensity));
 }
 prev=f;
}
check(prev.slice(2).every(f=>f.intensity<1e-12),'tail dark before downgrade');
o=tick(2.5,{level:'reduced'},'high');
check(o.commands.fixtures.length===2,'immediate hard cap');
check(o.commands.fixtures.every((f,i)=>f.id===ids[i]&&f.alpha===1),'retained slots survive profile change');
check(o.commands.qualityTransition.shadowResourceChanged&&o.commands.qualityTransition.shadowHistoryReset,'invalidate changed map');
o=tick(2.52,{level:'reduced'},'high');
check(!o.commands.qualityTransition.shadowResourceChanged,'no repeated resource invalidation');
o=tick(2.54,{},'ultra');
check(o.commands.fixtures.slice(0,2).every((f,i)=>f.id===ids[i]&&f.alpha===1),'recovery retained');
check(o.commands.fixtures.slice(2).every(f=>f.intensity===0),'new slots start dark');
for(let i=0;i<60;i++)o=tick(3+i/60);
check(o.commands.fixtures.every(f=>f.alpha===1),'new slots settle');
o=tick(4.5,{thermal:'serious',prepare:{localLights:2,deadline:5}});
check(o.commands.fixtures.length===0&&o.commands.shadow.source==='none','thermal immediate no fade delay');
const invalid=c.step(spec,frontier,{...ctx,nowSeconds:20,lightingBudget:budget(1)},{});
check(invalid.commands===null&&invalid.plan.restoreValidatedBaseline,'expired restore');
for(const extra of [{thermal:'fair'},{memory:'warning'},{batterySaver:true},{prepare:{localLights:-1,deadline:11}},{prepare:{localLights:1,deadline:9}},{prepare:{localLights:1,deadline:20}}]){
 const b=budget(10,{prepare:{localLights:1,deadline:11},...extra});check(plannedFixtureCap(b,10,5)===5,'invalid or pressure preparation ignored');
}
// Cancellation restores only the visual scale, not a global quality decision.
const p=new LightingQualityContinuity(),plan={active:true,quality:{localLights:2,shadowMap:1024,shadowSpanM:48},effects:{fixtures:'m37',shadow:'m37'}};
const cmd={fixtures:[{id:'a',intensity:1,shadow:false},{id:'b',intensity:1,shadow:false}],shadow:{source:'sun'}};
p.step(plan,cmd);
let r=p.step(plan,cmd,{budget:budget(1,{prepare:{localLights:1,deadline:2}}),now:1,dt:.1});
check(r.fixtures[1].intensity<1,'pre-fade');
r=p.step(plan,cmd,{dt:.1});check(r.fixtures[1].intensity>0&&r.fixtures[1].intensity<1,'cancellation gradual');
r=p.step(plan,{...cmd,shadow:{source:'moon'}},{dt:0});
check(r.shadowHistoryReset&&!r.shadowResourceChanged,'source change only resets history');
console.log(JSON.stringify({suite:'M37 quality continuity',checks,status:'PASS',tailLights:3,maximumTailStep,retainedLights:2,scope:'synthetic commands only'}));

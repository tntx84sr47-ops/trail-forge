import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateLightingBudget,effectiveLightingLevel,lightingLevels} from './lighting-load-budget.mjs';
import {resolveLightingPlan,LightingFrameCoordinator} from './lighting-frame-coordinator.mjs';
const spec=JSON.parse(readFileSync(new URL('../../../../data/art/cinematic-lighting-v1.json',import.meta.url),'utf8'));
const frontier=JSON.parse(readFileSync(new URL('../../../../data/art/frontier-x-v1.json',import.meta.url),'utf8'));
let checks=0;const check=(x,m)=>{checks++;assert.ok(x,m);};
const keys=['lighting','fog','shadow','fixtures','wet','foliage','actor','contact','reflection','bloom','volume'];
const features=[...keys,'shadow1024','shadow2048','shadow4096','localLights','localShadow1','localShadow2','volumetricFog','screenSpaceReflections','supersample125','dielectricCoat'];
const yes=Object.fromEntries(features.map(k=>[k,true]));
const ownership={...Object.fromEntries(keys.map(k=>[k,'m37'])),nativeContact:'disabled',legacyVolume:'disabled'};
const gates={wd4:true,m38:true,adapter:true,rollback:true,volumeAccepted:true,frontierAdmitted:true};
const ctx={tier:'ultra',gates,ownership,capabilities:{...yes,paths:{...yes}},requireLightingBudget:true,nowSeconds:100};
const b={schema:1,authority:'world-quality',level:'full',issuedAt:99,expiresAt:105,thermal:'nominal',memory:'normal',deviceLost:false,renderFailure:false,allowFrontier:true};
const x={state:{step:2,locked:false},profile:'x-depth',action:'hold'};
const plan=(budget,extra={})=>resolveLightingPlan(spec,frontier,{...ctx,lightingBudget:budget,...extra});
check(plan(b,{frontierDecision:x}).profile==='x-depth','full can honor independently admitted X');
check(plan({...b,allowFrontier:false},{frontierDecision:x}).profile==='ultra','explicit X permission required');
check(plan({...b,allowFrontier:undefined},{frontierDecision:x}).profile==='ultra','missing X permission fails closed');
for(const level of lightingLevels){
 const p=plan({...b,level},{frontierDecision:x});
 check(p.active,'valid '+level);
 check(p.quality.localShadowLights<=p.quality.localLights,'shadow cap');
 if(level!=='full'){
  check(p.profile==='ultra'&&p.renderScale===1,'no X under pressure');
  check(p.effects.fog==='analytic'&&p.volume.steps===0,'one atmosphere path');
  check(p.effects.reflection==='environment'&&p.effects.bloom==='off','optional expensive paths off');
 }
}
for(const v of [null,{...b,authority:'unknown'},{...b,expiresAt:100},{...b,issuedAt:101},{...b,expiresAt:111},{...b,thermal:'unknown'},{...b,memory:undefined},{...b,deviceLost:undefined},{...b,renderFailure:true},{...b,thermal:'critical'},{...b,memory:'critical'}]){
 const p=plan(v);check(!p.active&&p.restoreValidatedBaseline===true,'fail closed');
}
for(const [pressure,level] of [[{thermal:'fair'},'reduced'],[{thermal:'serious'},'minimum'],[{memory:'warning'},'reduced'],[{batterySaver:true},'minimum']]){
 check(effectiveLightingLevel({...b,...pressure})===level,'safety ceiling');
}
const reduced=plan({...b,level:'reduced'},{capabilities:{...yes,paths:{...yes,shadow1024:false}}});
check(reduced.quality.shadowMap===0,'unverified reduced shadow path off');
const external=plan({...b,level:'minimum'},{ownership:{...ownership,shadow:'existing',fixtures:'existing',bloom:'existing',contact:'existing',foliage:'existing',reflection:'existing',fog:'existing'}});
for(const k of ['shadow','fixtures','bloom','contact','foliage','reflection','fog'])check(external.effects[k]==='existing','preserve owner '+k);
const coordinator=new LightingFrameCoordinator(),fixtures=Array.from({length:8},(_,i)=>({id:'l'+i,kind:'lantern',position:[i*.5,1,0]}));
let maxSlots=0,frameCount=0;const summary=[];
for(const level of ['full','trim','reduced','minimum','reduced','trim','full']){
 let last;
 for(let i=0;i<180;i++){
  const input={hour:20,weather:'rain',zone:'forest',viewer:[0,1.6,0],anchor:[0,0,0],dt:1/60,fixtures,distance:10};
  const out=coordinator.step(spec,frontier,{...ctx,lightingBudget:{...b,level}},input);const p=out.plan,c=out.commands;
  check(c.fixtures.length===p.quality.localLights,'slots match ceiling');
  check(c.fixtures.filter(f=>f.shadow).length<=p.quality.localShadowLights,'shadow slots');
  check(c.light.sky>=spec.limits.minSky&&Number.isFinite(c.light.exposureGain),'keep base lighting');
  check(c.fog.kind===p.effects.fog,'one fog command');
  check(p.quality.shadowMap>0||c.shadow.source==='none','no shadow on zero cap');
  if(last)check(c.light.exposureGain===last.commands.light.exposureGain,'no exposure change');
  maxSlots=Math.max(maxSlots,c.fixtures.length);frameCount++;last=out;
 }
 summary.push({level,slots:last.commands.fixtures.length,shadow:last.plan.quality.shadowMap,volume:last.plan.volume.steps,localShadow:last.plan.quality.localShadowLights,exposure:last.commands.light.exposureGain});
}
const fail=coordinator.step(spec,frontier,{...ctx,nowSeconds:106,lightingBudget:b},{});
check(fail.commands===null&&fail.plan.restoreValidatedBaseline,'expired command clears candidate');
console.log(JSON.stringify({suite:'M37 lighting budget',checks,status:'PASS',frameCount,maxSlots,summary}));

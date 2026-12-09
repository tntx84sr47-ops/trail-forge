import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveLightingPlan,LightingFrameCoordinator} from './lighting-frame-coordinator.mjs';
const spec=JSON.parse(readFileSync(new URL('../../../../data/art/cinematic-lighting-v1.json',import.meta.url),'utf8'));
const frontier=JSON.parse(readFileSync(new URL('../../../../data/art/frontier-x-v1.json',import.meta.url),'utf8'));
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m);};
const keys=['lighting','fog','shadow','fixtures','wet','foliage','actor','contact','reflection','bloom','volume'];
const features=[...keys,'shadow1024','shadow2048','shadow4096','localLights','localShadow1','localShadow2','volumetricFog','screenSpaceReflections','supersample125','dielectricCoat'];
const yes=Object.fromEntries(features.map(k=>[k,true]));
const owner={...Object.fromEntries(keys.map(k=>[k,'m37'])),nativeContact:'disabled',legacyVolume:'disabled'};
const gates={wd4:true,m38:true,adapter:true,rollback:true,volumeAccepted:true,frontierAdmitted:true};
const ctx={tier:'ultra',gates,ownership:owner,capabilities:{...yes,paths:{...yes}}};
const plan=o=>resolveLightingPlan(spec,frontier,{...ctx,...o});
check(!resolveLightingPlan(spec,frontier).active,'default off');
for(const k of ['wd4','m38','adapter','rollback'])check(!plan({gates:{...gates,[k]:false}}).active,'gate '+k);
check(!plan({ownership:{...owner,lighting:'existing'}}).active,'owner');
check(!plan({capabilities:{...yes}}).active,'no verified path');
check(plan({}).effects.fog==='single-volume','single medium');
check(plan({}).effects.wet==='coat','coat path');
check(plan({capabilities:{...yes,paths:{...yes,dielectricCoat:false}}}).effects.wet==='roughness','exclusive fallback');
check(plan({ownership:{...owner,nativeContact:undefined}}).effects.contact==='existing','unknown native contact');
check(plan({ownership:{...owner,legacyVolume:undefined}}).volume.steps===0,'unknown volume ownership');
check(plan({ownership:{...owner,fog:'existing'}}).volume.steps===0,'no double fog');
for(const tier of ['low','medium','high','ultra']){
 const p=plan({tier});check(p.volume.steps===(tier==='ultra'?24:0),'stable volume cap '+tier);
 check(p.quality.localShadowLights<=p.quality.localLights,'shadow cap '+tier);
}
const decision={state:{step:2,locked:false},profile:'x-depth',action:'hold'};
check(plan({frontierDecision:decision}).profile==='x-depth','verified X');
check(plan({frontierDecision:decision}).volume.steps===40,'X research budget');
check(plan({frontierDecision:{...decision,action:'restore-validated-baseline'}}).profile==='ultra','rollback');
check(plan({frontierDecision:decision,tier:'medium'}).profile==='medium','no tier escalation');
check(plan({frontierDecision:decision,ownership:{...owner,reflection:'existing'}}).profile==='ultra','incomplete feature ownership');
for(const k of features){
 const p=plan({frontierDecision:decision,capabilities:{...yes,paths:{...yes,[k]:false}}});
 check(!p.active||!(p.effects.fog==='analytic'&&p.volume.steps>0),'no duplicate volume '+k);
 check(!p.active||p.quality.localShadowLights<=p.quality.localLights,'local cap '+k);
}
const coord=new LightingFrameCoordinator(),fixtures=Array.from({length:10},(_,i)=>({id:'l'+i,kind:'lantern',position:[i*.5,1,0]}));
for(let i=0;i<1440;i++){
 const tier=['low','medium','high','ultra'][Math.floor(i/360)],hour=i/60;
 const input={hour,weather:['clear','rain','storm','fog'][i%4],zone:'forest',viewer:[Math.sin(i*.01),1.6,0],anchor:[i*.002,0,0],dt:1/60,fixtures,distance:15};
 const out=coord.step(spec,frontier,{...ctx,tier},input),p=out.plan,c=out.commands;
 check(c.fixtures.length===p.quality.localLights,'fixed slots');
 check(c.fixtures.filter(f=>f.shadow).length<=p.quality.localShadowLights,'fixture shadow limit');
 check(c.shadow.source==='none'||c.shadow.anchor?.texel>0,'directional anchor');
 check(c.fog.kind===p.effects.fog,'one atmosphere owner');
 check(c.light.sky>=spec.limits.minSky&&Number.isFinite(c.light.exposureGain),'valid lighting');
}
check(coord.step(spec,frontier,ctx,{viewer:[0,0,0]}).commands===null,'invalid frame fail closed');
check(coord.step(spec,frontier,{...ctx,gates:{}},{}).commands===null,'release on disabled');
console.log(JSON.stringify({suite:'M3.7 integrated coordinator',checks,status:'PASS',frames:1440,scope:'pure frame policy'}));

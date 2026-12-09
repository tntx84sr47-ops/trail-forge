import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveLightingPlan,LightingFrameCoordinator} from './lighting-frame-coordinator.mjs';
const spec=JSON.parse(readFileSync(new URL('../../../../data/art/cinematic-lighting-v1.json',import.meta.url),'utf8'));
const frontier=JSON.parse(readFileSync(new URL('../../../../data/art/frontier-x-v1.json',import.meta.url),'utf8'));
let checks=0;const check=(x,m)=>{checks++;assert.ok(x,m);};
const keys=['lighting','fog','shadow','fixtures','wet','foliage','actor','contact','reflection','bloom','volume'];
const features=[...keys,'shadow1024','shadow2048','shadow4096','localLights','localShadow1','localShadow2','volumetricFog','screenSpaceReflections','supersample125','dielectricCoat'];
const yes=Object.fromEntries(features.map(k=>[k,true]));
const ctx={tier:'ultra',gates:{wd4:true,m38:true,adapter:true,rollback:true,volumeAccepted:true,frontierAdmitted:true},ownership:{...Object.fromEntries(keys.map(k=>[k,'m37'])),nativeContact:'disabled',legacyVolume:'disabled'},capabilities:{...yes,paths:yes}};
const input={hour:20,weather:'clear',zone:'camp',viewer:[0,1.6,0],anchor:[0,0,0],dt:1/60,fixtures:[],distance:10};
const c=new LightingFrameCoordinator();
const tick=(extra={},i=input)=>c.step(spec,frontier,{...ctx,...extra},i);
for(const gate of ['wd4','m38','adapter','rollback']){
 check(tick().commands!==null,'active');
 const o=tick({gates:{...ctx.gates,[gate]:false}});
 check(o.commands===null&&o.plan.restoreValidatedBaseline,'restore after gate loss '+gate);
}
check(tick().commands!==null,'active before invalid');
check(tick({},{}).plan.restoreValidatedBaseline,'invalid input restores');
check(tick().commands!==null,'active before ownership loss');
check(tick({ownership:{...ctx.ownership,lighting:'existing'}}).plan.restoreValidatedBaseline,'ownership loss');
for(const tier of ['low','medium']){
 check(resolveLightingPlan(spec,frontier,{...ctx,tier}).effects.bloom==='off','owned disabled bloom '+tier);
 check(resolveLightingPlan(spec,frontier,{...ctx,tier,ownership:{...ctx.ownership,bloom:'existing'}}).effects.bloom==='existing','external bloom preserved');
}
const x={state:{step:2,locked:false},profile:'x-depth',action:'hold'};
check(tick({frontierDecision:x}).plan.profile==='x-depth','X active');
const fallback={state:{step:0,locked:true},profile:'ultra',action:'restore-validated-baseline'};
const stopped=tick({frontierDecision:fallback});
check(stopped.commands===null&&stopped.plan.restoreValidatedBaseline,'X rollback explicit');
check(tick({frontierDecision:fallback,tier:'medium'}).plan.active,'stable plan not blocked by inactive X');
check(tick({frontierDecision:fallback,tier:'medium'}).plan.active,'repeated inactive X does not break stable');
console.log(JSON.stringify({suite:'M37 integration audit',checks,status:'PASS'}));

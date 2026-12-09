/** M3.7 unified presentation contract. No runtime installation, renderer or game state ownership.
 * All optional effects fail closed. Adapter is responsible for atomic apply/restore.
 */
import {sampleLighting,chooseShadow} from './cinematic-lighting.mjs';
import {TemporalFixturePool,snapDirectionalAnchor} from './cinematic-lighting-temporal.mjs';
import {foliageDetail} from './forest-lighting-optics.mjs';
import {volumeProfiles} from './volume-lighting-reference.mjs';
import {validateLightingBudget,effectiveLightingLevel,constrainLightingPlan} from './lighting-load-budget.mjs';
import {LightingQualityContinuity} from './lighting-quality-continuity.mjs';
import {resourceAdmission} from './lighting-resource-preparation.mjs';
const tiers=['low','medium','high','ultra'];
const valid3=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const yes=(o,k)=>o?.[k]===true;
const allowed=(c,k)=>yes(c,k);
const verified=(c,k)=>allowed(c,k)&&yes(c?.paths,k);
export function resolveLightingPlan(spec,frontier,{tier='medium',capabilities={},gates={},ownership={},frontierDecision=null,lightingBudget=null,nowSeconds=null,requireLightingBudget=false}={}){
 const base=tiers.includes(tier)?tier:'medium';
 const q={...spec.tiers[base]};
 const active=yes(gates,'wd4')&&yes(gates,'m38')&&yes(gates,'adapter')&&yes(gates,'rollback')&&ownership.lighting==='m37'&&verified(capabilities,'lighting');
 const legacy={active:false,tier:base,profile:'existing',reason:'acceptance-or-ownership',effects:{fog:'existing',shadow:'existing',fixtures:'existing',wet:'existing',foliage:'existing',actor:'existing',contact:'existing',reflection:'existing',bloom:'existing'},volume:{steps:0,maxDistance:0,scale:0},renderScale:1};
 if(!active)return legacy;
 const budgetRequired=requireLightingBudget||lightingBudget!==null;
 const denied=budgetRequired?validateLightingBudget(lightingBudget,nowSeconds):null;
 if(denied)return {...legacy,reason:denied,restoreValidatedBaseline:true};
 const level=budgetRequired?effectiveLightingLevel(lightingBudget):'full';
 if(level!=='full'||(budgetRequired&&lightingBudget.allowFrontier!==true))frontierDecision=null;
 // Decision must be from the authoritative Frontier session for this frame.
 // A rollback/locked decision never increases the stable baseline.
 let profile=base,renderScale=1;
 const step=frontierDecision?.state?.step;
 const x=Number.isInteger(step)&&step>0?frontier.steps[step]:null;
 if(x&&frontierDecision.profile===x.id&&frontierDecision.state.locked===false&&frontierDecision.action!=='restore-validated-baseline'&&yes(gates,'frontierAdmitted')&&base==='ultra'&&ownership.shadow==='m37'&&ownership.fixtures==='m37'&&['shadow','fixtures','shadow2048','localLights','localShadow1'].every(k=>verified(capabilities,k))&&x.required.every(k=>verified(capabilities,k))&&(!['x-depth','x-cinema'].includes(x.id)||(ownership.fog==='m37'&&ownership.volume==='m37'&&ownership.reflection==='m37'&&ownership.legacyVolume==='disabled'&&yes(gates,'volumeAccepted')&&['fog','volume','reflection'].every(k=>verified(capabilities,k))))){
  Object.assign(q,{shadowMap:x.shadowMap,shadowSpanM:x.shadowSpanM,localLights:x.localLights,localShadowLights:x.localShadowLights});
  profile=x.id;renderScale=x.renderScale;
 }
 // A claimed capability alone is insufficient: actual renderer path and exclusive ownership are required.
 const own=(k)=>ownership[k]==='m37'&&verified(capabilities,k);
 const effects={
  fog:ownership.fog==='m37'&&verified(capabilities,'fog')?'analytic':'existing',
  shadow:own('shadow')?'m37':'existing',fixtures:own('fixtures')?'m37':'existing',
  wet:own('wet')?(verified(capabilities,'dielectricCoat')?'coat':'roughness'):'existing',
  foliage:own('foliage')?'m37':'existing',actor:own('actor')?'m37':'existing',
  contact:own('contact')&&ownership.nativeContact==='disabled'?'m37':'existing',
  reflection:own('reflection')?(verified(capabilities,'screenSpaceReflections')?'local-with-environment-fallback':'environment'):'existing',
  bloom:own('bloom')?(q.bloom?'m37':'off'):'existing'
 };
 let volume={steps:0,maxDistance:0,scale:0};
 const volumeAllowed=own('volume')&&ownership.fog==='m37'&&effects.fog==='analytic'&&ownership.legacyVolume==='disabled'&&verified(capabilities,'volumetricFog')&&yes(gates,'volumeAccepted');
 if(volumeAllowed&&(base==='ultra'||(base==='high'&&yes(gates,'highVolumeAccepted')))){
  const experimental=profile==='x-depth'||profile==='x-cinema';
  volume={...volumeProfiles[experimental?'experimental':base]};
  effects.fog='single-volume'; // mutually exclusive with analytic fog
 }
 if(effects.shadow==='m37'&&!verified(capabilities,'shadow2048')&&q.shadowMap>=2048){q.shadowMap=verified(capabilities,'shadow1024')?1024:0;q.shadowSpanM=q.shadowMap?Math.min(q.shadowSpanM,48):0;}
 if(effects.shadow==='m37'&&q.shadowMap===1024&&!verified(capabilities,'shadow1024')){q.shadowMap=0;q.shadowSpanM=0;}
 if(effects.fixtures==='m37'&&!verified(capabilities,'localShadow2'))q.localShadowLights=Math.min(q.localShadowLights,1);
 if(effects.fixtures==='m37'&&!verified(capabilities,'localShadow1'))q.localShadowLights=0;
 if(effects.fixtures==='m37'&&!verified(capabilities,'localLights')){q.localLights=0;q.localShadowLights=0;}
 return constrainLightingPlan({active:true,tier:base,profile,quality:q,effects,volume,renderScale},level,capabilities);
}
/** One logical instance per view. Effects only described, never installed. */
export class LightingFrameCoordinator{
 constructor(){this.pool=new TemporalFixturePool();this.continuity=new LightingQualityContinuity();this.shadow='none';this.wasActive=false;this.lastProfile=null;}
 reset(){this.pool.reset();this.continuity.reset();this.shadow='none';this.wasActive=false;this.lastProfile=null;}
 step(spec,frontier,context,input){
  const plan=resolveLightingPlan(spec,frontier,context);
  if(plan.active&&context?.frontierDecision?.action==='restore-validated-baseline'&&this.lastProfile?.startsWith('x-')){this.reset();return {plan:{...plan,active:false,reason:'frontier-restore',restoreValidatedBaseline:true},commands:null};}
  if(!plan.active||!input||!valid3(input.viewer)||!valid3(input.anchor)){
   const restore=this.wasActive||plan.restoreValidatedBaseline===true;
   this.reset();
   return {plan:{...plan,active:false,reason:plan.active?'invalid-frame-input':plan.reason,restoreValidatedBaseline:restore},commands:null};
  }
  // Host preflights a proposed plan before committing it; never compile here.
  // On an unprepared committed plan, request independently validated safe baseline.
  if(context.requirePreparedResources===true||context.resourceScope!=null){
   const readiness=resourceAdmission(plan,context.resourceScope,context.resourceReceipts);
   if(!readiness.ready){this.reset();return {plan:{...plan,active:false,reason:readiness.reason,restoreValidatedBaseline:true},commands:null,resourceReadiness:readiness};}
  }
  // Preserve retained logical slots across tier/profile changes. Hard caps still apply in pool.step.
  if(!this.wasActive||input.reset===true)this.reset();
  this.wasActive=true;this.lastProfile=plan.profile;
  const light=sampleLighting(spec,{...input,tier:plan.tier});light.quality={...plan.quality};
  const validView=valid3(input.viewer);
  let fixtures=null,shadow=null;
  if(plan.effects.fixtures==='m37'&&validView){fixtures=this.pool.step(spec,light,Array.isArray(input.fixtures)?input.fixtures:[],input.viewer,Math.max(0,Number.isFinite(input.dt)?input.dt:0));}
  else this.pool.reset();
  if(plan.effects.shadow==='m37'&&plan.quality.shadowMap>0&&plan.quality.shadowSpanM>0){
   this.shadow=chooseShadow(light,this.shadow,spec.limits.shadowSwitchHysteresis);
   const direction=this.shadow==='sun'?light.sunDirection:light.moonDirection;
   shadow={source:this.shadow,anchor:this.shadow!=='none'&&valid3(input.anchor)?snapDirectionalAnchor(input.anchor,direction,plan.quality.shadowSpanM,plan.quality.shadowMap):null};
  }else {this.shadow='none';if(plan.effects.shadow==='m37')shadow={source:'none',anchor:null};}
  const commands={light,fixtures,shadow,foliageDetail:plan.effects.foliage==='m37'?foliageDetail(input.distance,plan.tier):null,
   fog:plan.effects.fog==='analytic'?{kind:'analytic',extinction:light.extinction}:plan.effects.fog==='single-volume'?{kind:'single-volume',extinction:light.extinction,...plan.volume}:null};
  const continuity=this.continuity.step(plan,commands,{budget:context.lightingBudget,now:context.nowSeconds,dt:input.dt});
  commands.fixtures=continuity.fixtures;
  commands.qualityTransition={shadowHistoryReset:continuity.shadowHistoryReset,shadowResourceChanged:continuity.shadowResourceChanged,preparing:continuity.preparing,plannedFixtureCap:continuity.plannedFixtureCap,hardFixtureCap:continuity.hardFixtureCap};
  return {plan,commands};
 }
}

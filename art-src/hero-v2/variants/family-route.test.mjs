import {resolveFamilyVariant,legacyBodyFactors,neutralScalePlan,familyActivationAllowed} from './family-route.mjs';
function runChecks(resolveFamilyVariant,legacyBodyFactors,neutralScalePlan) {
 let n=0; const eq=(actual,expected)=>{n++;if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error(`check ${n}: ${JSON.stringify(actual)} != ${JSON.stringify(expected)}`)};
 const context=(scope,body,face)=>({scope,characterId:"hero",appearance:{v:1,body,face}});
 for(const scope of ["local","preview","remote"])for(let body=0;body<3;body++)for(let face=0;face<6;face++){
  const ctx=context(scope,body,face),key=body===2?"toddler":body===1?"child":face>=3?"adult-female":"adult-male"; const before=JSON.stringify(ctx);
  eq(resolveFamilyVariant("family",ctx),{key,name:`hero-g1-${key}`,rig:"mpfb-game-engine-53-v1",legacyRootFactor:[1,.78,.55][body]});
  eq(JSON.stringify(ctx),before);
  for(const flag of [null,"","hero-contract-dummy","hero-g1-adult-male","FAMILY"])eq(resolveFamilyVariant(flag,ctx),null);
 }
 for(const scope of ["local","preview","remote"]){
  for(const characterId of ["jacqueline","adam","npc",undefined])eq(resolveFamilyVariant("family",{...context(scope,0,0),characterId}),null);
  for(const a of [{v:2,body:0,face:0},{v:1,body:3,face:0},{v:1,body:0,face:6},{v:1,body:1.5,face:0},{v:1,body:0,face:"3"},null])eq(resolveFamilyVariant("family",{scope,characterId:"hero",appearance:a,legacyLook:{gender:"male"}}),null);
  eq(resolveFamilyVariant("family",{scope,characterId:"hero",legacyLook:{gender:"female"}})?.key??null,scope==="local"?"adult-female":null);
 }
 for(const gender of ["male","female"])for(const body of [0,1,2]){
  const f=legacyBodyFactors({gender,height:body===0?.5:body===1?.15:0,build:body===0?.5:.3}), s=[1,.78,.55][body],root=[s,s,s];
  eq(neutralScalePlan(root,f,s,f),{root,body:[1/s,1/s,1/s],restoreRoot:root,restoreBody:f});
  eq(neutralScalePlan([s,s*.9,s],f,s,f),null);
  eq(neutralScalePlan(root,[f[0],f[1]*1.05,f[2]],s,f),null);
 }
 eq(legacyBodyFactors({gender:"unknown",height:.5,build:.5}),null);
 eq(legacyBodyFactors({gender:"male",height:NaN,build:.5}),null);
 eq(neutralScalePlan([1,1,1],[1,1,1],1,[1,NaN,1]),null);
 return n;
}
console.log('H14 family route:',runChecks(resolveFamilyVariant,legacyBodyFactors,neutralScalePlan),'checks passed');

function verifyScaleAndActivation(resolveFamilyVariant,legacyBodyFactors,neutralScalePlan,familyActivationAllowed,heights){
 let checks=0;
 const ok=(v)=>{checks++;if(!v)throw Error(`family scale check ${checks}`)};
 for(const [key,height] of Object.entries(heights)){
   const body=key==="child"?1:key==="toddler"?2:0,face=key==="adult-female"?3:0;
   const ctx={scope:"local",characterId:"hero",appearance:{v:1,body,face}};
   const route=resolveFamilyVariant("family",ctx),s=route.legacyRootFactor,root=[s,s,s];
   const f=legacyBodyFactors({gender:face>=3?"female":"male",height:body===0?.5:body===1?.15:0,build:body===0?.5:.3});
   const plan=neutralScalePlan(root,f,s,f);
   ok(route.key===key);
   ok(plan.root.every((x,i)=>x===root[i]));
   ok(plan.body.every((x,i)=>Math.abs(x*plan.root[i]-1)<1e-12));
   ok(Math.abs(height*plan.root[1]*plan.body[1]-height)<1e-12);
   ok(plan.restoreRoot.every((x,i)=>x===root[i])&&plan.restoreBody.every((x,i)=>x===f[i]));
   ok(root.every(x=>x===s)&&f.every((x,i)=>x===plan.restoreBody[i]));
   // The current legacy horse-lift formula consumes root scale. Keeping this
   // input does NOT prove contact with the new anatomical hip.
   const lift=(scale)=>Math.max(0,1.76*1.08+.02-1.42*scale);
   ok(lift(plan.root[1])===lift(root[1]));
 }
 for(const scope of ["local","remote","preview","npc"])for(const mounted of [false,true,undefined])for(const carried of [false,true,undefined])for(const animation of ["idle","ride_horse","walk",undefined])for(const poseReset of [true,false,undefined]){
    const expected=scope==="preview"||(["local","remote"].includes(scope)&&mounted===false&&carried===false&&animation==="idle"&&poseReset===true);
    ok(familyActivationAllowed(scope,{mounted,carried,animation,poseReset})===expected);
 }
 return checks;
}
console.log('H14 family scale and activation:',verifyScaleAndActivation(resolveFamilyVariant,legacyBodyFactors,neutralScalePlan,familyActivationAllowed,{"adult-male":1.7303999715844802,"adult-female":1.5897867822082095,"child":1.2426924631665481,"toddler":0.8277946038198767}),'checks passed');

import {resolveFamilyVariant,legacyBodyFactors,neutralScalePlan} from './family-route.mjs';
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
  eq(neutralScalePlan(root,f,s,f),{root:[1,1,1],body:[1,1,1],restoreRoot:root,restoreBody:f});
  eq(neutralScalePlan([s,s*.9,s],f,s,f),null);
  eq(neutralScalePlan(root,[f[0],f[1]*1.05,f[2]],s,f),null);
 }
 eq(legacyBodyFactors({gender:"unknown",height:.5,build:.5}),null);
 eq(legacyBodyFactors({gender:"male",height:NaN,build:.5}),null);
 eq(neutralScalePlan([1,1,1],[1,1,1],1,[1,NaN,1]),null);
 return n;
}
console.log('H14 family route:',runChecks(resolveFamilyVariant,legacyBodyFactors,neutralScalePlan),'checks passed');

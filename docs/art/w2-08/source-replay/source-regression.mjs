import './source-hooks.mjs';
import assert from 'node:assert/strict';
const {createHeroAdult,disposeRig}=await import('./client/src/actors/hero-adult.ts');
const {defaultHeroLook}=await import('./shared/hero-look.ts');
const {attachHeroArt,syncHeroArt,releaseHeroArt}=await import('./client/src/actors/hero-art-live.ts');
const {setArtLite}=await import('./client/src/actors/art-lite.ts');
const look=defaultHeroLook(), gates=[];
const modes=[[undefined,'off'],['','legacy'],['?world=2','legacy'],['?heroart=1','preview'],['?heroart=0','off'],['?heroart=','off'],['?heroart=10','off'],['?heroart=1&heroart=0','off'],['?heroart=1&heroart=1','off']];
for(const [search,mode] of modes){
 if(search===undefined)delete globalThis.location;else globalThis.location={search};
 setArtLite(false);let r=createHeroAdult(look);const base=[];r.root.traverse(o=>base.push([o,o.visible]));attachHeroArt(r,look);const a=r.root.userData.heroArt;
 assert.equal(!!a?.head,mode==='preview');assert.equal(!!a?.body,mode==='preview');assert.equal(!!a?.sec,mode!=='off');const sec=a?.sec,bag=r.root.getObjectByName('gear-bag');let max=0;
 for(let i=0;i<60;i++){r.root.position.x+=.04;r.root.rotation.y+=.02;setArtLite(i>=30);r.update(1/60);syncHeroArt(r,1/60);max=Math.max(max,Math.abs(bag.rotation.x),Math.abs(bag.rotation.z));}
 assert.equal(r.root.userData.heroArt?.sec,sec);assert.equal(max>0,mode!=='off');
 releaseHeroArt(r);assert.equal(r.root.userData.heroArt,undefined);let count=0;r.root.traverse(()=>count++);assert.equal(count,base.length);for(const [o,visible] of base)assert.equal(o.visible,visible);disposeRig(r);gates.push({search:search??'absent-location',mode,bagMax:max,cleanup:true});
}
globalThis.location={search:'?heroart=1'};
const sample=r=>{const fingers=['l','r'].flatMap(s=>r.root.getObjectByName('gear-glove-'+s).parent.getObjectByName('art-hero-hand').skeleton.bones.slice(1).flatMap(b=>[b.rotation.x,b.rotation.y,b.rotation.z]));let found=[];r.root.traverse(o=>{if(o.morphTargetDictionary?.artHemBend!==undefined)found.push(o)});assert.equal(found.length,1);const m=found[0],cloth=['artHemBend','artHemTwist','artHemSwing'].map(k=>m.morphTargetInfluences[m.morphTargetDictionary[k]]);const bag=r.root.getObjectByName('gear-bag').rotation;return [fingers,cloth,[bag.x,bag.z]]};
const scenarios=[['walk','axe',null,.03,.01],['run','hammer','lantern',.09,.05],['idle',null,'lantern',0,0],['crouch','pick',null,.01,-.03],['swing_axe','axe',null,0,.01],['craft','hammer','lantern',0,0],['walk',null,null,.04,-.04],['idle',null,null,0,0]];
const rows=[];let steps=0,switches=0;
for(const [name,delta] of [['default',{}],['female-vest',{gender:'female',top:'vest'}],['long',{top:'long'}]])for(const hz of [15,30,60]){
 const look={...defaultHeroLook(),...delta};setArtLite(false);const ref=attachHeroArt(createHeroAdult(look),look),rig=attachHeroArt(createHeroAdult(look),look);let lite=false;
 for(const [anim,right,left,velocity,turn] of scenarios){
  for(const r of [ref,rig]){r.setAnim(anim);r.holdTool(right);r.holdOffhand(left)}const max=[0,0,0];
  for(let i=0;i<24;i++){
   if([2,7,13,19].includes(i)){lite=!lite;switches++}const dt=1/hz;
   for(const [r,low] of [[ref,false],[rig,lite]]){setArtLite(low);r.root.position.z+=velocity*60*dt;r.root.rotation.y+=turn*60*dt;r.update(dt);syncHeroArt(r,dt);steps++}
   const a=sample(ref),b=sample(rig);assert.equal(a[0].length,90);assert.equal(b[0].length,90);assert.ok([...a.flat(),...b.flat()].every(Number.isFinite));for(let j=0;j<3;j++)max[j]=Math.max(max[j],...a[j].map((v,k)=>Math.abs(v-b[j][k])));assert.equal(rig.root.userData.heroArt.lite,lite);
  }
  assert.ok(max.every(v=>v<1e-6));rows.push({name,hz,anim,right,left,max});
 }
 releaseHeroArt(ref);releaseHeroArt(rig);disposeRig(ref);disposeRig(rig);
}
console.log(JSON.stringify({gates,steps,switches,cases:rows.length,max:[0,1,2].map(i=>Math.max(...rows.map(x=>x.max[i]))),rows},null,2));

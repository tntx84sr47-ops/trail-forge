import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {u as defaultLook} from './hero-look-9K5axeiv.js';
import {r as tier} from './art-lite-CQllkw0h.js';
const original=fs.readFileSync('hero-art-live-CtsxT6ax.js','utf8'),adultOriginal=fs.readFileSync('hero-adult-BPPk0xlL.js','utf8');
const replace=(s,a,b)=>{assert.equal(s.split(a).length,2,a);const n=s.replace(a,b);assert.equal(n.replace(b,a),s);return n;};
const adult=replace(adultOriginal,'let J=new a;J.position.set','let J=new a;J.name=`hero-tool-right`;J.position.set');
fs.writeFileSync('w208-combined-adult.mjs',adult);
let p=replace(original,'for(let n of l)n.update(e,a,t);','for(let j=0;j<l.length;j++)l[j].update(e,typeof a===`number`?a:a[j]??0,t);');
p=replace(p,'r&&(n.sec=new x({bag:r}));','r&&(n.sec=new x({bag:r}));n.gripL=e.root.getObjectByName(`offhand`),n.gripR=e.root.getObjectByName(`hero-tool-right`);');
p=replace(p,'n.body?.update(c,a,o,s/c,e.poser?.phase??0,0)','n.body?.update(c,a,o,s/c,e.poser?.phase??0,[n.gripL?.children.some(x=>x.name===`tool:lantern`)?0.6:n.gripL?.children.length?1:0,n.gripR?.children.some(x=>x.name===`tool:hammer`)?0.8:n.gripR?.children.length?1:0])');
p=replace(p,'side;update(e,t,n){','side;getGrip(){return this.grip}restoreGrip(e){this.grip=F(e)}update(e,t,n){');
p=replace(p,'m.update(e,t,n,r,i)},dispose(){','m.update(e,t,n,r,i)},getGripState(){return l.map(e=>e.getGrip())},restoreGripState(e){for(let j=0;j<l.length;j++)l[j].restoreGrip(e[j]??0)},getClothState(){return m.getState()},restoreClothState(e){m.restoreState(e)},dispose(){');
p=replace(p,'j=class{x=0;v=0;update','j=class{x=0;v=0;getState(){return [this.x,this.v]}restoreState(e){this.x=e[0];this.v=e[1]}update');
p=replace(p,'reset(){this.spring.reset();for(let e of[this.bend,this.twist,this.swing])','getState(){return this.spring.getState()}restoreState(e){this.spring.restoreState(e)}reset(){this.spring.reset();for(let e of[this.bend,this.twist,this.swing])');
const old='if(n.look&&n.lite!==_()){q(e),G(e,n.look);return}';
const bag='if(n.look&&n.lite!==_()){let p=n;q(e),G(e,p.look),n=e.root.userData.heroArt;if(!n)return;n.sec=p.sec??n.sec,n.bag=p.bag,n.px=p.px,n.pz=p.pz,n.speed=p.speed,n.yaw=p.yaw}';
const all='if(n.look&&n.lite!==_()){let p=n,grip=p.body?.getGripState(),cloth=p.body?.getClothState();q(e),G(e,p.look),n=e.root.userData.heroArt;if(!n)return;if(grip)n.body?.restoreGripState(grip);if(cloth)n.body?.restoreClothState(cloth);n.sec=p.sec??n.sec,n.bag=p.bag,n.px=p.px,n.pz=p.pz,n.speed=p.speed,n.yaw=p.yaw}';
const baseline=replace(p,old,bag),candidate=replace(p,old,all);
fs.writeFileSync('w208-combined-a.mjs',baseline);fs.writeFileSync('w208-combined-b.mjs',candidate);
const {t:create,n:dispose}=await import('./w208-combined-adult.mjs');
const sample=r=>{const fingers=['l','r'].flatMap(s=>r.root.getObjectByName('gear-glove-'+s).parent.getObjectByName('art-hero-hand').skeleton.bones.slice(1).flatMap(b=>[b.rotation.x,b.rotation.y,b.rotation.z]));let found=[];r.root.traverse(o=>{if(o.morphTargetDictionary?.artHemBend!==undefined)found.push(o)});assert.equal(found.length,1);const m=found[0],cloth=['artHemBend','artHemTwist','artHemSwing'].map(k=>m.morphTargetInfluences[m.morphTargetDictionary[k]]);const bag=r.root.getObjectByName('gear-bag').rotation;return [fingers,cloth,[bag.x,bag.z]]};
const scenarios=[['walk','axe',null,.03,.01],['run','hammer','lantern',.09,.05],['idle',null,'lantern',0,0],['crouch','pick',null,.01,-.03],['swing_axe','axe',null,0,.01],['craft','hammer','lantern',0,0],['walk',null,null,.04,-.04],['idle',null,null,0,0]];
const rows=[];let steps=0,switches=0;
for(const [mode,mod] of [['bag-only',await import('./w208-combined-a.mjs')],['combined',await import('./w208-combined-b.mjs')]])for(const [name,delta] of [['default',{}],['female-vest',{gender:'female',top:'vest'}],['long',{top:'long'}]])for(const hz of [15,30,60]){
 const look={...defaultLook(),...delta};tier(false);const ref=mod.t(create(look),look),rig=mod.t(create(look),look);let lite=false;
 for(const [anim,right,left,velocity,turn] of scenarios){
  for(const r of [ref,rig]){r.setAnim(anim);r.holdTool(right);r.holdOffhand(left)}const max=[0,0,0];
  for(let i=0;i<24;i++){
   if([2,7,13,19].includes(i)){lite=!lite;switches++}const dt=1/hz;
   for(const [r,low] of [[ref,false],[rig,lite]]){tier(low);r.root.position.z+=velocity*60*dt;r.root.rotation.y+=turn*60*dt;r.update(dt);mod.r(r,dt);steps++}
   const a=sample(ref),b=sample(rig);assert.equal(a[0].length,90);assert.equal(b[0].length,90);assert.ok([...a.flat(),...b.flat()].every(Number.isFinite));for(let j=0;j<3;j++)max[j]=Math.max(max[j],...a[j].map((v,k)=>Math.abs(v-b[j][k])));assert.equal(rig.root.userData.heroArt.lite,lite);
  }
  rows.push({mode,name,hz,anim,right,left,max});
 }
 mod.n(ref);mod.n(rig);dispose(ref);dispose(rig);
}
const summary=Object.fromEntries(['bag-only','combined'].map(mode=>{const r=rows.filter(x=>x.mode===mode);return [mode,{cases:r.length,pass:r.filter(x=>x.max.every(v=>v<1e-6)).length,max:[0,1,2].map(i=>Math.max(...r.map(x=>x.max[i])))}]}));
assert.equal(summary.combined.pass,72);assert.equal(fs.readFileSync('hero-art-live-CtsxT6ax.js','utf8'),original);assert.equal(fs.readFileSync('hero-adult-BPPk0xlL.js','utf8'),adultOriginal);
console.log(JSON.stringify({steps,switches,summary,rows,hashes:[original,adultOriginal,baseline,candidate].map(s=>createHash('sha256').update(s).digest('hex'))},null,2));

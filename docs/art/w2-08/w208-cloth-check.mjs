import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {t as create,n as dispose} from './hero-adult-BPPk0xlL.js';
import {u as defaultLook} from './hero-look-9K5axeiv.js';
import {r as tier} from './art-lite-CQllkw0h.js';
const src=fs.readFileSync('hero-art-live-CtsxT6ax.js','utf8');
const replace=(s,a,b)=>{assert.equal(s.split(a).length,2,a);const v=s.replace(a,b);assert.equal(v.replace(b,a),s);return v;};
const old='if(n.look&&n.lite!==_()){q(e),G(e,n.look);return}';
const bag='if(n.look&&n.lite!==_()){let p=n;q(e),G(e,p.look),n=e.root.userData.heroArt;if(!n)return;n.sec=p.sec??n.sec,n.bag=p.bag,n.px=p.px,n.pz=p.pz,n.speed=p.speed,n.yaw=p.yaw}';
const a=replace(src,old,bag);
let b=replace(a,'j=class{x=0;v=0;update','j=class{x=0;v=0;getState(){return [this.x,this.v]}restoreState(e){this.x=e[0];this.v=e[1]}update');
b=replace(b,'reset(){this.spring.reset();for(let e of[this.bend,this.twist,this.swing])','getState(){return this.spring.getState()}restoreState(e){this.spring.restoreState(e)}reset(){this.spring.reset();for(let e of[this.bend,this.twist,this.swing])');
b=replace(b,'m.update(e,t,n,r,i)},dispose(){','m.update(e,t,n,r,i)},getClothState(){return m.getState()},restoreClothState(e){m.restoreState(e)},dispose(){');
b=replace(b,bag,'if(n.look&&n.lite!==_()){let p=n,cloth=p.body?.getClothState();q(e),G(e,p.look),n=e.root.userData.heroArt;if(!n)return;if(cloth)n.body?.restoreClothState(cloth);n.sec=p.sec??n.sec,n.bag=p.bag,n.px=p.px,n.pz=p.pz,n.speed=p.speed,n.yaw=p.yaw}');
fs.writeFileSync('w208-cloth-a.mjs',a);fs.writeFileSync('w208-cloth-b.mjs',b);
const modes=[['bag-only',await import('./w208-cloth-a.mjs')],['cloth-state',await import('./w208-cloth-b.mjs')]];
const sample=r=>{let found=[];r.root.traverse(o=>{if(o.morphTargetDictionary?.artHemBend!==undefined)found.push(o)});assert.equal(found.length,1);const m=found[0];return ['artHemBend','artHemTwist','artHemSwing'].map(k=>m.morphTargetInfluences[m.morphTargetDictionary[k]]);};
const rows=[];
for(const [mode,mod] of modes)for(const [lookName,delta] of [['default',{}],['female-vest',{gender:'female',top:'vest'}],['long',{top:'long'}]]){
 tier(false);const look={...defaultLook(),...delta},ref=mod.t(create(look),look),rig=mod.t(create(look),look);let lite=false;
 for(const [anim,velocity,turn] of [['walk',.03,.01],['run',.09,.05],['idle',0,0],['walk',.04,-.04],['idle',0,0],['run',.07,-.02]]){
  let max=0,by=[0,0,0];for(const r of [ref,rig])r.setAnim(anim);
  for(let i=0;i<48;i++){
   if([3,14,25,36].includes(i))lite=!lite;
   for(const [r,low] of [[ref,false],[rig,lite]]){tier(low);r.root.position.z+=velocity;r.root.rotation.y+=turn;r.update(1/60);mod.r(r,1/60);}
   const x=sample(ref),y=sample(rig);assert.ok([...x,...y].every(Number.isFinite));for(let j=0;j<3;j++)by[j]=Math.max(by[j],Math.abs(x[j]-y[j]));max=Math.max(max,...by);assert.equal(rig.root.userData.heroArt.lite,lite);
  }
  rows.push({mode,lookName,anim,velocity,turn,max,by});
 }
 mod.n(ref);mod.n(rig);dispose(ref);dispose(rig);
}
const summary=Object.fromEntries(modes.map(([mode])=>{const r=rows.filter(x=>x.mode===mode);return [mode,{cases:r.length,pass:r.filter(x=>x.max<1e-6).length,max:Math.max(...r.map(x=>x.max)),maxBy:[0,1,2].map(i=>Math.max(...r.map(x=>x.by[i])))}]}));
assert.equal(summary['cloth-state'].pass,18);assert.ok(summary['bag-only'].pass<18);assert.equal(fs.readFileSync('hero-art-live-CtsxT6ax.js','utf8'),src);console.log(JSON.stringify({summary,rows,sha256:[src,a,b].map(s=>createHash('sha256').update(s).digest('hex'))},null,2));

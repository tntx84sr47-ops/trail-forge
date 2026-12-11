import assert from 'node:assert/strict';
import {t as create,n as dispose} from './w208-adult-grip.mjs';
import {u as defaultLook} from './hero-look-9K5axeiv.js';
import {r as tier} from './art-lite-CQllkw0h.js';
const rows=[];
const cases=[['walk','axe',null],['run','hammer','lantern'],['idle',null,'lantern'],['crouch','pick',null],['swing_axe','axe',null],['craft','hammer','lantern'],['walk',null,null],['idle',null,null]];
const sample=r=>['l','r'].flatMap(s=>r.root.getObjectByName('gear-glove-'+s).parent.getObjectByName('art-hero-hand').skeleton.bones.slice(1).flatMap(b=>[b.rotation.x,b.rotation.y,b.rotation.z]));
for(const [mode,mod] of [['old',await import('./w208-grip-lod-a.mjs')],['candidate',await import('./w208-grip-lod-b.mjs')]])for(const [name,delta] of [['default',{}],['female-vest',{gender:'female',top:'vest'}],['long',{top:'long'}]]){
  const look={...defaultLook(),...delta};tier(false);const ref=mod.t(create(look),look), rig=mod.t(create(look),look);let t=0,lite=false;
  for(const [anim,right,left] of cases){
    for(const r of [ref,rig]){r.setAnim(anim);r.holdTool(right);r.holdOffhand(left);}
    let max=0,switchMax=0,bagMax=0;const dt=1/60;
    for(let i=0;i<48;i++){
      t++;const flip=[3,14,25,36].includes(i);if(flip)lite=!lite;
      for(const [r,low] of [[ref,false],[rig,lite]]){tier(low);if(anim!=='idle'){r.root.position.z+=.04;r.root.position.x+=.01;r.root.rotation.y+=.018;}r.update(dt);mod.r(r,dt);}
      const a=sample(ref),b=sample(rig);assert.equal(a.length,90);assert.equal(b.length,90);assert.ok(a.every(Number.isFinite)&&b.every(Number.isFinite));const d=Math.max(...a.map((v,j)=>Math.abs(v-b[j])));max=Math.max(max,d);if(flip)switchMax=Math.max(switchMax,d);
      const p=ref.root.getObjectByName('gear-bag').rotation,q=rig.root.getObjectByName('gear-bag').rotation;bagMax=Math.max(bagMax,Math.abs(p.x-q.x),Math.abs(p.z-q.z));
      assert.equal(rig.root.userData.heroArt.lite,lite);
    }
    rows.push({mode,name,anim,right,left,max,switchMax,bagMax});
  }
  mod.n(ref);mod.n(rig);dispose(ref);dispose(rig);
}
const summary=Object.fromEntries(['old','candidate'].map(mode=>{const a=rows.filter(r=>r.mode===mode);return [mode,{cases:a.length,withinTolerance:a.filter(r=>r.max<1e-6).length,max:Math.max(...a.map(r=>r.max)),bagMax:Math.max(...a.map(r=>r.bagMax))}]}));console.log(JSON.stringify({rows,summary},null,2));assert.equal(summary.candidate.withinTolerance,24);

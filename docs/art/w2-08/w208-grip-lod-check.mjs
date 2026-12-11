import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {t as create,n as dispose} from './w208-adult-grip.mjs';
import {u as defaultLook} from './hero-look-9K5axeiv.js';
import {r as tier} from './art-lite-CQllkw0h.js';
const src=fs.readFileSync('w208-art-grip-profile.mjs','utf8');
function replace(s,a,b){assert.equal(s.split(a).length,2,a);let n=s.replace(a,b);assert.equal(n.replace(b,a),s);return n;}
const old='if(n.look&&n.lite!==_()){q(e),G(e,n.look);return}';
const continuity='if(n.look&&n.lite!==_()){let p=n;q(e),G(e,p.look),n=e.root.userData.heroArt;if(!n)return;n.sec=p.sec??n.sec,n.bag=p.bag,n.px=p.px,n.pz=p.pz,n.speed=p.speed,n.yaw=p.yaw}';
const a=replace(src,old,continuity);
let b=replace(a,'side;update(e,t,n){','side;getGrip(){return this.grip}restoreGrip(e){this.grip=F(e)}update(e,t,n){');
b=replace(b,'for(let j=0;j<l.length;j++)l[j].update(e,typeof a===`number`?a:a[j]??0,t);m.update(e,t,n,r,i)},dispose(){','for(let j=0;j<l.length;j++)l[j].update(e,typeof a===`number`?a:a[j]??0,t);m.update(e,t,n,r,i)},getGripState(){return l.map(e=>e.getGrip())},restoreGripState(e){for(let j=0;j<l.length;j++)l[j].restoreGrip(e[j]??0)},dispose(){');
b=replace(b,continuity,'if(n.look&&n.lite!==_()){let p=n,grip=p.body?.getGripState();q(e),G(e,p.look),n=e.root.userData.heroArt;if(!n)return;if(grip)n.body?.restoreGripState(grip);n.sec=p.sec??n.sec,n.bag=p.bag,n.px=p.px,n.pz=p.pz,n.speed=p.speed,n.yaw=p.yaw}');
fs.writeFileSync('w208-grip-lod-a.mjs',a);fs.writeFileSync('w208-grip-lod-b.mjs',b);
const rows=[];
for(const [mode,mod] of [['continuity-only',await import('./w208-grip-lod-a.mjs')],['grip-state',await import('./w208-grip-lod-b.mjs')]])for(const [lookName,delta] of [['default',{}],['female-vest',{gender:'female',top:'vest'}],['long',{top:'long'}]])for(const [right,left] of [['hammer','lantern'],['axe',null]]){
 tier(false);let look={...defaultLook(),...delta},rig=mod.t(create(look),look);rig.holdTool(right);rig.holdOffhand(left);rig.setAnim('idle');
 const tick=()=>{rig.update(1/60);mod.r(rig,1/60)};
 const sample=()=>['l','r'].map(side=>rig.root.getObjectByName('gear-glove-'+side).parent.getObjectByName('art-hero-hand').skeleton.bones.slice(1).flatMap(b=>[b.rotation.x,b.rotation.y,b.rotation.z]));
 for(const lite of [true,false,true,false]){for(let i=0;i<120;i++)tick();const before=sample();tier(lite);tick();const after=sample();const errors=before.map((v,i)=>Math.max(...v.map((x,j)=>Math.abs(x-after[i][j]))));const max=Math.max(...errors);assert.equal(rig.root.userData.heroArt.lite,lite);if(mode==='continuity-only')assert.ok(max>.5);else assert.ok(max<1e-6);rows.push({mode,lookName,right,left,lite,errors,max});}
 mod.n(rig);dispose(rig);
}
assert.equal(rows.length,48);assert.equal(fs.readFileSync('w208-art-grip-profile.mjs','utf8'),src);
console.log(JSON.stringify({rows,summary:Object.fromEntries(['continuity-only','grip-state'].map(mode=>[mode,{cases:rows.filter(r=>r.mode===mode).length,min:Math.min(...rows.filter(r=>r.mode===mode).map(r=>r.max)),max:Math.max(...rows.filter(r=>r.mode===mode).map(r=>r.max))}])),hashes:[src,a,b].map(s=>createHash('sha256').update(s).digest('hex'))},null,2));

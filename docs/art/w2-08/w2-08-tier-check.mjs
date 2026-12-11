import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {t as create,n as dispose} from './hero-adult-BPPk0xlL.js';
import {u as defaultLook} from './hero-look-9K5axeiv.js';
import {r as tier} from './art-lite-CQllkw0h.js';
const path='./hero-art-live-CtsxT6ax.js', copy='./w2-08-hero-art-candidate.mjs';
const source=fs.readFileSync(path,'utf8');
const old='let n=e.root.userData.heroArt;if(!n||!(t>0))return;if(n.look&&n.lite!==_()){q(e),G(e,n.look);return}';
const next='let n=e.root.userData.heroArt;if(!n||!(t>0))return;if(n.look&&n.lite!==_()){let p=n;q(e),G(e,p.look),n=e.root.userData.heroArt;if(!n)return;n.sec=p.sec??n.sec,n.bag=p.bag,n.px=p.px,n.pz=p.pz,n.speed=p.speed,n.yaw=p.yaw}';
assert.equal(source.split(old).length,2);const candidate=source.replace(old,next);assert.equal(candidate.replace(next,old),source);fs.writeFileSync(copy,candidate);
const hash=s=>createHash('sha256').update(s).digest('hex');
const looks=[['default',{}],['long',{top:'long',bottom:'cargo'}],['female',{gender:'female',hairStyle:'long',top:'vest',bottom:'shorts',shoes:'sneakers'}]];
const rows=[];
for(const [mode,mod] of [['baseline',await import(path)],['candidate',await import(copy)]]){
 for(const [name,delta] of looks){
  tier(false);const look={...defaultLook(),...delta};const h=mod.t(create(look),look);const root=h.root, initial=root.userData.heroArt, bag=root.getObjectByName('gear-bag');assert.ok(initial.body&&initial.head&&initial.sec&&bag);const rest=[bag.rotation.x,bag.rotation.z];const flips=[];
  const run=(motion)=>{for(let i=0;i<(motion?60:600);i++){if(motion){root.position.z+=.08;root.rotation.y+=.045}h.setAnim(motion?'run':'idle');h.update(1/60);mod.r(h,1/60)}};
  for(const lite of [true,false,true,false]){run(true);const tilted=[bag.rotation.x,bag.rotation.z];tier(lite);mod.r(h,1/60);const a=root.userData.heroArt;let arms=0,legs=0,head=0;root.traverse(o=>{if(o.name==='art-hero-weighted-arm')arms++;if(o.name==='art-hero-weighted-leg')legs++;if(o.name==='sculpted-face')head++});assert.deepEqual([arms,legs,head],[2,2,1]);assert.equal(a.lite,lite);assert.equal(root.getObjectByName('gear-bag'),bag);let sameSpring=a.sec===initial.sec;run(false);let idle=[bag.rotation.x,bag.rotation.z];let error=Math.hypot(idle[0]-rest[0],idle[1]-rest[1]);flips.push({lite,tilted,idle,error,sameSpring});}
  mod.n(h);dispose(h);rows.push({mode,name,flips});
 }
}
assert.equal(fs.readFileSync(path,'utf8'),source);
for(const row of rows)for(const f of row.flips){assert.equal(f.sameSpring,row.mode==='candidate');assert.ok(row.mode==='candidate'?f.error<1e-6:f.error>.1);}
console.log(JSON.stringify({originalSha256:hash(source),candidateSha256:hash(candidate),rows},null,2));

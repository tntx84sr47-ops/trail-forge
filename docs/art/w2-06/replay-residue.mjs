import assert from 'node:assert/strict';
import {t as adult} from './w206-hero.js';
import {C as girl,b as child} from './w206-fauna.js';
import {t as adult1} from './w206-gesture-hero.js';
import {C as girl1,b as child1} from './w206-gesture-fauna.js';
import {t as adult2} from './w206-residue-hero.js';
import {C as girl2,b as child2} from './w206-residue-fauna.js';
import {u as look} from './hero-look-9K5axeiv.js';
import * as base from './w206-gaze.ts';
import * as prior from './w206-gesture.ts';
import * as fixed from './w206-residue.ts';
const factories=[[adult,girl,child],[adult1,girl1,child1],[adult2,girl2,child2]],apis=[base,prior,fixed];
const roles=['hero','jacqueline','adam'],labels=['Папа','Жаклин','Адам'];
const arms=['sRx','sRy','sRz','eRx'];const other=(pose)=>Object.keys(pose).filter(k=>!arms.includes(k));
const diff=(a,b,keys)=>Math.max(...keys.map(k=>Math.abs(a[k]-b[k])));let updates=0,rng=0;
Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
const rows=[];const place=[[-1.3,0,0],[1.3,0,0],[0,0,1.5]];
function make(v){return factories.map(fs=>{rng=123456;return fs.map((f,k)=>{const r=k?f():f({...look(),gender:v===1?'female':'male',height:v===2?.9:.5});r.root.position.set(...place[k]);r.root.rotation.y=k===0?1:k===1?-1:Math.PI;return r;});});}
function step(rs,dt){for(const rigs of rs)for(const r of rigs){r.update(dt);r.root.updateMatrixWorld(true);updates++;assert.ok(Object.values(r.poser.cur).every(Number.isFinite));}}
function cast(rs,busy=-1){apis.forEach((api,i)=>api.setCinematicCast(rs[i].map((r,k)=>({key:roles[k],root:r.root,x:place[k][0],z:place[k][2],handsFree:k!==busy}))));}
for(const v of [0,1,2])for(const hz of [30,60,120]){
 const dt=1/hz;
 for(const who of [0,1,2])for(const name of ['take axe','offhand lantern','carry','craft','skip','cast lost']){
  const rs=make(v);
  for(const rigs of rs)for(const r of rigs){r.setAnim('idle');r.setCarried(false);r.holdTool(null);r.holdOffhand?.(null);}
  for(let i=0;i<hz;i++)step(rs,dt);
  const tr=apis.map(api=>api.beginCinematicPerformance('pro_arrive'));cast(rs);let activeDelta=0,preDiff=0;
  for(let i=0;i<hz*2;i++){tr.forEach(t=>t.frame(who,labels[who],i/hz,4));step(rs,dt);const p=rs.map(r=>r[who].poser.cur);activeDelta=diff(p[0],p[1],arms);preDiff=diff(p[1],p[2],Object.keys(p[1]));if(activeDelta>.1&&preDiff<1e-7)break;}
  assert.ok(activeDelta>.1,'active gesture');assert.ok(preDiff<1e-7,'pre transition parity '+JSON.stringify({v,hz,who,name,preDiff,pose:rs.map(r=>r[who].poser.cur)}));
  if(name==='skip')tr.forEach(t=>t.finish());else if(name==='cast lost')apis.forEach(api=>api.setCinematicCast([]));else {for(const rigs of rs){const r=rigs[who];if(name==='take axe')r.holdTool('axe');if(name==='offhand lantern')r.holdOffhand?.('lantern');if(name==='carry')r.setCarried(true);if(name==='craft')r.setAnim('craft');}if(name==='take axe'||name==='offhand lantern')cast(rs,who);}
  let priorFirst=0,fixedFirst=0,peakFixed=0,peakOther=0;
  for(let i=0;i<Math.ceil(.5*hz);i++){step(rs,dt);const p=rs.map(r=>r[who].poser.cur);let a=diff(p[0],p[1],arms),b=diff(p[0],p[2],arms);if(i===0){priorFirst=a;fixedFirst=b;}peakFixed=Math.max(peakFixed,b);peakOther=Math.max(peakOther,diff(p[1],p[2],other(p[1])));}
  assert.ok(priorFirst>.01,'old residual');assert.ok(peakFixed<1e-7,'fixed residual '+JSON.stringify({v,hz,who,name,peakFixed}));assert.ok(peakOther<1e-7,'other channels');tr.forEach(t=>t.finish());for(let i=0;i<hz;i++)step(rs,dt);
  rows.push({v,hz,who:roles[who],name,activeDelta,preDiff,priorFirst,fixedFirst,peakFixed,peakOther});
 }
}
console.log(JSON.stringify({updates,rows,summary:{cases:rows.length,oldMax:Math.max(...rows.map(r=>r.priorFirst)),newMax:Math.max(...rows.map(r=>r.fixedFirst)),maxPost:Math.max(...rows.map(r=>r.peakFixed)),maxOther:Math.max(...rows.map(r=>r.peakOther))}},null,2));

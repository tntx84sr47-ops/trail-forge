import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {t as adult} from './w206-residue-hero.js';
import {C as girl,b as child} from './w206-residue-fauna.js';
import {t as adult2} from './w206-continuity-hero.js';
import {C as girl2,b as child2} from './w206-continuity-fauna.js';
import {u as look} from './hero-look-9K5axeiv.js';
import * as before from './w206-residue.ts';
import * as after from './w206-continuity.ts';
const roles=['hero','jacqueline','adam'],labels={'Папа':'hero','Жаклин':'jacqueline','Адам':'adam'};
const ids=['pro_arrive','pro_mist','crossroads_lantern_framed','ch1_marta_meet','ch1_night','ch2_lantern_bottom','lake_lantern_framed'];
const scenes=Object.fromEntries(ids.map(id=>[id,JSON.parse(readFileSync(new URL('w206-review-scenes/'+id+'.json',import.meta.url),'utf8'))]));
const links={pro_arrive:[0],crossroads_lantern_framed:[3],ch2_lantern_bottom:[1,2]};
let rng=0,updates=0;Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
const p={hero:[-1.3,0,0],jacqueline:[1.3,0,0],adam:[0,0,1.5]};
const yaw=(a,b)=>Math.atan2(p[b][0]-p[a][0],p[b][2]-p[a][2]);
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
function make(fs,v){rng=123456;return Object.fromEntries(roles.map((key,i)=>{const r=i?fs[i]():fs[i]({...look(),gender:v===1?'female':'male',height:v===2?.9:.5});r.root.position.set(...p[key]);r.root.rotation.y=key==='hero'?yaw(key,'jacqueline')+.55:key==='jacqueline'?yaw(key,'hero')-.55:0;r.setAnim('idle');r.holdTool(null);r.setCarried(false);return[key,r];}));}
const update=(rs,dt)=>{for(const r of Object.values(rs)){r.update(dt);r.root.updateMatrixWorld(true);updates++;assert.ok(Object.values(r.poser.cur).every(Number.isFinite));}};
const cast=(api,rs)=>api.setCinematicCast(roles.map(key=>({key,root:rs[key].root,x:p[key][0],z:p[key][2],handsFree:true})));
function err(r,key,target){const m=r.poser.j.head.matrixWorld.elements;return Math.abs(wrap(Math.atan2(m[8],m[10])-yaw(key,target)));}
const rows=[];
for(const v of [0,1,2])for(const hz of [30,60,120])for(const [id,indices] of Object.entries(links))for(const i of indices){
 const s=scenes[id],left=s.lines[i],right=s.lines[i+1],dt=1/hz;
 const a=make([adult,girl,child],v),b=make([adult2,girl2,child2],v);
 for(let j=0;j<hz;j++){update(a,dt);update(b,dt);}
 const ta=before.beginCinematicPerformance(id),tb=after.beginCinematicPerformance(id);cast(before,a);cast(after,b);
 let n=0,oldErr=0,newErr=0,oldGapPeak=0,newGapPeak=0,maxOther=0,unrelated=0;
 const start=left.end-.9,stop=right.at+.8;
 for(let j=0;j<=Math.ceil((stop-start)*hz);j++){
  const t=start+j*dt,k=s.lines.findIndex(l=>t>=l.at&&t<l.end),line=s.lines[k];
  const args=[k,line?.speaker,line?t-line.at:0,line?line.end-line.at:0];ta.frame(...args);tb.frame(...args,{lines:s.lines,time:t});update(a,dt);update(b,dt);
  for(const key of roles){const x=a[key].poser.cur,y=b[key].poser.cur;for(const field of Object.keys(x))if(field!=='headRY')maxOther=Math.max(maxOther,Math.abs(x[field]-y[field]));if(key==='adam')unrelated=Math.max(unrelated,...Object.keys(x).map(field=>Math.abs(x[field]-y[field])));}
  if(t>=left.end&&t<right.at){for(const key of ['hero','jacqueline']){const target=key==='hero'?'jacqueline':'hero',o=err(a[key],key,target),q=err(b[key],key,target);oldErr+=o;newErr+=q;oldGapPeak=Math.max(oldGapPeak,o);newGapPeak=Math.max(newGapPeak,q);n++;}}
 }
 assert.ok(n>0&&newErr<oldErr,'continuity');assert.ok(maxOther<1e-9&&unrelated<1e-9,'other channels');
 ta.finish();tb.finish();for(let j=0;j<hz;j++){update(a,dt);update(b,dt);}const restore=Math.max(...roles.map(key=>Math.abs(a[key].poser.cur.headRY-b[key].poser.cur.headRY)));assert.ok(restore<1e-6,'restore');
 rows.push({v,hz,id,line:i,gap:right.at-left.end,n,oldMeanDeg:oldErr/n*180/Math.PI,newMeanDeg:newErr/n*180/Math.PI,oldPeakDeg:oldGapPeak*180/Math.PI,newPeakDeg:newGapPeak*180/Math.PI,maxOther,unrelated,restore});
}
// Direct helper checks: exact cast, real timing, no extra head/arm changes in gaps.
const roots=Object.fromEntries(roles.map(k=>[k,{}]));const base=()=>({headRX:0,headRY:0,torsoRX:0,torsoRY:0,torsoRZ:0,sRx:0,sRy:0,sRz:0,eRx:0});
const supply=(skip=[])=>after.setCinematicCast(roles.filter(k=>!skip.includes(k)).map(key=>({key,root:roots[key],x:p[key][0],z:p[key][2],handsFree:true})));
const probe=(key,anim='idle',blocked=false,root=roots[key])=>{const q=base();after.applyCinematicAccent(q,key,anim,blocked,root,yaw(key,key==='hero'?'jacqueline':'hero')+.55);return q;};
let guards=[];function check(name,fn){fn();guards.push(name);}
for(const id of ids){const s=scenes[id];for(let i=0;i<s.lines.length-1;i++){const t=(s.lines[i].end+s.lines[i+1].at)/2,linked=!!links[id]?.includes(i);check(`${id} gap ${i}`,()=>{const tr=after.beginCinematicPerformance(id);supply();tr.frame(-1,undefined,0,0,{lines:s.lines,time:t});for(const key of roles){const q=probe(key);assert.equal(Math.abs(q.headRY)>1e-6,linked&&key!=='adam');assert.ok(Object.keys(q).filter(k=>k!=='headRY').every(k=>q[k]===0));}tr.finish();});}}
const s=scenes.pro_arrive,t=6.2;
for(const [name,opts] of [['reduced',{reduced:true}],['disabled',{disabled:true}],['missing partner',{skip:['jacqueline']}],['wrong root',{root:{}}],['walk',{anim:'walk'}],['blocked',{blocked:true}],['wrong speaker',{lines:s.lines.map((l,i)=>i===1?{...l,speaker:'Марта'}:l)}],['long gap',{lines:s.lines.map((l,i)=>i===1?{...l,at:7}:l)}],['nonfinite',{time:NaN}]])check(name,()=>{const tr=after.beginCinematicPerformance(s.id,opts.reduced,!opts.disabled);supply(opts.skip);tr?.frame(-1,undefined,0,0,{lines:opts.lines??s.lines,time:opts.time??t});assert.deepEqual(probe('hero',opts.anim,opts.blocked,opts.root??roots.hero),base());tr?.finish();});
check('stale generation',()=>{const a=after.beginCinematicPerformance(s.id),b=after.beginCinematicPerformance('pro_mist');supply();a.frame(-1,undefined,0,0,{lines:s.lines,time:t});a.finish();assert.deepEqual(probe('hero'),base());b.finish();});
check('finish',()=>{const a=after.beginCinematicPerformance(s.id);supply();a.frame(-1,undefined,0,0,{lines:s.lines,time:t});a.finish();assert.deepEqual(probe('hero'),base());});
const summary={cases:rows.length,guards:guards.length,updates,oldMeanDeg:rows.reduce((n,r)=>n+r.oldMeanDeg*r.n,0)/rows.reduce((n,r)=>n+r.n,0),newMeanDeg:rows.reduce((n,r)=>n+r.newMeanDeg*r.n,0)/rows.reduce((n,r)=>n+r.n,0),maxOther:Math.max(...rows.map(r=>r.maxOther)),maxUnrelated:Math.max(...rows.map(r=>r.unrelated)),maxRestore:Math.max(...rows.map(r=>r.restore))};console.log(JSON.stringify({summary,rows,guards},null,2));

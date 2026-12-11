import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {t as adult} from './w206-continuity-hero.js';
import {C as girl,b as child} from './w206-continuity-fauna.js';
import {t as adult2} from './w206-group-hero.js';
import {C as girl2,b as child2} from './w206-group-fauna.js';
import {u as look} from './hero-look-9K5axeiv.js';
import * as before from './w206-continuity.ts';
import * as after from './w206-group.ts';
const roles=['hero','jacqueline','adam'];
const ids=['pro_arrive','pro_mist','crossroads_lantern_framed','ch1_marta_meet','ch1_night','ch2_lantern_bottom','lake_lantern_framed'];
const scenes=Object.fromEntries(ids.map(id=>[id,JSON.parse(readFileSync(new URL('w206-review-scenes/'+id+'.json',import.meta.url),'utf8'))]));
const cues={pro_mist:[0,2],crossroads_lantern_framed:[0],ch2_lantern_bottom:[0],lake_lantern_framed:[0]};
const allowed=['headRX','torsoRX','torsoRZ'];
let rng=0,updates=0;Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
const p={hero:[-1.3,0,0],jacqueline:[1.3,0,0],adam:[0,0,1.5]};
function make(fs,v){rng=123456;return Object.fromEntries(roles.map((key,i)=>{const r=i?fs[i]():fs[i]({...look(),gender:v===1?'female':'male',height:v===2?.9:.5});r.root.position.set(...p[key]);r.root.rotation.y=key==='hero'?1:key==='jacqueline'?-1:Math.PI;r.setAnim('idle');r.holdTool(null);r.setCarried(false);return[key,r];}));}
const update=(rs,dt)=>{for(const r of Object.values(rs)){r.update(dt);r.root.updateMatrixWorld(true);updates++;assert.ok(Object.values(r.poser.cur).every(Number.isFinite));}};
const cast=(api,rs)=>api.setCinematicCast(roles.map(key=>({key,root:rs[key].root,x:p[key][0],z:p[key][2],handsFree:true})));
const max=(a,b,ks=Object.keys(a))=>Math.max(...ks.map(k=>Math.abs(a[k]-b[k])));
const rows=[];
for(const v of [0,1,2])for(const hz of [30,60,120])for(const [id,indices] of Object.entries(cues))for(const index of indices){
 const s=scenes[id],line=s.lines[index],dt=1/hz,dur=line.end-line.at;
 const a=make([adult,girl,child],v),b=make([adult2,girl2,child2],v);
 for(let j=0;j<hz;j++){update(a,dt);update(b,dt);}
 const ta=before.beginCinematicPerformance(id),tb=after.beginCinematicPerformance(id);cast(before,a);cast(after,b);
 const peak={hero:0,adam:0},onset={},maxSpeed={hero:0,adam:0};let prior={},other=0,speaker=0;
 for(let j=0;j<=Math.ceil(dur*hz);j++){
  const elapsed=Math.min(dur,j*dt),context={lines:s.lines,time:line.at+elapsed};
  ta.frame(index,line.speaker,elapsed,dur,context);tb.frame(index,line.speaker,elapsed,dur,context);update(a,dt);update(b,dt);
  for(const key of roles){const x=a[key].poser.cur,y=b[key].poser.cur;if(key==='jacqueline')speaker=Math.max(speaker,max(x,y));else{const delta=y.headRX-x.headRX;peak[key]=Math.max(peak[key],Math.abs(delta));if(Math.abs(delta)>.005&&onset[key]===undefined)onset[key]=elapsed;if(prior[key]!==undefined)maxSpeed[key]=Math.max(maxSpeed[key],Math.abs(delta-prior[key])/dt);prior[key]=delta;other=Math.max(other,max(x,y,Object.keys(x).filter(k=>!allowed.includes(k))));}}
 }
 assert.ok(peak.hero>.04&&peak.adam>.04&&onset.adam>onset.hero,'reaction '+JSON.stringify({id,index,v,hz,peak,onset}));assert.ok(other<1e-9&&speaker<1e-9,'unchanged channels');
 ta.finish();tb.finish();for(let j=0;j<hz;j++){update(a,dt);update(b,dt);}const restore=Math.max(...roles.map(k=>max(a[k].poser.cur,b[k].poser.cur)));assert.ok(restore<1e-6,'restore');
 rows.push({v,hz,id,index,peak,onset,maxSpeed,other,speaker,restore});
}
// Exact helper A/B: all nonselected lines and all subtitle gaps retain prior targets.
const roots=Object.fromEntries(roles.map(k=>[k,{}]));const pose=()=>({headRX:.1,headRY:.04,torsoRX:.02,torsoRY:0,torsoRZ:.01,sRx:-.4,sRy:.01,sRz:.1,eRx:-.2});
const supply=(api,opts={})=>api.setCinematicCast(roles.filter(k=>!opts.skip?.includes(k)).map(key=>({key,root:roots[key],x:opts.far===key?20:opts.close===key?p.jacqueline[0]:p[key][0],z:opts.close===key?p.jacqueline[2]:p[key][2],handsFree:true})).concat(opts.duplicate?[{key:'jacqueline',root:{},x:0,z:0,handsFree:true}]:[]));
const probe=(api,key,opts={})=>{const q=pose();api.applyCinematicAccent(q,key,opts.anim??'idle',opts.blocked??false,opts.root??roots[key],0);return q;};
const guards=[];function check(name,fn){fn();guards.push(name);}
for(const id of ids){const s=scenes[id];for(let i=0;i<s.lines.length;i++){const l=s.lines[i];if(!cues[id]?.includes(i))check(`${id} noncue ${i}`,()=>{const a=before.beginCinematicPerformance(id),b=after.beginCinematicPerformance(id);supply(before);supply(after);a.frame(i,l.speaker,1,l.end-l.at,{lines:s.lines,time:l.at+1});b.frame(i,l.speaker,1,l.end-l.at,{lines:s.lines,time:l.at+1});for(const k of roles)assert.deepEqual(probe(before,k),probe(after,k));a.finish();b.finish();});if(i+1<s.lines.length)check(`${id} gap ${i}`,()=>{const a=before.beginCinematicPerformance(id),b=after.beginCinematicPerformance(id);supply(before);supply(after);const context={lines:s.lines,time:(l.end+s.lines[i+1].at)/2};a.frame(-1,undefined,0,0,context);b.frame(-1,undefined,0,0,context);for(const k of roles)assert.deepEqual(probe(before,k),probe(after,k));a.finish();b.finish();});}}
const s=scenes.pro_mist,l=s.lines[0];
for(const [name,opts] of [['reduced',{reduced:true}],['disabled',{disabled:true}],['absent speaker',{skip:['jacqueline']}],['duplicate speaker',{duplicate:true}],['absent actor',{skip:['hero']}],['wrong root',{root:{}}],['too far',{far:'hero'}],['too close',{close:'hero'}],['walk',{anim:'walk'}],['talk',{anim:'talk'}],['craft',{anim:'craft'}],['blocked',{blocked:true}],['wrong speaker',{speaker:'Марта'}],['nonfinite elapsed',{elapsed:NaN}],['outside line',{elapsed:8}],['before onset',{elapsed:.05}],['after reaction',{elapsed:3}],['short line',{duration:.3,elapsed:.2}]])check(name,()=>{const t=after.beginCinematicPerformance(s.id,opts.reduced,!opts.disabled);supply(after,opts);t?.frame(0,opts.speaker??l.speaker,opts.elapsed??1,opts.duration??l.end-l.at);assert.deepEqual(probe(after,'hero',opts),pose());t?.finish();});
check('finish',()=>{const t=after.beginCinematicPerformance(s.id);supply(after);t.frame(0,l.speaker,1,l.end-l.at);assert.notDeepEqual(probe(after,'hero'),pose());t.finish();assert.deepEqual(probe(after,'hero'),pose());});
check('stale generation',()=>{const a=after.beginCinematicPerformance(s.id),b=after.beginCinematicPerformance('pro_arrive');supply(after);a.frame(0,l.speaker,1,l.end-l.at);a.finish();assert.deepEqual(probe(after,'hero'),pose());b.finish();});
const summary={cases:rows.length,guards:guards.length,updates,heroPeakRange:[Math.min(...rows.map(r=>r.peak.hero)),Math.max(...rows.map(r=>r.peak.hero))],adamPeakRange:[Math.min(...rows.map(r=>r.peak.adam)),Math.max(...rows.map(r=>r.peak.adam))],delayRange:[Math.min(...rows.map(r=>r.onset.adam-r.onset.hero)),Math.max(...rows.map(r=>r.onset.adam-r.onset.hero))],maxOther:Math.max(...rows.map(r=>r.other)),maxSpeaker:Math.max(...rows.map(r=>r.speaker)),maxRestore:Math.max(...rows.map(r=>r.restore))};console.log(JSON.stringify({summary,rows,guards},null,2));

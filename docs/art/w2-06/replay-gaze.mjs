import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {t as adult} from './hero-adult-BPPk0xlL.js';
import {C as girl,b as child} from './fauna-chCLPi7Y.js';
import {t as adult2} from './w206-hero.js';
import {C as girl2,b as child2} from './w206-fauna.js';
import {u as look} from './hero-look-9K5axeiv.js';
import {beginCinematicPerformance,setCinematicCast,cinematicOwnsSpeech} from './w206-gaze.ts';
const roles=['hero','jacqueline','adam'];
const ids=['pro_arrive','pro_mist','crossroads_lantern_framed','ch1_marta_meet','ch1_night','ch2_lantern_bottom','lake_lantern_framed'];
const labels={'Папа':'hero','Жаклин':'jacqueline','Адам':'adam'};
const partners=[['jacqueline','hero','hero',null],[null,'jacqueline',null,'hero'],[null,'jacqueline',null,'hero','jacqueline'],[null,null,null],[null,null,'jacqueline'],[null,'jacqueline','hero','jacqueline'],[null,null,null,null]];
const pos={hero:[-1.3,0,0],jacqueline:[1.3,0,0],adam:[0,0,1.5]};
let seed=1234567;const random0=Math.random;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function factory(f,i){seed=1234567;return Object.fromEntries(roles.map((r,k)=>[r,k===0?f[0]({...look(),gender:i===1?'female':'male',height:i===2?.9:.5}):f[k]() ]));}
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const yawTo=(a,b)=>Math.atan2(pos[b][0]-pos[a][0],pos[b][2]-pos[a][2]);
const angle=(rig,target)=>{const head=rig.poser.j.head;rig.root.updateMatrixWorld(true);const m=head.matrixWorld.elements;return Math.abs(wrap(Math.atan2(m[8],m[10])-yawTo(rig.poser.opts.speakKey,target)));};
const compare=(a,b)=>Math.max(...Object.keys(a).map(k=>Math.abs(a[k]-b[k])));
let updates=0;const result={pairs:[],guards:[],updates:0};
const dt=1/60;
function snap(r){return {...r.poser.cur};}
function update(rs){for(const r of Object.values(rs)){r.update(dt);r.root.updateMatrixWorld(true);updates++;for(const v of Object.values(r.poser.cur))assert.ok(Number.isFinite(v));}}
function setup(rs,who,partner,mode='normal'){for(const key of roles){const r=rs[key];r.root.position.set(...pos[key]);r.root.rotation.y=who&&partner&&key===who?yawTo(key,partner)+.55:who&&partner&&key===partner?yawTo(key,who)-.55:.2;r.setAnim('idle');r.setCarried(false);if(mode==='behind'&&key===partner)r.root.rotation.y=yawTo(key,who)+Math.PI;if(mode==='carried'&&key==='adam')r.setCarried(true);}}
function cast(rs,exclude=[],duplicate=false){let arr=roles.filter(k=>!exclude.includes(k)).map(key=>({key,root:rs[key].root,x:pos[key][0],z:pos[key][2]}));if(duplicate)arr.push({...arr[0],root:{}});setCinematicCast(arr);}
for(let variant=0;variant<3;variant++){
 const a=factory([adult,girl,child],variant),b=factory([adult2,girl2,child2],variant);
 for(let si=0;si<ids.length;si++){
  const id=ids[si],s=JSON.parse(readFileSync(new URL('w206-review-scenes/'+id+'.json',import.meta.url),'utf8'));
  for(let li=0;li<s.lines.length;li++){
   const line=s.lines[li],who=labels[line.speaker],partner=partners[si][li];
   setup(a,who,partner);setup(b,who,partner);for(let j=0;j<90;j++){update(a);update(b);}
   // paired actual compiled Poser target/smoothing: set one actual authored line in candidate
   const tr=beginCinematicPerformance(id);cast(b);let maxUnowned=0,maxOther=0;
   for(let j=0;j<90;j++){tr.frame(li,line.speaker,(line.end-line.at)/2,(line.end-line.at));update(a);update(b);
    for(const key of roles){const ca=snap(a[key]),cb=snap(b[key]);for(const k of Object.keys(ca))if(!['headRX','headRY','torsoRX','torsoRZ'].includes(k))maxOther=Math.max(maxOther,Math.abs(ca[k]-cb[k]));if(key!==who&&key!==partner)maxUnowned=Math.max(maxUnowned,compare(ca,cb));}}
   const angles=who&&partner?[who,partner].map((key,i)=>({key,baseline:angle(a[key],i?who:partner),candidate:angle(b[key],i?who:partner)})):[];
   // differences from previous runs should have decayed after 90 baseline frames; exact other local channels remain unchanged.
   assert.ok(maxOther<1e-8,`non-accent channels ${id} ${li} ${maxOther}`);assert.ok(maxUnowned<1e-8,`unowned ${id} ${li} ${maxUnowned}`);
   for(const g of angles)assert.ok(g.candidate<g.baseline,`gaze ${id} ${li} ${g.key}: ${g.baseline} ${g.candidate}`);
   result.pairs.push({variant,id,line:li,who:who??null,partner,angles,maxOther,maxUnowned});tr.finish();assert.equal(cinematicOwnsSpeech(),false);
  }
 }
}
// Fresh candidate rigs for identity/safety, including actual remote-lookalike sharing speakKey.
const a=factory([adult,girl,child],0),b=factory([adult2,girl2,child2],0);
// independent module persona seed counters match: both factories have created equal numbers of rigs.
function guard(name,{exclude=[],duplicate=false,mode='normal',anim='idle',reduced=false,disabled=false}={}){
 setup(a,'hero','jacqueline',mode);setup(b,'hero','jacqueline',mode);for(let j=0;j<90;j++){update(a);update(b);}const tr=beginCinematicPerformance('pro_arrive',reduced,!disabled);cast(b,exclude,duplicate);a.hero.setAnim(anim);b.hero.setAnim(anim);
 for(let j=0;j<90;j++){tr?.frame(0,'Папа',2.4,4.8);update(a);update(b);}
 const deltas=Object.fromEntries(roles.map(k=>[k,compare(snap(a[k]),snap(b[k]))]));const yawDelta=Math.abs(a.jacqueline.poser.cur.headRY-b.jacqueline.poser.cur.headRY);tr?.finish();result.guards.push({name,deltas,yawDelta});return {deltas,yawDelta};}
for(const [name,opts] of [['missing speaker',{exclude:['hero']}],['duplicate speaker',{duplicate:true}],['reduced',{reduced:true}],['disabled',{disabled:true}]]){const r=guard(name,opts);assert.ok(Math.max(...Object.values(r.deltas))<1e-8,name);}
assert.ok(guard('missing listener',{exclude:['jacqueline']}).deltas.jacqueline<1e-8);assert.ok(guard('behind listener',{mode:'behind'}).yawDelta<1e-8);
for(const anim of ['walk','run','fight','craft','swim','ride_horse','carry'])assert.ok(guard('blocked '+anim,{anim}).deltas.hero<1e-8,anim);
// Actual paired full remote rig, same family key but excluded by root identity.
seed=9876;const remoteA=adult(look());seed=9876;const remoteB=adult2(look());
for(const r of [remoteA,remoteB]){r.root.position.set(-1.3,0,0);r.root.rotation.y=.2;}
const tr=beginCinematicPerformance('pro_arrive');cast(b);let remoteDelta=0;
for(let j=0;j<90;j++){tr.frame(0,'Папа',2,5);update({remote:remoteA});update({remote:remoteB});remoteDelta=Math.max(remoteDelta,compare(snap(remoteA),snap(remoteB)));}
assert.ok(remoteDelta<1e-8,'remote full-rig pose unchanged');
const {applyCinematicAccent}=await import('./w206-gaze.ts');
const target={...remoteB.poser.tgt};const probe={...target};assert.equal(applyCinematicAccent(probe,'hero','idle',false,remoteB.root,.2),false);assert.deepEqual(probe,target);
const local={...target};assert.equal(applyCinematicAccent(local,'hero','idle',false,b.hero.root,.2),true);assert.ok(compare(local,target)>.01);
tr.finish();result.guards.push({name:'remote role not registered',rootIdentity:remoteB.root!==b.hero.root,delta:remoteDelta,localDelta:compare(local,target)});
// Actual carried toddler: speaker beat remains inert during carried animation even when the rig is registered.
setup(a,'adam','hero','carried');setup(b,'adam','hero','carried');for(let j=0;j<90;j++){update(a);update(b);}
const carried=beginCinematicPerformance('pro_arrive');cast(b);for(let j=0;j<90;j++){carried.frame(2,'Адам',.8,1.6);update(a);update(b);}
const carryDelta=compare(snap(a.adam),snap(b.adam));assert.ok(carryDelta<1e-8);carried.finish();result.guards.push({name:'carried toddler actual pose',delta:carryDelta});
Math.random=random0;result.updates=updates;console.log(JSON.stringify(result,null,2));

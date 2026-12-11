import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {t as adult} from './w206-hero.js';
import {C as girl,b as child} from './w206-fauna.js';
import {t as adult2} from './w206-gesture-hero.js';
import {C as girl2,b as child2} from './w206-gesture-fauna.js';
import {u as look} from './hero-look-9K5axeiv.js';
import * as before from './w206-gaze.ts';
import * as after from './w206-gesture.ts';
const roles=['hero','jacqueline','adam'], labels={'Папа':'hero','Жаклин':'jacqueline','Адам':'adam'};
const ids=['pro_arrive','pro_mist','crossroads_lantern_framed','ch1_marta_meet','ch1_night','ch2_lantern_bottom','lake_lantern_framed'];
const moves=[['welcome','wonder','joy','resolve'],['alert','reassure','joy','resolve'],['joy','joy','resolve','curious','reassure'],[null,null,'resolve'],[null,'resolve','joy'],['curious','reassure','wonder','resolve'],['wonder',null,'humble',null]];
const enabled=m=>m&&m!=='alert'&&m!=='humble';
let seed=123456;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function make(fs,i){seed=123456;return Object.fromEntries(roles.map((r,k)=>[r,k===0?fs[0]({...look(),gender:i===1?'female':'male',height:i===2?.9:.5}):fs[k]() ]));}
const place={hero:[-1.3,0,0],jacqueline:[1.3,0,0],adam:[0,0,1.5]};
const arm=['sRx','sRy','sRz','eRx'];
const max=(a,b,keys=Object.keys(a))=>Math.max(...keys.map(k=>Math.abs(a[k]-b[k])));
let updates=0;const receipt={cases:[],guards:[],updates:0};
const dt=1/60;
function advance(rs){for(const r of Object.values(rs)){r.update(dt);r.root.updateMatrixWorld(true);updates++;assert.ok(Object.values(r.poser.cur).every(Number.isFinite));}}
function setup(rs){for(const k of roles){const r=rs[k];r.root.position.set(...place[k]);r.root.rotation.y=k==='hero'?1:k==='jacqueline'?-1:Math.PI;r.setAnim('idle');r.setCarried(false);r.holdTool(null);r.holdOffhand?.(null);}}
function cast(api,rs,busy=[]){api.setCinematicCast(roles.map(key=>({key,root:rs[key].root,x:place[key][0],z:place[key][2],handsFree:!busy.includes(key)})));}
function point(r,side){const j=r.poser.j,el=j[side].elbow;return r.root.worldToLocal(el.localToWorld(el.position.clone().set(0,-.15,0)));}
const vdist=(a,b)=>a.distanceTo(b);
function run(a,b,id,index,line,{busy=[],reduced=false,anim='idle',carried=false,tool=null,offhand=false,guard=false}={}){
 setup(a);setup(b);const who=labels[line.speaker];if(who){for(const rs of [a,b]){rs[who].setAnim(anim);if(carried)rs[who].setCarried(true);if(tool)rs[who].holdTool(tool);if(offhand)rs[who].holdOffhand?.('lantern');}}
 for(let i=0;i<90;i++){advance(a);advance(b);}
 const ta=before.beginCinematicPerformance(id,reduced),tb=after.beginCinematicPerformance(id,reduced);cast(before,a,busy);cast(after,b,busy);
 let peakArm=0,peakOther=0,peakNonSpeaker=0,peakWrist=0,minWristSeparation=Infinity,peakSpeed=0,prev=null;
 const dur=line.end-line.at;
 for(let i=0;i<=Math.ceil(dur*60);i++){const t=Math.min(dur,i/60);ta.frame(index,line.speaker,t,dur);tb.frame(index,line.speaker,t,dur);advance(a);advance(b);for(const k of roles){const x=a[k].poser.cur,y=b[k].poser.cur;if(k===who){peakArm=Math.max(peakArm,max(x,y,arm));peakOther=Math.max(peakOther,max(x,y,Object.keys(x).filter(v=>!arm.includes(v))));const p=point(b[k],'armR'),q=point(a[k],'armR');peakWrist=Math.max(peakWrist,vdist(p,q));minWristSeparation=Math.min(minWristSeparation,vdist(p,point(b[k],'armL')));if(prev)peakSpeed=Math.max(peakSpeed,vdist(p,prev)/dt);prev=p;}else peakNonSpeaker=Math.max(peakNonSpeaker,max(x,y));}}
 ta.finish();tb.finish();for(let i=0;i<60;i++){advance(a);advance(b);}const restore=Math.max(...roles.map(k=>max(a[k].poser.cur,b[k].poser.cur)));
 assert.ok(peakOther<1e-8&&peakNonSpeaker<1e-8,'other channels');assert.ok(restore<1e-6,'restoration '+restore);if(guard)assert.ok(peakArm<1e-8,'guard '+peakArm);
 return {who:who??null,peakArm,peakOther,peakNonSpeaker,peakWrist,minWristSeparation:Number.isFinite(minWristSeparation)?minWristSeparation:null,peakSpeed,restore};
}
for(let variant=0;variant<3;variant++){
 const a=make([adult,girl,child],variant),b=make([adult2,girl2,child2],variant);
 for(let si=0;si<ids.length;si++){const id=ids[si],s=JSON.parse(readFileSync(new URL('w206-review-scenes/'+id+'.json',import.meta.url),'utf8'));for(let li=0;li<s.lines.length;li++){const mood=moves[si][li],r=run(a,b,id,li,s.lines[li],{guard:!enabled(mood)});if(enabled(mood)){assert.ok(r.peakArm>.1&&r.peakWrist>.015,`${id} ${li} ${JSON.stringify(r)}`);assert.ok(r.minWristSeparation>.08,'hand proxy proximity');}receipt.cases.push({variant,id,line:li,mood,...r});}}
 const s=JSON.parse(readFileSync(new URL('w206-review-scenes/pro_arrive.json',import.meta.url),'utf8'));
 for(const [name,opts,index] of [['axe',{busy:['hero'],tool:'axe'},0],['lantern',{busy:['hero'],offhand:true},0],['Jacqueline tool',{busy:['jacqueline'],tool:'hammer'},1],['Adam tool',{busy:['adam'],tool:'axe'},2],['carried Adam',{carried:true},2],['reduced',{reduced:true},0],['walk',{anim:'walk'},0],['talk',{anim:'talk'},0],['craft',{anim:'craft'},0],['fight',{anim:'fight'},0]])receipt.guards.push({variant,name,...run(a,b,'pro_arrive',index,s.lines[index],{...opts,guard:true})});
}
receipt.updates=updates;console.log(JSON.stringify(receipt,null,2));

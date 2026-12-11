import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bindCutscenes,playCutscene,skipCutscene,validate} from './client/src/g6/cutscene.ts';
import {applyCinematicAccent,cinematicOwnsSpeech,beginCinematicPerformance,setCinematicCast} from './client/src/g6/cinematic-performance.ts';
const ids=['pro_arrive','pro_mist','crossroads_lantern_framed','ch1_marta_meet','ch1_night','ch2_lantern_bottom','lake_lantern_framed'];
const scenes=Object.fromEntries(ids.map(id=>[id,JSON.parse(readFileSync(new URL('client/public/assets/g6/cutscenes/'+id+'.json',import.meta.url),'utf8'))]));
class El extends EventTarget {style={};children=[];textContent='';append(...x){for(const e of x){e.parent=this;this.children.push(e);}}remove(){if(this.parent)this.parent.children=this.parent.children.filter(e=>e!==this);}}
const doc=Object.assign(new EventTarget(),{createElement:()=>new El(),hidden:false});globalThis.document=doc;globalThis.location={search:''};
let ms=0,seq=0;const frames=new Map();Object.defineProperty(globalThis,'performance',{value:{now:()=>ms},configurable:true});globalThis.requestAnimationFrame=f=>{frames.set(++seq,f);return seq;};globalThis.cancelAnimationFrame=i=>frames.delete(i);
let fetchResolve=null;globalThis.fetch=async url=>{if(fetchResolve)await fetchResolve;const id=url.split('/').at(-1).replace('.json','');return {ok:!!scenes[id],json:async()=>scenes[id]};};
const root=new El();let restored=0,cameras=0,cues=0,throwCamera=false,throwCue=false;
const host=(reducedMotion=false)=>({root,asset:p=>p,language:'en',snapshot:()=>({ok:true}),restore:s=>{assert.equal(s.ok,true);restored++;assert.equal(cinematicOwnsSpeech(),false);},camera:()=>{cameras++;if(throwCamera)throw Error('camera fault');},toWorld:p=>p,cue:()=>{cues++;if(throwCue)throw Error('cue fault');},reducedMotion});
const settle=async()=>{for(let i=0;i<6;i++)await Promise.resolve();};
const step=t=>{ms=t;const fs=[...frames.entries()];for(const [id,f] of fs){frames.delete(id);f(ms);}};
const keys=['hero','jacqueline','adam','marta','npc-nearest',undefined];
const map={'Папа':'hero','Жаклин':'jacqueline','Адам':'adam'};
const base=()=>({headRX:.1,torsoRX:.02,torsoRY:0,torsoRZ:.01,headRY:.33,sRx:-.8,hLx:.12,bodyY:.02});
const roots=new Map(keys.map(key=>[key,{}]));
const supplyCast=()=>setCinematicCast(['hero','jacqueline','adam'].map(key=>({key,root:roots.get(key),x:0,z:0}))); // co-located: isolate the original accent/cleanup contract
const apply=(pose,key,anim,blocked)=>applyCinematicAccent(pose,key,anim,blocked,roots.get(key),0);
const result={scenes:[],cleanup:[],samples:0,assertions:0};
const check=(v,msg)=>{assert.ok(v,msg);result.assertions++;};
function inspect(who,allow=true){supplyCast();for(const key of keys){const p=base(),hit=apply(p,key,'idle',false);check(hit===(allow&&!!who&&key===who),'speaker identity');for(const field of ['headRY','sRx','hLx','bodyY'])check(p[field]===base()[field],'untouched channel '+field);check(Math.abs(p.headRX-base().headRX)<=.1300001&&Math.abs(p.torsoRX-base().torsoRX)<=.0550001&&Math.abs(p.torsoRZ-base().torsoRZ)<=.0450001,'bounded');if(!hit)check(JSON.stringify(p)===JSON.stringify(base()),'no influence');if(hit){for(const a of ['walk','run','fight','craft','carry','swim','ride_horse','aim','jump']){const q=base();check(!apply(q,key,a,false)&&JSON.stringify(q)===JSON.stringify(base()),'animation gate '+a);}const q=base();check(!apply(q,key,'idle',true)&&JSON.stringify(q)===JSON.stringify(base()),'overlay gate');}}}
async function runScene(id,hz,reduced=false,off=false){const s=scenes[id];check(validate(s),'actual validator');globalThis.location.search=off?'?cinematicpose=0':'';bindCutscenes(host(reduced));const start=ms;const r=restored;const promise=playCutscene(id);await settle();check(root.children.length===1,'overlay mounted');check(cinematicOwnsSpeech()===!off,'ownership');let samples=0,lineHits=Array(s.lines.length).fill(0);for(let i=0;i<Math.ceil(s.duration*hz);i++){const t=i/hz+.00001;step(start+t*1000);const li=s.lines.findIndex(l=>t>=l.at&&t<l.end);const who=li>=0?map[s.lines[li].speaker]:undefined;inspect(who,!reduced&&!off);if(li>=0&&who&&!reduced&&!off)lineHits[li]++;samples++;}step(start+(s.duration+.01)*1000);await promise;check(!cinematicOwnsSpeech()&&root.children.length===0&&restored===r+1&&frames.size===0,'natural finish');result.samples+=samples;result.scenes.push({id,hz,reduced,off,samples,lineHits});}
for(const hz of [30,60,120])for(const id of ids)await runScene(id,hz);
for(const id of ids)await runScene(id,30,true);
await runScene(ids[0],30,false,true);
location.search='';
async function interrupt(name,action,error=false){bindCutscenes(host());const s=ms,r=restored;const p=playCutscene('pro_arrive');const outcome=p.then(()=>false,()=>true);await settle();step(s+3000);check(cinematicOwnsSpeech(),'active before '+name);await action(s);check(await outcome===error,'expected outcome '+name);check(!cinematicOwnsSpeech()&&frames.size===0&&root.children.length===0&&restored===r+1,'cleanup '+name);result.cleanup.push(name);}
await interrupt('skip',()=>skipCutscene());
await interrupt('visibility',()=>{doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));doc.hidden=false;});
await interrupt('camera exception',s=>{throwCamera=true;step(s+3100);throwCamera=false;},true);
await interrupt('rebind',()=>bindCutscenes(host()));
bindCutscenes(host());let start=ms;let p=playCutscene('crossroads_lantern_framed');let rejected=p.then(()=>false,()=>true);await settle();throwCue=true;step(start+1100);throwCue=false;check(await rejected,'cue exception');check(!cinematicOwnsSpeech()&&frames.size===0&&root.children.length===0,'cue cleanup');result.cleanup.push('cue exception');
let release;fetchResolve=new Promise(r=>release=r);bindCutscenes(host());p=playCutscene('pro_arrive');skipCutscene();release();fetchResolve=null;await p;check(!cinematicOwnsSpeech()&&root.children.length===0&&frames.size===0,'skip during fetch');result.cleanup.push('skip during fetch');
const old=beginCinematicPerformance('pro_arrive'),fresh=beginCinematicPerformance('pro_mist');fresh.frame(0,'Жаклин',2,5);old.frame(0,'Папа',2,5);old.finish();inspect('jacqueline');fresh.finish();inspect(undefined);result.cleanup.push('stale track cannot overwrite or clear successor');
const wrong=beginCinematicPerformance('pro_arrive');wrong.frame(0,'Марта',2,5);inspect(undefined);wrong.frame(0,'Папа',NaN,5);inspect(undefined);wrong.finish();result.cleanup.push('wrong label/nonfinite clock rejected');
check(beginCinematicPerformance('toString')===null,'prototype not scene');console.log(JSON.stringify(result,null,2));

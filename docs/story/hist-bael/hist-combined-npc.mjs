import {readFileSync,writeFileSync,unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
const raw=readFileSync(new URL('./create-game-DiBP3iiC.js',import.meta.url),'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
if(sha(raw)!=='169374fe430875b383160dc64c48856420129b33781e7b6908ddded136459de3')throw Error('wrong artifact');
const edits=[
 ['let f=[...c],p=[];for(let e of i){let t=f.indexOf(e.profession);t>=0?f.splice(t,1):p.push(e)}','let f=[...c],p=[],busy=e=>(e.taskKind===`harvest`||e.taskKind===`yard`)&&(e.workT??0)>0;for(let e of [...i.filter(busy),...i.filter(e=>!busy(e))]){let t=f.indexOf(e.profession);t>=0?f.splice(t,1):busy(e)||p.push(e)}'],
 ['t&&(t.profession=`fisher`)}}function Zv(','t&&(t.profession=`fisher`)}if(e.foodDays<3&&!e.buildings.some(e=>e.type===`field`&&e.stage===`done`)&&!i.some(e=>e.profession===`hunter`||e.profession===`fisher`)){let e=i.find(e=>e.profession===`farmer`&&!((e.workT??0)>0));e&&(e.profession=`hunter`)}}function Zv('],
 ['function dy(e,t,n,r,i){if(Xv(','function dy(e,t,n,r,i){for(const w of t.npcs)if(w.villageId===e.id&&w.knockedOutT<=0&&w.hiredT<=0&&!Re(w)&&w.hold===void 0&&(w.taskKind===`harvest`||w.taskKind===`yard`)&&(w.workT??0)>0){w.workT=0;w.taskKind=`idle`;w.taskTargetId=null;w.anim=`idle`;w.tx=w.x;w.tz=w.z}if(Xv(']
];let cand=raw;for(const [a,b] of edits){if(cand.split(a).length!==2)throw Error('preimage '+a);cand=cand.replace(a,b)}let rev=cand;for(const [a,b] of edits.slice().reverse())rev=rev.replace(b,a);if(rev!==raw)throw Error('reverse');
const file=new URL('./hist-combined-npc-candidate.mjs',import.meta.url);writeFileSync(file,cand);
let checks=0,fail=0,rows=[];const check=(ok,msg)=>{checks++;if(!ok){fail++;console.error(msg)}};
try{const original=(await import('./create-game-DiBP3iiC.js')).t,modified=(await import(file.href)).t;
function run(create,seed,mapId,worldV,profile){let rng=seed;const prev=Math.random,now=Date.now;Math.random=()=>((rng=Math.imul(rng,1664525)+1013904223>>>0)/4294967296);Date.now=()=>1767225600000;try{
const g=create({seed,mapId,worldV}),s=g.state,v=s.villages.find(v=>v.id==='forest');if(!v)throw Error('no forest');if(profile==='crisis'){v.stock.food=0;v.buildings=v.buildings.filter(b=>b.type!=='field');if(v.project&&!v.buildings.some(b=>b.id===v.project.buildingId))v.project=null;}
const busy=n=>(n.taskKind==='harvest'||n.taskKind==='yard')&&(n.workT??0)>0;
const point=()=>({food:v.stock.food,foodDays:v.foodDays,pop:v.population.length,fields:v.buildings.filter(b=>b.type==='field'&&b.stage==='done').length,workers:s.npcs.filter(n=>n.villageId===v.id&&busy(n)).length,wood:v.stock.wood,coins:v.stock.coins});
const initial=point();let nearRoleChanges=0,farStale=0,farBoundaryBusy=0,lowFood=0,zeroFood=0,points=[initial],ticks=0;for(const phase of ['near','far','return']){s.player.position=phase==='far'?{x:100000,y:0,z:100000}:{...v.center,y:g.heightAt(v.center.x,v.center.z)+1};for(let i=0;i<60;i++){
 const before=new Map(s.npcs.filter(n=>n.villageId===v.id&&busy(n)).map(n=>[n.id,{role:n.profession,work:n.workT,task:n.taskKind}])),boundary=v.aggregateT<=2;
 g.catchUp(2);g.drainEvents();ticks++;
 const people=s.npcs.filter(n=>n.villageId===v.id);if(phase==='far'&&boundary){farBoundaryBusy+=people.filter(n=>busy(n)&&before.has(n.id)).length;farStale+=people.filter(n=>{const p=before.get(n.id);return p&&busy(n)&&n.workT===p.work&&n.taskKind===p.task}).length;}
 if(phase!=='far')nearRoleChanges+=people.filter(n=>before.has(n.id)&&before.get(n.id).role!==n.profession).length;
 if(v.foodDays<3)lowFood++;if(v.stock.food<=1e-9)zeroFood++;
 check(s.villages.every(v=>Object.values(v.stock).every(n=>Number.isFinite(n)&&n>=-1e-8)),'stock finite nonnegative');check(new Set(s.npcs.map(n=>n.id)).size===s.npcs.length,'unique NPC');check(people.every(n=>Number.isFinite(n.workT??0)&&(!n.cargo||Number.isFinite(n.cargo.amount)&&n.cargo.amount>=0)),'work/cargo finite');
 }points.push(point());}return {initial,points,ticks,nearRoleChanges,farStale,farBoundaryBusy,lowFood,zeroFood};
}finally{Math.random=prev;Date.now=now}}
for(const seed of [7,42])for(const mapId of ['moontrail','florida'])for(const worldV of [1,2])for(const profile of ['normal','crisis']){const a=run(original,seed,mapId,worldV,profile),b=run(modified,seed,mapId,worldV,profile);check(JSON.stringify(a.initial)===JSON.stringify(b.initial),'initial equality');rows.push({seed,mapId,worldV,profile,a,b});}
}finally{unlinkSync(file)}
console.log(JSON.stringify({cases:rows.length,checks,fail,candidateSha:sha(cand),rows},null,2));if(fail)process.exitCode=1;

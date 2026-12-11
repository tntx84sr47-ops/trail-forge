import {readFileSync,writeFileSync,unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
const raw=readFileSync(new URL('./create-game-DiBP3iiC.js',import.meta.url),'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
if(sha(raw)!=='169374fe430875b383160dc64c48856420129b33781e7b6908ddded136459de3')throw Error('wrong artifact');
const edits=[
 ['let f=[...c],p=[];for(let e of i){let t=f.indexOf(e.profession);t>=0?f.splice(t,1):p.push(e)}','let f=[...c],p=[],busy=e=>(e.taskKind===`harvest`||e.taskKind===`yard`)&&(e.workT??0)>0;for(let e of [...i.filter(busy),...i.filter(e=>!busy(e))]){let t=f.indexOf(e.profession);t>=0?f.splice(t,1):busy(e)||p.push(e)}'],
 ['t&&(t.profession=`fisher`)}}function Zv(','t&&(t.profession=`fisher`)}if(e.foodDays<3&&!e.buildings.some(e=>e.type===`field`&&e.stage===`done`)&&!i.some(e=>e.profession===`hunter`||e.profession===`fisher`)){let e=i.find(e=>e.profession===`farmer`&&!((e.workT??0)>0));e&&(e.profession=`hunter`)}}function Zv('],
 ['function dy(e,t,n,r,i){if(Xv(','function dy(e,t,n,r,i){for(const w of t.npcs)if(w.villageId===e.id&&w.knockedOutT<=0&&w.hiredT<=0&&!Re(w)&&w.hold===void 0&&(w.taskKind===`harvest`||w.taskKind===`yard`)&&(w.workT??0)>0){w.workT=0;w.taskKind=`idle`;w.taskTargetId=null;w.anim=`idle`;w.tx=w.x;w.tz=w.z}if(Xv(']
];let cand=raw;for(const [a,b] of edits){if(cand.split(a).length!==2)throw Error('preimage');cand=cand.replace(a,b)}let rev=cand;for(const [a,b] of edits.slice().reverse())rev=rev.replace(b,a);if(rev!==raw)throw Error('reverse');if(sha(cand)!=='38b8803cce728a1349672a1019a1f3171dad4636c4b9bffe3f1c404435b321a3')throw Error('candidate mismatch');
const file=new URL('./hist-long-npc-candidate.mjs',import.meta.url);writeFileSync(file,cand);
let checks=0,fail=0,rows=[];const check=(ok,msg)=>{checks++;if(!ok){fail++;if(fail<20)console.error(msg)}};
try{const original=(await import('./create-game-DiBP3iiC.js')).t,modified=(await import(file.href)).t;
function run(create,seed,mapId,worldV,profile){let rng=seed;const prev=Math.random,now=Date.now;Math.random=()=>((rng=Math.imul(rng,1664525)+1013904223>>>0)/4294967296);Date.now=()=>1767225600000;try{
const g=create({seed,mapId,worldV}),s=g.state,v=s.villages.find(v=>v.id==='forest');const busy=n=>(n.taskKind==='harvest'||n.taskKind==='yard')&&(n.workT??0)>0;
const point=day=>({day,food:v.stock.food,foodDays:v.foodDays,pop:v.population.length,fields:v.buildings.filter(b=>b.type==='field'&&b.stage==='done').length,worldPop:s.villages.reduce((a,v)=>a+v.population.length,0),buildings:s.villages.reduce((a,v)=>a+v.buildings.filter(b=>b.stage==='done').length,0),caravans:s.caravans.length,worldCoins:s.villages.reduce((a,v)=>a+v.stock.coins,0)});
const initial=point(0),points=[initial],shocks=[];let nearRoleChanges=0,farStale=0,lowFood=0,zeroFood=0,worldLow=0,ticks=0,maxCaravans=0;const recover=[];let activeShock=null;
for(let day=0;day<15;day++){
 if(profile==='crisis'&&(day===0||day===7)){v.stock.food=0;if(day===0){v.buildings=v.buildings.filter(b=>b.type!=='field');if(v.project&&!v.buildings.some(b=>b.id===v.project.buildingId))v.project=null;}else{v.stock.wood=0;v.stock.stone=0;v.stock.fiber=0;}shocks.push(point(day));if(activeShock)recover.push(activeShock);activeShock={day,firstFood:null,firstFoodDays3:null};}
 const near=day===0||day===13||day===14;s.player.position=near?{...v.center,y:g.heightAt(v.center.x,v.center.z)+1}:{x:100000,y:0,z:100000};
 for(let i=0;i<60;i++){const before=new Map(s.npcs.filter(n=>n.villageId===v.id&&busy(n)).map(n=>[n.id,{role:n.profession,work:n.workT,task:n.taskKind}])),boundary=v.aggregateT<=2;g.catchUp(2);g.drainEvents();ticks++;
 const people=s.npcs.filter(n=>n.villageId===v.id);if(!near&&boundary)farStale+=people.filter(n=>{const p=before.get(n.id);return p&&busy(n)&&n.workT===p.work&&n.taskKind===p.task}).length;if(near)nearRoleChanges+=people.filter(n=>before.has(n.id)&&before.get(n.id).role!==n.profession).length;
 if(v.foodDays<3)lowFood++;if(v.stock.food<=1e-9)zeroFood++;worldLow+=s.villages.filter(v=>v.foodDays<3).length;maxCaravans=Math.max(maxCaravans,s.caravans.length);
 if(activeShock){const elapsed=day*120+(i+1)*2-activeShock.day*120;if(activeShock.firstFood===null&&v.stock.food>1e-9)activeShock.firstFood=elapsed;if(activeShock.firstFoodDays3===null&&v.foodDays>=3)activeShock.firstFoodDays3=elapsed;}
 check(s.villages.every(v=>Object.values(v.stock).every(n=>Number.isFinite(n)&&n>=-1e-8)),'stock');check(new Set(s.npcs.map(n=>n.id)).size===s.npcs.length,'npc ids');check(s.npcs.every(n=>Number.isFinite(n.workT??0)&&(!n.cargo||Number.isFinite(n.cargo.amount)&&n.cargo.amount>=0)),'work/cargo');
 }points.push(point(day+1));
}if(activeShock)recover.push(activeShock);return {initial,points,shocks,recover,ticks,nearRoleChanges,farStale,lowFood,zeroFood,worldLow,maxCaravans};
}finally{Math.random=prev;Date.now=now}}
const seed=Number(process.argv[2]);if(![7,42].includes(seed))throw Error('seed required');const mapId=seed===7?'moontrail':'florida';
for(const worldV of [1,2])for(const profile of ['normal','crisis']){const a=run(original,seed,mapId,worldV,profile),b=run(modified,seed,mapId,worldV,profile);check(JSON.stringify(a.initial)===JSON.stringify(b.initial),'initial equality');rows.push({seed,mapId,worldV,profile,a,b});console.error('DONE',seed,mapId,worldV,profile,JSON.stringify({a:a.points.at(-1),b:b.points.at(-1),low:[a.lowFood,b.lowFood]}));}
}finally{unlinkSync(file)}
console.log(JSON.stringify({cases:rows.length,checks,fail,candidateSha:sha(cand),rows},null,2));if(fail)process.exitCode=1;

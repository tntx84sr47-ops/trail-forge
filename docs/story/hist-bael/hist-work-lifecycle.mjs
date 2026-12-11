import {readFileSync,writeFileSync,unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const input=process.argv[2];if(!input)throw Error('pass archived compiled chunk');const raw=readFileSync(input,'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');if(sha(raw)!=='169374fe430875b383160dc64c48856420129b33781e7b6908ddded136459de3')throw Error('wrong archive');
// At the far aggregate boundary, retire unfinished local visual work; never add a second active-task yield.
const a='function dy(e,t,n,r,i){if(Xv(',b='function dy(e,t,n,r,i){for(const w of t.npcs)if(w.villageId===e.id&&w.knockedOutT<=0&&w.hiredT<=0&&!Re(w)&&w.hold===void 0&&(w.taskKind===`harvest`||w.taskKind===`yard`)&&(w.workT??0)>0){w.workT=0;w.taskKind=`idle`;w.taskTargetId=null;w.anim=`idle`;w.tx=w.x;w.tz=w.z}if(Xv(';
if(raw.split(a).length!==2)throw Error('preimage');const cand=raw.replace(a,b);if(cand.replace(b,a)!==raw)throw Error('reverse');const candidate=join(dirname(input),'hist-work-lifecycle-candidate.mjs');writeFileSync(candidate,cand);
let checks=0,fail=0,rows=[];const check=(ok,msg)=>{checks++;if(!ok){fail++;console.error(msg)}};
try{const original=(await import(pathToFileURL(input))).t,modified=(await import(pathToFileURL(candidate))).t;
function run(create,seed,worldV,task,mode){let rs=seed;const prev=Math.random;Math.random=()=>((rs=Math.imul(rs,1664525)+1013904223>>>0)/4294967296);try{
 const g=create({seed,mapId:'moontrail',worldV}),s=g.state,v=s.villages.find(v=>v.id==='forest'),n=s.npcs.find(n=>n.villageId===v.id);s.villages=[v];s.npcs=[n];s.caravans=[];s.raids=[];v.population=[n.id];v.buildings=[];v.project=null;v.councilT=v.buildRestT=9999;v.aggregateT=9999;v.stock.food=0;v.stock.wood=0;v.stock.stone=0;v.stock.fiber=0;v.stock.hide=0;
 const node=s.resources.find(r=>r.kind==='tree');s.resources=[node];Object.assign(node,{x:v.center.x,z:v.center.z,y:g.heightAt(v.center.x,v.center.z),hp:node.maxHp});
 Object.assign(n,{x:node.x,y:node.y,z:node.z,tx:node.x,tz:node.z,profession:'lumberjack',taskKind:task==='harvest'?'goto_resource':'yard',taskTargetId:task==='harvest'?node.id:'yard:tree',workT:0,knockedOutT:0,hiredT:0,cargo:null,loads:0,anim:'idle'});delete n.shopKeep;delete n.hold;
 const near=()=>{s.player.position={x:n.x,y:n.y+1,z:n.z}};const far=()=>{s.player.position={x:100000,y:0,z:100000}};
 const snap=()=>({work:n.workT,task:n.taskKind,target:n.taskTargetId,anim:n.anim,role:n.profession,cargo:structuredClone(n.cargo),loads:n.loads,nodeHp:node.hp,stock:{...v.stock},pop:v.population.length,tx:n.tx,tz:n.tz,x:n.x,z:n.z});
 near();g.catchUp(2);const started=snap();if(!(started.work>0&&started.task===task&&started.anim==='work'))throw Error('failed actual work start '+JSON.stringify({seed,worldV,task,started}));
 // A prior carried load is an explicit separate custody fixture, not naturally harvested in this test.
 if(mode==='aggregate-cargo'){n.cargo={resource:'wood',amount:3};n.loads=1;}
 const departure=snap();if(mode==='near'){near();}else{far();v.aggregateT=mode==='short-far'?9999:10;}
 g.catchUp(mode==='short-far'?2:12);const mid=snap();near();g.catchUp(2);const returned=snap();return {started,departure,mid,returned};
 }finally{Math.random=prev;}}
for(const seed of [7,42,77,123])for(const worldV of [1,2])for(const task of ['harvest','yard'])for(const mode of ['near','short-far','aggregate','aggregate-cargo']){
 const x=run(original,seed,worldV,task,mode),y=run(modified,seed,worldV,task,mode);const label=JSON.stringify({seed,worldV,task,mode});check(JSON.stringify(x.departure)===JSON.stringify(y.departure),'departure '+label);
 if(mode.startsWith('aggregate')){check(x.mid.work===x.departure.work&&x.mid.task===task,'baseline stale '+label);check(y.mid.work===0&&y.mid.task==='idle'&&y.mid.target===null&&y.mid.anim==='idle'&&y.mid.tx===y.mid.x&&y.mid.tz===y.mid.z,'candidate retired '+label);check(JSON.stringify(x.mid.stock)===JSON.stringify(y.mid.stock)&&x.mid.nodeHp===y.mid.nodeHp,'far stocks/node '+label);check(JSON.stringify(y.mid.cargo)===JSON.stringify(y.departure.cargo)&&y.mid.loads===y.departure.loads,'cargo '+label);check(y.returned.work===0&&y.returned.task==='idle'&&y.returned.nodeHp===y.mid.nodeHp,'return no stale task '+label);}
 else{check(JSON.stringify(x)===JSON.stringify(y),'control '+label);if(mode==='short-far')check(x.mid.work===x.departure.work&&x.returned.work<x.mid.work,'resume '+label);}
 rows.push({seed,worldV,task,mode,x,y});
}
}finally{unlinkSync(candidate)}
console.log(JSON.stringify({cases:rows.length,engines:rows.length*2,checks,fail,candidateSha:sha(cand),rows},null,2));if(fail)process.exitCode=1;

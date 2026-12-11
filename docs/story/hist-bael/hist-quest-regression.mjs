import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const input=process.argv[2];
if(!input)throw Error('pass path to create-game-DiBP3iiC.js');
const raw=readFileSync(input,'utf8');
const sha=s=>createHash('sha256').update(s).digest('hex');
const before='if(!z(e.inventory,o,a))return{ok:!1};let s=e.villages.find(e=>e.id===t.villageId);return s?.project?';
const after='let s=e.villages.find(e=>e.id===t.villageId);if(!s?.project)return{ok:!1};if(!z(e.inventory,o,a))return{ok:!1};return s?.project?';
if(raw.split(before).length!==2)throw Error('preimage mismatch');
const candidate=raw.replace(before,after);
if(candidate.replace(after,before)!==raw)throw Error('reverse mismatch');
const path=join(dirname(input),'hist-quest-candidate.mjs');writeFileSync(path,candidate);
const legacy=(await import(pathToFileURL(input))).t, fixed=(await import(pathToFileURL(path))).t;
function run(createGame,seed,worldV,scenario){
 const g=createGame({seed,mapId:'moontrail',worldV});const s=g.state,v=s.villages.find(v=>v.project?.need?.wood>0),n=s.npcs.find(n=>n.villageId===v.id&&n.role!=='child'&&n.profession!=='child');
 s.player.position={x:n.x,y:n.y,z:n.z};g.command({type:'dialogOpen',npcId:n.id});g.command({type:'dialogQuestAccept'});
 const q=s.activeQuest;if(!q||q.key!=='wood')throw Error('quest fixture');
 if(scenario==='stale')v.project=null;
 if(scenario==='short')s.inventory.find(i=>i.id==='wood').qty=0;
 const bag=()=>s.inventory.filter(i=>i.id==='wood').reduce((a,i)=>a+i.qty,0);
 const prior={bag:bag(),stock:v.stock.wood,rel:v.relations.player??0,delivered:v.project?.delivered.wood??0};g.drainEvents();g.command({type:'dialogQuestTurnIn'});const events=g.drainEvents();
 const result={spent:prior.bag-bag(),stock:v.stock.wood-prior.stock,relation:(v.relations.player??0)-prior.rel,delivered:(v.project?.delivered.wood??0)-prior.delivered,success:events.some(e=>e.key==='toast.dialog_quest_done'),active:!!s.activeQuest};
 if(scenario==='normal'){g.command({type:'dialogQuestTurnIn'});result.repeatSpent=prior.bag-bag()-result.spent;}
 return {remain:q.remain,...result};
}
let rows=[],fail=0;
for(const seed of [7,42,77,123])for(const worldV of [1,2])for(const scenario of ['stale','normal','short']){
 const a=run(legacy,seed,worldV,scenario),b=run(fixed,seed,worldV,scenario);rows.push({seed,worldV,scenario,a,b});
 if(scenario==='stale'){if(a.spent!==a.remain||a.success||b.spent!==0||b.success||!b.active||b.stock||b.relation||b.delivered)fail++;}
 else if(JSON.stringify(a)!==JSON.stringify(b)|| (scenario==='normal'&&(!b.success||b.spent!==b.remain||b.repeatSpent!==0)) || (scenario==='short'&&(b.success||b.spent!==0)))fail++;
}
console.log(JSON.stringify({originalSha:sha(raw),candidateSha:sha(candidate),cases:rows.length,fail,stale:rows.filter(r=>r.scenario==='stale').length,rows},null,2));if(fail)process.exitCode=1;

import { readFileSync,writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname,join } from 'node:path';
import { pathToFileURL } from 'node:url';
const input=process.argv[2];if(!input)throw Error('pass compiled chunk path');
const raw=readFileSync(input,'utf8');const sha=s=>createHash('sha256').update(s).digest('hex');
if(sha(raw)!=='169374fe430875b383160dc64c48856420129b33781e7b6908ddded136459de3')throw Error('wrong artifact');
const pairs=[['Xv(e,t.npcs.filter(t=>t.villageId===e.id&&t.knockedOutT<=0),n.rng','Xv(e,t.npcs.filter(t=>t.villageId===e.id&&t.knockedOutT<=0&&!Re(t)),n.rng'],['function Zv(e,t,n){let r=t.filter(t=>t.villageId===e.id&&t.knockedOutT<=0)','function Zv(e,t,n){let r=t.filter(t=>t.villageId===e.id&&t.knockedOutT<=0&&!Re(t))']];
let candidate=raw;for(const [a,b] of pairs){if(candidate.split(a).length!==2)throw Error('preimage');candidate=candidate.replace(a,b);}let reverse=candidate;for(const [a,b] of pairs.slice().reverse())reverse=reverse.replace(b,a);if(reverse!==raw)throw Error('reverse');
const file=join(dirname(input),'hist-labor-candidate.mjs');writeFileSync(file,candidate);
const legacy=(await import(pathToFileURL(input))).t,fixed=(await import(pathToFileURL(file))).t;
function run(createGame,seed,worldV,scenario){
 const g=createGame({seed,mapId:'moontrail',worldV}),s=g.state,v=s.villages[0],n=s.npcs.find(n=>n.villageId===v.id&&n.profession!=='child'&&n.profession!=='elder');
 s.villages=[v];s.npcs=[n];s.caravans=[];s.raids=[];v.population=[n.id];v.project=null;v.councilT=scenario==='near-role'?0:9999;v.aggregateT=scenario==='far-role'?0:9999;v.buildRestT=9999;v.threat=0;v.stock={wood:20,stone:20,food:60,fiber:20,hide:20,tools:20,goods:20,coins:100};for(const b of v.buildings)b.hp=b.maxHp;
 n.profession=scenario.includes('yield')?'lumberjack':'guard';n.hiredT=0;n.knockedOutT=0;n.cargo=null;n.taskKind='idle';n.shopKeep=scenario==='worker-yield'?undefined:'review-stall';
 s.player.position=scenario==='near-role'?{x:v.center.x,y:0,z:v.center.z}:{x:100000,y:0,z:100000};
 const prior=v.stock.wood;g.catchUp(2);return {profession:n.profession,shopKeep:n.shopKeep??null,wood:v.stock.wood-prior};
}
let rows=[],fail=0;for(const seed of [7,42,77,123])for(const worldV of [1,2])for(const scenario of ['far-role','near-role','keeper-yield','worker-yield']){
 const a=run(legacy,seed,worldV,scenario),b=run(fixed,seed,worldV,scenario);rows.push({seed,worldV,scenario,a,b});
 if(scenario==='far-role'){if(a.profession==='guard'||b.profession!=='guard'||b.shopKeep!=='review-stall')fail++;}
 if(scenario==='near-role'){if(a.profession!=='guard'||JSON.stringify(a)!==JSON.stringify(b))fail++;}
 if(scenario==='keeper-yield'){if(!(a.wood>0)||Math.abs(b.wood)>1e-9||b.profession!=='lumberjack')fail++;}
 if(scenario==='worker-yield'){if(!(a.wood>0)||JSON.stringify(a)!==JSON.stringify(b))fail++;}
}
console.log(JSON.stringify({originalSha:sha(raw),candidateSha:sha(candidate),cases:rows.length,fail,rows},null,2));if(fail)process.exitCode=1;

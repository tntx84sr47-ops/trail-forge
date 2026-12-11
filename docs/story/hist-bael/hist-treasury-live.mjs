import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {t as createGame} from './create-game-DiBP3iiC.js';
import {at as routes} from './horse-gear-play-DbjdS2U1.js';
const sha=p=>createHash('sha256').update(readFileSync(new URL(p,import.meta.url))).digest('hex');
if(sha('./create-game-DiBP3iiC.js')!=='169374fe430875b383160dc64c48856420129b33781e7b6908ddded136459de3'||sha('./horse-gear-play-DbjdS2U1.js')!=='2dae2aaa8174ed3017e09a58ad7ec40489c7400ddfebe36b868a18430dcf7a27')throw Error('wrong artifact');
const rows=[];let checks=0,fail=0;const check=(ok,label)=>{checks++;if(!ok){fail++;console.error(label);}};
function sample(s){const q=routes(s,undefined,999);return {time:s.simTime,wallet:s.coins,villages:s.villages.map(v=>({id:v.id,coins:v.stock.coins,wood:v.stock.wood,food:v.stock.food,pop:v.population.length})),routes:q.length,funded:q.filter(r=>r.funded).length,profitableFunded:q.filter(r=>r.funded&&r.profit>0).length,affordable:q.filter(r=>r.funded&&r.profit>0&&r.cost<=s.coins).length,best:q.find(r=>r.funded&&r.profit>0)??null};}
const seed=Number(process.argv[2]);if(![7,42].includes(seed))throw Error('seed required');
for(const mapId of ['moontrail','florida'])for(const worldV of [1,2]){
 const oldRandom=Math.random,oldNow=Date.now;let rng=seed;Math.random=()=>((rng=Math.imul(rng,1664525)+1013904223>>>0)/4294967296);Date.now=()=>1767225600000;
 try{const g=createGame({seed,mapId,worldV}),s=g.state;const initial=sample(s),points=[initial];let changes=0;const base=initial.villages.map(v=>v.coins);for(let tick=1;tick<=3000;tick++){g.worldTick(.1);g.drainEvents();const same=s.villages.length===base.length&&s.villages.every((v,i)=>v.stock.coins===base[i]);if(!same)changes++;check(same,'idle treasury change');check(s.coins===initial.wallet,'idle wallet change');if(tick%600===0)points.push(sample(s));}check(s.mapId===mapId,'map mismatch');check(Math.abs(s.simTime-300)<1e-6,'sim time');rows.push({seed,mapId,worldV,changes,points});}finally{Math.random=oldRandom;Date.now=oldNow;}
}
console.log(JSON.stringify({cases:rows.length,ticks:rows.length*3000,checks,fail,rows},null,2));if(fail)process.exitCode=1;

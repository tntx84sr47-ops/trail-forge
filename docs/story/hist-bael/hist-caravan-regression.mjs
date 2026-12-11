import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const input=process.argv[2];if(!input)throw Error('pass compiled chunk path');
const raw=readFileSync(input,'utf8');const sha=s=>createHash('sha256').update(s).digest('hex');
const before='let e=r.horse?3.2:2.2;r.x+=Math.sin(r.yaw)*e*n,r.z+=Math.cos(r.yaw)*e*n';
const after='let e=r.horse?3.2:2.2,d=Math.min(Math.hypot(o,s),e*n);r.x+=Math.sin(r.yaw)*d,r.z+=Math.cos(r.yaw)*d';
if(raw.split(before).length!==2)throw Error('preimage mismatch');const candidate=raw.replace(before,after);if(candidate.replace(after,before)!==raw)throw Error('reverse mismatch');
const file=join(dirname(input),'hist-caravan-candidate.mjs');writeFileSync(file,candidate);
const legacy=(await import(pathToFileURL(input))).t,fixed=(await import(pathToFileURL(file))).t;
function run(createGame,seed,worldV,horse,distance,away){
 const g=createGame({seed,mapId:'moontrail',worldV}),s=g.state;const [from,to]=s.villages;s.villages=[from,to];s.npcs=[];s.raids=[];s.player.position={x:100000,y:0,z:100000};
 for(const v of s.villages){v.population=[];v.project=null;v.councilT=v.aggregateT=1000;v.threat=0;v.stock={wood:20,stone:40,food:100,fiber:40,hide:40,tools:40,goods:40,coins:100};v.relations={[from.id]:-100,[to.id]:-100,player:0};for(const b of v.buildings)b.hp=b.maxHp;}
 from.stock.wood-=10;const beforeStock=to.stock.wood;const id='cv-review';s.caravans=[{id,fromId:from.id,toId:to.id,x:to.center.x+distance,z:to.center.z,horse,progress:0,cargo:{wood:10},yaw:0,members:[]}];
 const report=g.catchUp(away);const c=s.caravans.find(c=>c.id===id);return {arrived:!c,deliveries:report.caravans,received:to.stock.wood-beforeStock,relation:to.relations[from.id]+100,sourceRelation:from.relations[to.id]+100,remaining:c?Math.hypot(c.x-to.center.x,c.z-to.center.z):null,other:s.caravans.filter(c=>c.id!==id).length,simSec:report.simSec};
}
let rows=[],fail=0;for(const seed of [7,42,77,123])for(const worldV of [1,2])for(const [horse,distance,away] of [[true,3.2,4],[true,3.2,360],[true,9.6,8],[true,6.4,4],[false,3.2,4],[false,9.6,8]]){
 const a=run(legacy,seed,worldV,horse,distance,away),b=run(fixed,seed,worldV,horse,distance,away);const stuck=horse&&(distance===3.2||distance===9.6);rows.push({seed,worldV,horse,distance,away,stuck,a,b});
 if(a.other||b.other||b.arrived!==true||b.deliveries!==1||b.received!==10||b.relation!==8||b.sourceRelation!==8||a.arrived===stuck||a.deliveries!==(stuck?0:1)||a.received!==(stuck?0:10)||a.relation!==(stuck?0:8)||a.sourceRelation!==(stuck?0:8))fail++;
}
console.log(JSON.stringify({originalSha:sha(raw),candidateSha:sha(candidate),cases:rows.length,fail,baselineStuck:rows.filter(r=>!r.a.arrived).length,candidateStuck:rows.filter(r=>!r.b.arrived).length,rows},null,2));if(fail)process.exitCode=1;

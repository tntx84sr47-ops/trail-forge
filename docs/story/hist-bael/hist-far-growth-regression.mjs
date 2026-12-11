import { readFileSync,writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname,join } from 'node:path';
import { pathToFileURL } from 'node:url';
const input=process.argv[2];if(!input)throw Error('pass compiled chunk path');
const raw=readFileSync(input,'utf8');const sha=s=>createHash('sha256').update(s).digest('hex');if(sha(raw)!=='169374fe430875b383160dc64c48856420129b33781e7b6908ddded136459de3')throw Error('wrong artifact');
const pairs=[['function dy(e,t,n,r,i){','function dy(e,t,n,r,i,npcSeq){'],['oy(e,t.npcs,n,i,r*.65)','oy(e,t.npcs,n,npcSeq,r*.65)'],['dy(r,e,n,jv,i)','dy(r,e,n,jv,i,a)']];let candidate=raw;for(const [a,b] of pairs){if(candidate.split(a).length!==2)throw Error('preimage');candidate=candidate.replace(a,b);}let reverse=candidate;for(const [a,b] of pairs.slice().reverse())reverse=reverse.replace(b,a);if(reverse!==raw)throw Error('reverse');
const file=join(dirname(input),'hist-far-growth-candidate.mjs');writeFileSync(file,candidate);
const legacy=(await import(pathToFileURL(input))).t,fixed=(await import(pathToFileURL(file))).t;
const seq=g=>JSON.parse(g.serialize()).villageSeqs;
function run(createGame,seed,worldV){const g=createGame({seed,mapId:'moontrail',worldV}),s=g.state,v=s.villages[0];s.villages=[v];s.npcs=s.npcs.filter(n=>n.villageId===v.id);s.caravans=[];s.raids=[];v.stock.food=120;v.project=null;v.buildRestT=v.councilT=9999;s.player.position={x:100000,y:0,z:100000};const initial=seq(g);let far=null,near=null;
 for(let i=0;i<60;i++){v.aggregateT=0;const count=s.npcs.length;g.catchUp(2);if(s.npcs.length>count){far={steps:i+1,ids:s.npcs.slice(count).map(n=>n.id),seq:seq(g)};break;}}
 if(!far)throw Error('no far birth');s.player.position={x:v.center.x,y:g.heightAt(v.center.x,v.center.z)+1,z:v.center.z};v.aggregateT=9999;v.councilT=9999;
 for(let i=0;i<360;i++){const count=s.npcs.length;g.catchUp(2);if(s.npcs.length>count){near={steps:i+1,ids:s.npcs.slice(count).map(n=>n.id),seq:seq(g)};break;}}
 if(!near)throw Error('no near birth');return {initial,far,near,duplicate:s.npcs.length-new Set(s.npcs.map(n=>n.id)).size};}
let rows=[],fail=0;for(const seed of [7,42,77,123])for(const worldV of [1,2]){const a=run(legacy,seed,worldV),b=run(fixed,seed,worldV);rows.push({seed,worldV,a,b});if(a.far.ids[0]!=='n1000'||a.far.seq.build!==1001||a.far.seq.npc!==500||b.far.ids[0]!=='n500'||b.far.seq.build!==1000||b.far.seq.npc!==501||a.near.ids[0]!=='n500'||b.near.ids[0]!=='n501'||a.far.steps!==b.far.steps||a.near.steps!==b.near.steps||a.duplicate||b.duplicate)fail++;}
console.log(JSON.stringify({originalSha:sha(raw),candidateSha:sha(candidate),cases:rows.length,fail,rows},null,2));if(fail)process.exitCode=1;

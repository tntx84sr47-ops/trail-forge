import { readFileSync,writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname,join } from 'node:path';
import { pathToFileURL } from 'node:url';
const input=process.argv[2];if(!input)throw Error('pass compiled chunk path');
const raw=readFileSync(input,'utf8');const sha=s=>createHash('sha256').update(s).digest('hex');
const before='c0(A,t),u.load(a===2?A.terrainDelta:null),A.saveCode=e.code';
const restore='(()=>{for(const [k,p,ids] of [["npc","n",A.npcs.map(x=>x.id)],["build","vb",[...A.villages.flatMap(v=>v.buildings.map(b=>b.id)),...A.builds.map(b=>b.uid)]],["caravan","cv",A.caravans.map(x=>x.id)],["raid","rd",A.raids.map(x=>x.id)]])for(const id of ids){if(typeof id!=="string"||!id.startsWith(p))continue;const tail=id.slice(p.length);if(!/^(0|[1-9][0-9]*)$/.test(tail))continue;const n=Number(tail);if(Number.isSafeInteger(n)&&n<Number.MAX_SAFE_INTEGER)ue[k]=Math.max(ue[k],n+1);}})()';
const after='c0(A,t),'+restore+',u.load(a===2?A.terrainDelta:null),A.saveCode=e.code';
if(raw.split(before).length!==2)throw Error('preimage mismatch');const candidate=raw.replace(before,after);if(candidate.replace(after,before)!==raw)throw Error('reverse mismatch');
const file=join(dirname(input),'hist-id-candidate.mjs');writeFileSync(file,candidate);
const legacy=(await import(pathToFileURL(input))).t,fixed=(await import(pathToFileURL(file))).t;
const seq=g=>JSON.parse(g.serialize()).villageSeqs;
function setup(g){const s=g.state,v=s.villages[0];s.player.position={x:v.center.x,y:g.heightAt(v.center.x,v.center.z)+1,z:v.center.z};for(const v of s.villages){v.stock.food=120;v.buildRestT=9999;v.aggregateT=9999;v.councilT=9999;}return v;}
function birth(g){for(let i=0;i<360;i++){const n=g.state.npcs.length;g.catchUp(2);if(g.state.npcs.length>n)return {steps:i+1,ids:g.state.npcs.slice(n).map(x=>x.id)};}throw Error('no birth');}
function importCode(createGame,seed,worldV,code){const g=createGame({seed,mapId:'moontrail',worldV});g.command({type:'importSave',code,silent:true});return g;}
function run(createGame,seed,worldV,code){const g=importCode(createGame,seed,worldV,code);const prior=g.state.npcs.map(n=>n.id);if(!prior.includes('n500'))throw Error('import did not preserve born resident');const counter=seq(g);setup(g);const born=birth(g);const all=g.state.npcs.map(n=>n.id);return {counter,born,duplicate:all.length-new Set(all).size,oldResidentsPreserved:prior.every(id=>all.includes(id))};}
let fail=0,rows=[];for(const seed of [7,42,77,123])for(const worldV of [1,2]){
 const g=legacy({seed,mapId:'moontrail',worldV});setup(g);const first=birth(g);if(first.ids[0]!=='n500')throw Error('fixture wrong');g.command({type:'exportSave'});const a=run(legacy,seed,worldV,g.state.saveCode),b=run(fixed,seed,worldV,g.state.saveCode);rows.push({seed,worldV,first,a,b});if(a.duplicate<1||a.born.ids[0]!=='n500'||b.duplicate||b.born.ids[0]!=='n501'||!b.oldResidentsPreserved)fail++;
}
console.log(JSON.stringify({originalSha:sha(raw),candidateSha:sha(candidate),cases:rows.length,fail,rows},null,2));if(fail)process.exitCode=1;

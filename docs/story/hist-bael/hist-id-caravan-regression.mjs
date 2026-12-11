import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname,join } from 'node:path';
import { pathToFileURL } from 'node:url';
const input=process.argv[2];if(!input)throw Error('run hist-id-regression first and pass original compiled chunk');
const file=join(dirname(input),'hist-id-candidate.mjs');const sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
if(sha(input)!=='169374fe430875b383160dc64c48856420129b33781e7b6908ddded136459de3'||sha(file)!=='4f455ca7975ed9a8bfe47862cc0814b392e64aa228d680b747affd5a25460cdc')throw Error('unexpected compiled chunk');
const legacy=(await import(pathToFileURL(input))).t,fixed=(await import(pathToFileURL(file))).t;
function setup(g){const s=g.state;const [a,b]=s.villages;for(const v of s.villages){v.stock.food=100;v.stock.wood=100;v.stock.stone=40;v.stock.fiber=40;v.stock.hide=40;v.buildRestT=v.aggregateT=v.councilT=9999;for(const x of s.villages)v.relations[x.id]=-100;v.project=null;}a.relations[b.id]=0;b.stock.food=0;b.stock.wood=0;s.player.position={x:10000,y:0,z:10000};}
function next(g){g.catchUp(2);return g.state.caravans.map(c=>({id:c.id,from:c.fromId,to:c.toId,cargo:c.cargo}));}
function run(createGame,seed,worldV,code){const g=createGame({seed,mapId:'moontrail',worldV});g.command({type:'importSave',code,silent:true});if(g.state.caravans.length!==1||g.state.caravans[0].id!=='cv1')throw Error('import missing caravan');const seq=JSON.parse(g.serialize()).villageSeqs.caravan;setup(g);const list=next(g);return {seq,list,duplicates:list.length-new Set(list.map(c=>c.id)).size};}
let fail=0,rows=[];for(const seed of [7,42,77,123])for(const worldV of [1,2]){const g=legacy({seed,mapId:'moontrail',worldV});setup(g);const first=next(g);if(first.length!==1||first[0].id!=='cv1')throw Error('first allocation failed');g.command({type:'exportSave'});const a=run(legacy,seed,worldV,g.state.saveCode),b=run(fixed,seed,worldV,g.state.saveCode);rows.push({seed,worldV,first,a,b});if(a.list.length!==2||a.duplicates!==1||b.list.length!==2||b.duplicates!==0||b.list[1].id!=='cv2'||JSON.stringify(a.list.map(({id,...c})=>c))!==JSON.stringify(b.list.map(({id,...c})=>c)))fail++;}
console.log(JSON.stringify({cases:rows.length,fail,rows},null,2));if(fail)process.exitCode=1;

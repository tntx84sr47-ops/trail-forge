import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const here=fileURLToPath(new URL('.',import.meta.url));
const modulePath=here+'horse-gear-play-DbjdS2U1.js';
const raw=readFileSync(modulePath,'utf8');
const sha=s=>createHash('sha256').update(s).digest('hex');
const before='let o=Y(e,a.from);J(e,n.txId),delete i.packs[r];let s=0;';
const after='let o=Y(e,a.from);if(o&&o.stock[a.key]+a.qty>o.cap)return K(t,`toast.market_full`,void 0,r),`full`;J(e,n.txId),delete i.packs[r];let s=0;';
if(!process.argv[2]){
 if(raw.split(before).length!==2)throw Error('preimage');const candidate=raw.replace(before,after);if(candidate.replace(after,before)!==raw)throw Error('reverse');
 function run(mode){const p=spawnSync(process.execPath,['--experimental-default-type=module',fileURLToPath(import.meta.url),mode],{encoding:'utf8',timeout:30000});if(p.status!==0)throw Error(p.stderr);return JSON.parse(p.stdout);}
 let a,b;try{a=run('baseline');writeFileSync(modulePath,candidate);b=run('candidate');}finally{writeFileSync(modulePath,raw);}
 let fail=0;const rows=a.map((x,i)=>{const y=b[i];if(x.scenario==='full'){if(x.first.stock!==50||x.first.pack!==false||y.first.stock!==40||!y.first.pack||y.first.coins!==x.before.coins||y.first.used||y.retry.stock!==40||y.retry.pack||y.retry.coins!==10000||!y.retry.used)fail++;}else if(JSON.stringify(x)!==JSON.stringify(y)||x.first.pack||x.first.stock!==40||!x.first.used||x.first.total!==x.before.total)fail++;return {a:x,b:y};});
 console.log(JSON.stringify({cases:rows.length,fail,moduleSha:sha(raw),candidateSha:sha(candidate),rows},null,2));if(fail)process.exitCode=1;
}else{
 const {t:createGame}=await import('./create-game-DiBP3iiC.js');const rows=[];
 for(const seed of [7,42,77,123])for(const worldV of [1,2])for(const scenario of ['full','room','delivery']){
  const g=createGame({seed,mapId:'moontrail',worldV}),s=g.state,f=s.villages.find(v=>v.id==='forest'),t=s.villages.find(v=>v.id==='ridge');f.stock.wood=30;t.stock.wood=0;f.stockCap=t.stockCap=40;t.stock.coins=10000;s.coins=10000;s.player.position={...f.center,y:0};g.command({type:'packBuy',villageId:f.id,key:'wood',to:t.id,txId:'buy-test'});if(!s.market.packs[s.activeId])throw Error('buy failed');const pack=s.market.packs[s.activeId];
  f.stock.wood=scenario==='full'?40:30;if(scenario==='delivery'){t.stock.wood=30;s.player.position={...t.center,y:0};}
  const v=scenario==='delivery'?t:f;const read=()=>({stock:v.stock.wood,pack:!!s.market.packs[s.activeId],coins:s.coins,total:s.coins+f.stock.coins+t.stock.coins,used:s.market.seen.includes('finish-test')});const before=read();g.command({type:scenario==='delivery'?'packDeliver':'packCancel',txId:'finish-test'});const first=read();let retry=null;if(scenario==='full'&&first.pack){f.stock.wood=30;g.command({type:'packCancel',txId:'finish-test'});retry=read();}rows.push({seed,worldV,scenario,paid:pack.paid,before,first,retry});
 }console.log(JSON.stringify(rows));
}

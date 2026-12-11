import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {t as createGame} from './create-game-DiBP3iiC.js';
import {at as routes} from './horse-gear-play-DbjdS2U1.js';
const sha=p=>createHash('sha256').update(readFileSync(new URL(p,import.meta.url))).digest('hex');
if(sha('./create-game-DiBP3iiC.js')!=='169374fe430875b383160dc64c48856420129b33781e7b6908ddded136459de3'||sha('./horse-gear-play-DbjdS2U1.js')!=='2dae2aaa8174ed3017e09a58ad7ec40489c7400ddfebe36b868a18430dcf7a27')throw Error('wrong artifact');
let rows=[],fail=0,checks=0;const check=(v,msg)=>{checks++;if(!v){fail++;console.error(msg);}};
for(const seed of [7,42])for(const mapId of ['moontrail','florida'])for(const worldV of [1,2]){
 const g=createGame({seed,mapId,worldV}),s=g.state;
 const stockKeys=['wood','stone','fiber','food','hide','tools','goods'];
 const read=()=>({wallet:s.coins,lp:s.labor.points,coins:s.coins+s.villages.reduce((n,v)=>n+v.stock.coins,0),goods:Object.fromEntries(stockKeys.map(k=>[k,s.villages.reduce((n,v)=>n+v.stock[k],0)+(s.market.packs[s.activeId]?.key===k?s.market.packs[s.activeId].qty:0)]))});
 const initial=read(),legs=[];let stop='limit';const initialQuotes=routes(s,undefined,999);const initialFunded=initialQuotes.filter(q=>q.funded&&q.profit>0);
 for(let i=0;i<21;i++){
  if(s.labor.points<5){stop='labor';break;}
  const q=routes(s,undefined,999).find(q=>q.funded&&q.profit>0&&q.cost<=s.coins);if(!q){stop='no profitable funded affordable route';break;}
  const from=s.villages.find(v=>v.id===q.from),to=s.villages.find(v=>v.id===q.to);s.player.position={...from.center,y:0};const before=read();g.command({type:'packBuy',villageId:q.from,to:q.to,key:q.key,txId:'fresh-buy-'+i});const pack=s.market.packs[s.activeId];if(!pack){stop='buy refused';break;}
  check(read().coins===initial.coins,'buy coins');check(JSON.stringify(read().goods)===JSON.stringify(initial.goods),'buy goods');s.player.position={...to.center,y:0};g.command({type:'packDeliver',txId:'fresh-deliver-'+i});const after=read();check(after.coins===initial.coins,'deliver coins');check(JSON.stringify(after.goods)===JSON.stringify(initial.goods),'deliver goods');if(s.market.packs[s.activeId]){stop='delivery refused';break;}
  check(after.wallet-before.wallet===q.profit,'quote equals cash delta');legs.push({from:q.from,to:q.to,key:q.key,cost:q.cost,payout:q.payout,profit:after.wallet-before.wallet});
 }
 rows.push({seed,mapId,actualMap:s.mapId,worldV,initial,initialQuotes:initialQuotes.length,initialFunded:initialFunded.length,legs,stop,end:read()});
}
console.log(JSON.stringify({cases:rows.length,checks,fail,rows},null,2));if(fail)process.exitCode=1;

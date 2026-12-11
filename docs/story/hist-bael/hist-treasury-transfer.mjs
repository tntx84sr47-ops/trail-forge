import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {t as createGame} from './create-game-DiBP3iiC.js';
const sha=p=>createHash('sha256').update(readFileSync(new URL(p,import.meta.url))).digest('hex');
if(sha('./create-game-DiBP3iiC.js')!=='169374fe430875b383160dc64c48856420129b33781e7b6908ddded136459de3'||sha('./horse-gear-play-DbjdS2U1.js')!=='2dae2aaa8174ed3017e09a58ad7ec40489c7400ddfebe36b868a18430dcf7a27')throw Error('wrong artifact');
const rows=[];let checks=0,fail=0;const check=(ok,msg)=>{checks++;if(!ok){fail++;console.error(msg);}};
const oldNow=Date.now;Date.now=()=>1767225600000;
try{for(const seed of [7,42])for(const mapId of ['moontrail','florida'])for(const worldV of [1,2]){
 const g=createGame({seed,mapId,worldV}),s=g.state,f=s.villages.find(v=>v.id==='forest'),r=s.villages.find(v=>v.id==='ridge');
 const read=()=>({wallet:s.coins,sourceCoins:f.stock.coins,destCoins:r.stock.coins,sourceWood:f.stock.wood,destWood:r.stock.wood,bagWood:s.inventory.filter(x=>x.id==='wood').reduce((a,x)=>a+x.qty,0),totalCoins:s.coins+s.villages.reduce((a,v)=>a+v.stock.coins,0),seen:s.market.seen.slice()});
 const before=read(),buy={type:'villageTrade',villageId:f.id,side:'buy',key:'wood',amount:1,txId:'circulation-buy'},sell={type:'villageTrade',villageId:r.id,side:'sell',key:'wood',amount:1,txId:'circulation-sell'};
 s.player.position={...f.center,y:0};g.command(buy);const bought=read();const cost=before.wallet-bought.wallet;check(cost>0&&bought.sourceCoins-before.sourceCoins===cost,'buy coins');check(bought.sourceWood===before.sourceWood-1&&bought.bagWood===before.bagWood+1,'buy wood');check(bought.totalCoins===before.totalCoins,'buy conservation');g.command(buy);check(JSON.stringify(bought)===JSON.stringify(read()),'buy replay');
 s.player.position={...r.center,y:0};g.command(sell);const sold=read();const pay=sold.wallet-bought.wallet;check(pay>0&&bought.destCoins-sold.destCoins===pay,'sell coins');check(sold.destWood===bought.destWood+1&&sold.bagWood===before.bagWood,'sell wood');check(sold.totalCoins===before.totalCoins,'sell conservation');g.command(sell);check(JSON.stringify(sold)===JSON.stringify(read()),'sell replay');rows.push({seed,mapId,worldV,cost,pay,before,bought,sold});
}}finally{Date.now=oldNow;}
console.log(JSON.stringify({cases:rows.length,checks,fail,rows},null,2));if(fail)process.exitCode=1;

import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {t as createGame} from './create-game-DiBP3iiC.js';
import {at as routes,_t as market,it as payout,z as buy} from './horse-gear-play-DbjdS2U1.js';
const sha=p=>createHash('sha256').update(readFileSync(new URL(p,import.meta.url))).digest('hex');
if(sha('./create-game-DiBP3iiC.js')!=='169374fe430875b383160dc64c48856420129b33781e7b6908ddded136459de3'||sha('./horse-gear-play-DbjdS2U1.js')!=='2dae2aaa8174ed3017e09a58ad7ec40489c7400ddfebe36b868a18430dcf7a27')throw Error('wrong artifact');
let rows=[],checks=0,fail=0;const check=(ok,msg)=>{checks++;if(!ok){fail++;console.error(msg);}};
for(const seed of [7,42,77,123])for(const mapId of ['moontrail','florida'])for(const worldV of [1,2]){
 const g=createGame({seed,mapId,worldV}),s=g.state,initial=JSON.stringify(s),board=routes(s,undefined,999),sizes=[];
 for(const qty of [1,2,5,10]){let eligible=0,profitable=0,funded=0,affordable=0,best=null,listed=[];
  for(const f of s.villages)for(const t of s.villages){if(f.id===t.id||Math.hypot(f.center.x-t.center.x,f.center.z-t.center.z)<40)continue;const fm=market(s,f.id),tm=market(s,t.id);
   for(const key of ['wood','stone','fiber','food','hide','tools','goods']){if(fm.stock[key]-fm.reserve(key)<qty||tm.stock[key]+qty>tm.cap)continue;
    const cost=buy(fm,key,qty),pay=payout(fm,tm,key,qty),profit=pay-cost;eligible++;check(Number.isFinite(cost)&&Number.isFinite(pay)&&cost>=1&&pay>=0,'valid quotes');
    if(profit>0){profitable++;if(pay<=tm.stock.coins){funded++;if(cost<=s.coins){affordable++;if(!best||profit>best.profit)best={from:f.id,to:t.id,key,cost,pay,profit,qty};}}}
    if(qty===10)listed.push({from:f.id,to:t.id,key,cost,payout:pay,profit,funded:pay<=tm.stock.coins});
   }
  }
  if(qty===10){const pick=q=>({from:q.from,to:q.to,key:q.key,cost:q.cost,payout:q.payout,profit:q.profit,funded:q.funded});const sort=a=>a.map(x=>JSON.stringify(pick(x))).sort();check(JSON.stringify(sort(listed))===JSON.stringify(sort(board)),'exact board parity');}
  sizes.push({qty,eligible,profitable,funded,affordable,best});
 }
 check(JSON.stringify(s)===initial,'quotes pure');rows.push({seed,mapId,worldV,sizes});
}
console.log(JSON.stringify({cases:rows.length,checks,fail,rows},null,2));if(fail)process.exitCode=1;

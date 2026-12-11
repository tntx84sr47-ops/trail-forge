import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {t as createGame} from './create-game-DiBP3iiC.js';
import {pr as view} from './horse-gear-play-DbjdS2U1.js';
const sha=p=>createHash('sha256').update(readFileSync(new URL(p,import.meta.url))).digest('hex');
if(sha('./create-game-DiBP3iiC.js')!=='169374fe430875b383160dc64c48856420129b33781e7b6908ddded136459de3'||sha('./horse-gear-play-DbjdS2U1.js')!=='2dae2aaa8174ed3017e09a58ad7ec40489c7400ddfebe36b868a18430dcf7a27')throw Error('wrong artifact');
let checks=0,fail=0,rows=[],transactions=[],natural=[];
const check=(ok,label)=>{checks++;if(!ok){fail++;console.error(label);}};
const quote=(s,v)=>view(s,s.activeId,v.id).needs.map(({item,qty,got,pay,fair})=>({item,qty,got,pay,fair}));
for(const seed of [7,42,77,123])for(const mapId of ['moontrail','florida'])for(const worldV of [1,2]){
 const g=createGame({seed,mapId,worldV}),s=g.state;
 for(const v of s.villages){
  const orig={pop:v.population,coins:v.stock.coins,rel:v.relations.player};v.relations.player=0;
  const baseline=quote(s,v),value=baseline.reduce((n,w)=>n+w.qty*w.pay,0);
  natural.push({seed,mapId,worldV,village:v.id,pop:orig.pop.length,treasury:orig.coins,value,fullyFunded:value<=orig.coins,singleFunded:baseline.filter(w=>w.qty*w.pay<=orig.coins).length,oneFunded:baseline.filter(w=>w.pay<=orig.coins).length,count:baseline.length});
  for(const pop of [4,8,16,32,64])for(const treasury of [0,30,100,300]){
   v.population=Array.from({length:pop},(_,i)=>'review-'+i);v.stock.coins=treasury;
   const old=quote(s,v);check(JSON.stringify(old)===JSON.stringify(baseline),'population/treasury invariance');
   // Diagnostic projection only: one-period population snapshot and equal per-wish spending envelope.
   // No actual need quota changes or reservations; the current treasury is not household wealth.
   const scale=Math.min(2,Math.max(.5,pop/8)),envelope=Math.floor(treasury/Math.max(1,old.length));
   const proposed=old.map(w=>{const target=Math.min(40,Math.max(3,Math.round(80*scale/w.fair)));return {item:w.item,target,pay:w.pay,fundedQty:Math.min(target,Math.floor(envelope/w.pay))};});
   const projectedCost=proposed.reduce((n,w)=>n+w.fundedQty*w.pay,0);
   check(projectedCost<=treasury,'projection budget');check(proposed.every(w=>w.fundedQty>=0&&w.fundedQty<=w.target&&w.target>=3&&w.target<=40),'projection bounds');
   rows.push({seed,mapId,worldV,village:v.id,pop,treasury,oldValue:value,oldUnits:old.reduce((n,w)=>n+w.qty,0),projectedUnits:proposed.reduce((n,w)=>n+w.target,0),projectedCost,fundedUnits:proposed.reduce((n,w)=>n+w.fundedQty,0)});
  }
  v.population=orig.pop;v.stock.coins=orig.coins;if(orig.rel===undefined)delete v.relations.player;else v.relations.player=orig.rel;
 }
 const v=s.villages[0];v.relations.player=0;const w=quote(s,v)[0];if(w.qty<3)throw Error('wish too small');
 v.stock.coins=w.pay;s.player.position={...v.center,y:0};s.inventory.push({id:w.item,qty:w.qty});
 const read=()=>({wallet:s.coins,treasury:v.stock.coins,qty:s.inventory.filter(r=>r.id===w.item&&r.uid===undefined&&r.g===undefined&&r.dur===undefined).reduce((n,r)=>n+r.qty,0),got:quote(s,v).find(n=>n.item===w.item).got,rel:v.relations.player,seen:s.market.seen.slice()});
 const cmd=(qty,txId)=>g.command({type:'needDeliver',villageId:v.id,item:w.item,qty,txId});const initial=read();
 cmd(w.qty,'full');check(JSON.stringify(read())===JSON.stringify(initial),'unfunded full atomic');
 cmd(1,'partial');const partial=read();check(partial.wallet-initial.wallet===w.pay&&partial.treasury===0&&partial.qty===initial.qty-1&&partial.got===1,'one funded partial');
 cmd(w.qty-1,'remaining');check(JSON.stringify(read())===JSON.stringify(partial),'empty treasury atomic');
 v.stock.coins=(w.qty-1)*w.pay;const funded=read();cmd(w.qty-1,'remaining');const done=read();check(done.wallet-funded.wallet===(w.qty-1)*w.pay&&done.treasury===0&&done.qty===initial.qty-w.qty&&done.got===w.qty,'retry completes');check(done.rel===5,'completion relation');check(done.wallet+done.treasury===funded.wallet+funded.treasury,'retry coin conservation');cmd(w.qty-1,'remaining');check(JSON.stringify(read())===JSON.stringify(done),'replay');
 transactions.push({seed,mapId,worldV,village:v.id,item:w.item,qty:w.qty,pay:w.pay,initial,partial,funded,done});
}
console.log(JSON.stringify({checks,fail,rows,natural,transactions},null,2));if(fail)process.exitCode=1;

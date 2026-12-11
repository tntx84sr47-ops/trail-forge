import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {t as createGame} from './create-game-DiBP3iiC.js';
import {at as routes} from './horse-gear-play-DbjdS2U1.js';
const sha=p=>createHash('sha256').update(readFileSync(new URL(p,import.meta.url))).digest('hex');
if(sha('./create-game-DiBP3iiC.js')!=='169374fe430875b383160dc64c48856420129b33781e7b6908ddded136459de3'||sha('./horse-gear-play-DbjdS2U1.js')!=='2dae2aaa8174ed3017e09a58ad7ec40489c7400ddfebe36b868a18430dcf7a27')throw Error('wrong artifact');
let fail=0,rows=[],checks=0;
const assert=(ok,label)=>{checks++;if(!ok){fail++;console.error(label);}};
for(const seed of [7,42])for(const worldV of [1,2])for(const rank of [0,5])for(const cart of [false,true])for(const budget of [100,500,2000]){
 const g=createGame({seed,mapId:'moontrail',worldV}),s=g.state,f=s.villages.find(v=>v.id==='forest'),r=s.villages.find(v=>v.id==='ridge');
 f.stock.wood=r.stock.wood=30;f.stockCap=r.stockCap=40;f.stock.coins=r.stock.coins=budget;s.coins=1000;s.labor.points=100;s.skills.hero.trader=rank;s.skills.jacqueline.trader=0;s.cart=cart?{id:'review-cart',...f.center,y:0,yaw:0,hitchedHorseId:'review-horse'}:null;
 const pos=v=>{s.player.position={...v.center,y:0};if(s.cart)Object.assign(s.cart,v.center);};
 const read=()=>({wallet:s.coins,forestCoins:f.stock.coins,ridgeCoins:r.stock.coins,forestWood:f.stock.wood,ridgeWood:r.stock.wood,pack:s.market.packs[s.activeId]?.qty??0,lp:s.labor.points,seen:s.market.seen.slice()});
 const initial=read(),steps=[];let stop='limit';
 const inv=(v)=>{assert(v.wallet+v.forestCoins+v.ridgeCoins===1000+budget*2,'coin conservation');assert(v.forestWood+v.ridgeWood+v.pack===60,'wood conservation');assert(v.forestWood>=0&&v.forestWood<=40&&v.ridgeWood>=0&&v.ridgeWood<=40,'capacity');assert(v.wallet>=0&&v.forestCoins>=0&&v.ridgeCoins>=0&&v.lp>=0,'nonnegative balances');};
 for(let i=0;i<21;i++){
  const [a,b]=i%2?[r,f]:[f,r];pos(a);const before=read();const quote=routes(s,a.id,99).find(x=>x.to===b.id&&x.key==='wood');const buy='loop-buy-'+i,deliver='loop-deliver-'+i;
  g.drainEvents();g.command({type:'packBuy',villageId:a.id,key:'wood',to:b.id,txId:buy});const loaded=read();const buyEvents=g.drainEvents().filter(e=>e.type==='toast').map(e=>e.key);inv(loaded);
  if(!loaded.pack){assert(JSON.stringify(before)===JSON.stringify(loaded),'failed buy atomic');stop=buyEvents.at(-1)??'buy refused';break;}
  const paid=s.market.packs[s.activeId].paid;assert(loaded.lp===before.lp-5&&loaded.wallet===before.wallet-paid,'purchase receipt');
  g.command({type:'packBuy',villageId:a.id,key:'wood',to:b.id,txId:buy});assert(JSON.stringify(loaded)===JSON.stringify(read()),'repeat buy');g.drainEvents();
  pos(b);g.command({type:'packDeliver',txId:deliver});const done=read();const delEvents=g.drainEvents().filter(e=>e.type==='toast');inv(done);
  if(done.pack){assert(JSON.stringify(done)===JSON.stringify(loaded),'failed delivery atomic');stop=delEvents.at(-1)?.key??'delivery refused';break;}
  const pay=done.wallet-loaded.wallet;assert(done.lp===loaded.lp&&done.seen.includes(deliver)&&pay>=0,'delivery receipt');
  g.command({type:'packDeliver',txId:deliver});assert(JSON.stringify(done)===JSON.stringify(read()),'repeat delivery');g.drainEvents();
  if(i%2===1)assert(done.forestWood===30&&done.ridgeWood===30,'roundtrip stock');
  steps.push({i,paid,pay,profit:pay-paid,quoteFunded:quote?.funded??null,after:done});
 }
 const end=read();inv(end);rows.push({seed,worldV,rank,cart,budget,initial,steps,stop,end,profit:end.wallet-initial.wallet});
}
console.log(JSON.stringify({cases:rows.length,checks,fail,rows},null,2));if(fail)process.exitCode=1;

import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {t as createGame} from './create-game-DiBP3iiC.js';
import {lr as shopLedger} from './horse-gear-play-DbjdS2U1.js';
const sha=p=>createHash('sha256').update(readFileSync(new URL(p,import.meta.url))).digest('hex');
if(sha('./create-game-DiBP3iiC.js')!=='169374fe430875b383160dc64c48856420129b33781e7b6908ddded136459de3'||sha('./horse-gear-play-DbjdS2U1.js')!=='2dae2aaa8174ed3017e09a58ad7ec40489c7400ddfebe36b868a18430dcf7a27')throw Error('wrong build');
let checks=0,fail=0,rows=[];const check=(ok,msg)=>{checks++;if(!ok){fail++;console.error(msg);}};
const oldNow=Date.now;Date.now=()=>1767225600000;
try{for(const seed of [7,42,77,123])for(const mapId of ['moontrail','florida'])for(const worldV of [1,2]){
 const g=createGame({seed,mapId,worldV}),s=g.state,v=s.villages[0];v.stock.wood=12;v.project=null;v.stock.coins=100;v.stockCap=40;s.player.position={...v.center,y:0};
 const b={uid:'review-crate',id:'crate',mat:'wood',...v.center,y:0,rot:0,owner:s.activeId,access:'family',store:{slots:[]}};s.builds.push(b);
 const start=s.coins,total=()=>s.coins+s.villages.reduce((a,v)=>a+v.stock.coins,0)+(b.shop?.till??0),base=total(),bag=()=>s.inventory.filter(r=>r.id==='wood').reduce((a,r)=>a+r.qty,0),initialBag=bag();
 g.command({type:'villageTrade',villageId:v.id,side:'buy',key:'wood',amount:1,txId:'purchase'});const cost=start-s.coins;check(cost>2&&bag()===initialBag+1,'purchase');check(total()===base,'purchase coins');
 g.command({type:'shopOpen',uid:b.uid,name:'Review',txId:'open'});check(!!b.shop,'open');g.command({type:'shopPrice',uid:b.uid,item:'wood',price:2});g.command({type:'containerPut',uid:b.uid,item:'wood',qty:1,txId:'stock'});check(b.store.slots[0]?.qty===1&&bag()===initialBag,'stock');
 b.shop.t=-90;g.worldTick(.1);const sold=shopLedger(s,s.activeId);check(sold.income===2&&sold.sold===1&&sold.till===2&&b.store.slots.length===0,'sale');check(total()===base,'sale coins');
 const cashMargin=s.coins+b.shop.till-start;check(cashMargin===2-cost&&cashMargin<0&&sold.net===2,'net omits cost');
 g.command({type:'shopClose',uid:b.uid,txId:'close'});const closed=shopLedger(s,s.activeId);check(!b.shop&&closed.income===0&&s.coins-start===cashMargin,'close');check(total()===base,'close coins');const wallet=s.coins;g.command({type:'shopClose',uid:b.uid,txId:'close'});check(s.coins===wallet&&total()===base,'repeat close');
 g.command({type:'shopOpen',uid:b.uid,name:'Review',txId:'reopen'});const reopened=shopLedger(s,s.activeId);check(reopened.income===0&&reopened.sold===0&&reopened.till===0&&b.shop!==undefined,'reopen history');check(total()===base,'reopen coins');rows.push({seed,mapId,worldV,cost,sale:sold.income,cashMargin,ledgerNet:sold.net,reopenedIncome:reopened.income,reopenedSold:reopened.sold});
}}finally{Date.now=oldNow;}
console.log(JSON.stringify({cases:rows.length,checks,fail,rows},null,2));if(fail)process.exitCode=1;

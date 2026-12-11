import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {t as createGame} from './create-game-DiBP3iiC.js';
import {lr as shopLedger} from './horse-gear-play-DbjdS2U1.js';
const candidate=process.argv[2]==='candidate';
const sha=p=>createHash('sha256').update(readFileSync(new URL(p,import.meta.url))).digest('hex');
if(sha('./create-game-DiBP3iiC.js')!=='169374fe430875b383160dc64c48856420129b33781e7b6908ddded136459de3'||sha('./horse-gear-play-DbjdS2U1.js')!==(candidate?'f34d2c24bee4b7a619784f7c8916636ae00bd056393dd27aa157305d49e1b2e9':'2dae2aaa8174ed3017e09a58ad7ec40489c7400ddfebe36b868a18430dcf7a27'))throw Error('wrong artifact');
let checks=0,fail=0,rows=[];const check=(ok,msg)=>{checks++;if(!ok){fail++;console.error(msg);}};
for(const seed of [7,42])for(const mapId of ['moontrail','florida'])for(const worldV of [1,2])for(const price of [3,4])for(const mode of ['batch','single']){
 const g=createGame({seed,mapId,worldV}),s=g.state,v=s.villages[0];v.stock.wood=0;v.stock.coins=100;v.stockCap=40;v.project=null;v.aggregateT=v.councilT=v.buildRestT=9999;s.player.position={...v.center,y:0};
 const b={uid:'review-crate',id:'crate',mat:'wood',...v.center,y:0,rot:0,owner:s.activeId,access:'family',shopLvl:1,store:{slots:[{id:'wood',qty:10}]}};s.builds.push(b);
 const total=()=>s.coins+s.villages.reduce((a,v)=>a+v.stock.coins,0)+(b.shop?.till??0),base=total(),startWallet=s.coins;
 g.command({type:'shopOpen',uid:b.uid,name:'Pay review',txId:'open'});g.command({type:'shopPrice',uid:b.uid,item:'wood',price});g.command({type:'shopHire',uid:b.uid,txId:'hire'});
 const keeper=b.shop?.keeper;if(!keeper)throw Error('hire failed '+JSON.stringify({seed,mapId,worldV}));const n=s.npcs.find(n=>n.id===keeper);check(n?.shopKeep===b.uid,'keeper marker');
 const parts=mode==='batch'?[10]:Array(10).fill(1);let sold=0;
 for(const part of parts){const dt=part*90/(2.25*(2-price/4));b.shop.t=s.simTime-dt-.01;g.worldTick(.001);sold+=part;check(b.shop.sold===sold,'sold '+JSON.stringify({seed,mapId,worldV,price,mode,sold,actual:b.shop.sold}));check(total()===base,'coin conservation');check(b.shop.keeper===keeper&&n.shopKeep===b.uid,'keeper retained');if(candidate)check(b.shop.keeperPayRemainder===sold*price%10,'remainder');}
 const l=shopLedger(s,s.activeId),cut=candidate||mode==='batch'?Math.floor(10*price*.1):10*Math.floor(price*.1);check(l.cut===cut&&l.npc===price*10-cut&&l.till===price*10-cut,'ledger');check(v.stock.coins===100-price*10+cut,'treasury');check(l.sold===10&&b.store.slots.length===0,'empty shelf');
 g.command({type:'shopFire',uid:b.uid,txId:'fire'});check(!b.shop.keeper&&!n.shopKeep&&b.shop.keeperPayRemainder===undefined,'fire');g.command({type:'shopTill',uid:b.uid,txId:'collect'});check(s.coins===startWallet+price*10-cut&&b.shop.till===0&&total()===base,'collect');g.command({type:'shopTill',uid:b.uid,txId:'collect'});check(s.coins===startWallet+price*10-cut&&total()===base,'repeat collect');
 rows.push({seed,mapId,worldV,price,mode,keeper,gross:price*10,cut,net:l.npc,treasury:v.stock.coins});
}
console.log(JSON.stringify({cases:rows.length,checks,fail,rows},null,2));if(fail)process.exitCode=1;

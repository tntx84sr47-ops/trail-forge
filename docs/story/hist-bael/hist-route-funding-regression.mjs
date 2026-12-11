import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const here=fileURLToPath(new URL('.',import.meta.url));
const modulePath=here+'horse-gear-play-DbjdS2U1.js';
const raw=readFileSync(modulePath,'utf8');
const sha=s=>createHash('sha256').update(s).digest('hex');
const edits=[['function Pp(e,t,n=5){let r=[],i=e.villages.map(e=>e.id);','function Pp(e,t,n=5){let r=[],i=e.villages.map(e=>e.id),buyBonus=Cp(e),haulBonus=Math.min(.5,_e(e).price+(Ap(e,e.activeId)?jr:0));'],['let o=wp(t,e,10),s=Np(t,i,e);','let o=wp(t,e,10,buyBonus),s=Math.floor(Np(t,i,e)*(1+haulBonus));'],['if(!X(n,Np(i,n,a)))return K(t,`toast.pack_no_dest_coins`','if(!X(n,Math.floor(Np(i,n,a)*(1+Math.min(.5,_e(e).price+(Ap(e,r)?jr:0))))))return K(t,`toast.pack_no_dest_coins`']];
if(!process.argv[2]){
 if(sha(raw)!=='2dae2aaa8174ed3017e09a58ad7ec40489c7400ddfebe36b868a18430dcf7a27')throw Error('wrong build');
 let candidate=raw;for(const [a,b] of edits){if(candidate.split(a).length!==2)throw Error('preimage '+a);candidate=candidate.replace(a,b);}let reverse=candidate;for(const [a,b] of edits.slice().reverse())reverse=reverse.replace(b,a);if(reverse!==raw)throw Error('reverse');
 function run(mode){const p=spawnSync(process.execPath,['--experimental-default-type=module',fileURLToPath(import.meta.url),mode],{encoding:'utf8',timeout:60000,maxBuffer:4*1024*1024});if(p.status!==0)throw Error(p.stderr);return JSON.parse(p.stdout);}
 let a,b;try{a=run('baseline');writeFileSync(modulePath,candidate);b=run('candidate');}finally{writeFileSync(modulePath,raw);}
 let fail=0,blocked=0,controls=0;const rows=a.map((x,i)=>{const y=b[i];const shortage=x.budget==='base'&&x.expected>x.base;
  if(x.base!==y.base||x.expected!==y.expected||x.expectedCost!==y.expectedCost||!x.quote.funded||!x.loaded.pack||x.loaded.coins!==10000-x.expectedCost||x.loaded.total!==x.initial.total||x.quote.payout!==x.base||y.quote.payout!==x.expected||y.quote.cost!==x.expectedCost||y.quote.funded===shortage)fail++;
  if(shortage){blocked++;if(x.delivered.pack!==true||x.delivered.used||x.delivered.coins!==x.loaded.coins||x.delivered.stock!==30||y.loaded.pack||y.loaded.coins!==10000||y.loaded.buyUsed||y.loaded.labor!==y.initial.labor||y.loaded.sourceStock!==30||y.delivered!==null)fail++;}
  else{controls++;if(JSON.stringify(x.loaded)!==JSON.stringify(y.loaded)||JSON.stringify(x.delivered)!==JSON.stringify(y.delivered)||!x.delivered.used||x.delivered.pack||x.delivered.stock!==40||x.delivered.coins!==10000-x.expectedCost+x.expected||x.delivered.total!==x.initial.total)fail++;}
  if(shortage&&(!x.retry||x.retry.pack||!x.retry.used||x.retry.stock!==40||x.retry.coins!==10000-x.expectedCost+x.expected||x.retry.total!==x.initial.total+x.expected-x.base))fail++;
  return {a:x,b:y};});
 console.log(JSON.stringify({cases:rows.length,fail,blocked,controls,moduleSha:sha(raw),candidateSha:sha(candidate),rows},null,2));if(fail)process.exitCode=1;
}else{
 const {t:createGame}=await import('./create-game-DiBP3iiC.js');const {at:routes,_t:market,it:payout,z:buy,Q:marketBonus}=await import('./horse-gear-play-DbjdS2U1.js');const rows=[];
 for(const seed of [7,42,77,123])for(const worldV of [1,2])for(const rank of [0,5])for(const cart of [false,true])for(const budget of ['base','full']){
  const g=createGame({seed,mapId:'moontrail',worldV}),s=g.state,f=s.villages.find(v=>v.id==='forest'),t=s.villages.find(v=>v.id==='ridge');f.stock.wood=30;t.stock.wood=30;f.stockCap=t.stockCap=40;f.stock.coins=100;s.coins=10000;s.player.position={...f.center,y:0};s.skills.hero.trader=rank;s.skills.jacqueline.trader=0;s.cart=cart?{id:'review-cart',...f.center,y:0,yaw:0,hitchedHorseId:'review-horse'}:null;
  const base=payout(market(s,f.id),market(s,t.id),'wood');const expected=Math.floor(base*(1+Math.min(.5,rank*.05+(cart?.1:0))));const expectedCost=buy(market(s,f.id),'wood',10,marketBonus(s));t.stock.coins=budget==='base'?base:expected;
  const quote=routes(s,f.id,99).find(r=>r.to===t.id&&r.key==='wood');if(!quote)throw Error('missing quote');
  const read=()=>({stock:t.stock.wood,sourceStock:f.stock.wood,pack:!!s.market.packs[s.activeId],coins:s.coins,total:s.coins+f.stock.coins+t.stock.coins,labor:s.labor.points,used:s.market.seen.includes('deliver-test'),buyUsed:s.market.seen.includes('buy-test')});const initial=read();g.command({type:'packBuy',villageId:f.id,key:'wood',to:t.id,txId:'buy-test'});const loaded=read();let delivered=null,retry=null;
  if(loaded.pack){s.player.position={...t.center,y:0};if(s.cart)Object.assign(s.cart,t.center);g.command({type:'packDeliver',txId:'deliver-test'});delivered=read();if(delivered.pack){t.stock.coins=expected;g.command({type:'packDeliver',txId:'deliver-test'});retry=read();}}
  rows.push({seed,worldV,rank,cart,budget,base,expected,expectedCost,quote,initial,loaded,delivered,retry});
 }console.log(JSON.stringify(rows));
}

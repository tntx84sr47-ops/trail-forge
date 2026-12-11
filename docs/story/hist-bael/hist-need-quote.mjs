import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const file=new URL('./horse-gear-play-DbjdS2U1.js',import.meta.url),raw=readFileSync(file,'utf8');
const sha=s=>createHash('sha256').update(s).digest('hex');
const before='if(!c)return`done`;if(a>c.qty-c.got)return`bad`;';
const after='if(!c)return`done`;if((r.expectedPeriod!==void 0||r.expectedPay!==void 0)&&(r.expectedPeriod!==Qo(t.simTime)||r.expectedPay!==c.pay))return`bad`;if(a>c.qty-c.got)return`bad`;';
if(!process.argv[2]){
 if(sha(raw)!=='2dae2aaa8174ed3017e09a58ad7ec40489c7400ddfebe36b868a18430dcf7a27'||raw.split(before).length!==2)throw Error('preimage');
 const cand=raw.replace(before,after);if(cand.replace(after,before)!==raw)throw Error('reverse');
 const run=mode=>{const p=spawnSync(process.execPath,['--experimental-default-type=module',fileURLToPath(import.meta.url),mode],{encoding:'utf8',timeout:60000,maxBuffer:8*1024*1024});if(p.status!==0)throw Error(p.stderr);return JSON.parse(p.stdout);};
 let a,b;try{a=run('baseline');writeFileSync(file,cand);b=run('candidate');}finally{writeFileSync(file,raw);}
 let fail=0;for(let i=0;i<a.rows.length;i++){const x=a.rows[i],y=b.rows[i];if(x.scenario.startsWith('stale')){if(!x.accepted||y.accepted||!y.retryAccepted||!y.rejectedAtomic)fail++;}else if(JSON.stringify(x)!==JSON.stringify(y)||!x.accepted)fail++;}
 console.log(JSON.stringify({cases:a.rows.length,checks:a.checks+b.checks+a.rows.length,fail,originalSha:sha(raw),candidateSha:sha(cand),a,b},null,2));if(fail)process.exitCode=1;
}else{
 const {t:createGame}=await import('./create-game-DiBP3iiC.js');const {pr:view}=await import('./horse-gear-play-DbjdS2U1.js');const candidate=process.argv[2]==='candidate';
 let checks=0,fail=0,rows=[];const check=(ok,msg)=>{checks++;if(!ok){fail++;console.error(msg);}};
 for(const seed of [7,42,77,123])for(const mapId of ['moontrail','florida'])for(const worldV of [1,2])for(const scenario of ['stale-period','stale-price','current','legacy']){
  const g=createGame({seed,mapId,worldV}),s=g.state;let v,w,now;
  for(const vil of s.villages){vil.relations.player=scenario==='stale-price'?60:0;s.simTime=0;const old=view(s,s.activeId,vil.id).needs;
   s.simTime=scenario==='stale-price'?0:3600;vil.relations.player=0;const next=view(s,s.activeId,vil.id).needs;
   const hit=old.find(a=>next.some(b=>b.item===a.item&&(scenario!=='stale-price'||a.pay!==b.pay)));if(hit){v=vil;w=hit;now=next.find(b=>b.item===hit.item);break;}}
  if(!v)throw Error('no overlap '+JSON.stringify({seed,mapId,worldV,scenario}));
  v.stock.coins=10000;s.player.position={...v.center,y:0};s.inventory.push({id:w.item,qty:2});
  const read=()=>({coins:s.coins,treasury:v.stock.coins,qty:s.inventory.filter(r=>r.id===w.item&&r.uid===undefined&&r.g===undefined&&r.dur===undefined).reduce((a,r)=>a+r.qty,0),progress:view(s,s.activeId,v.id).needs.find(n=>n.item===w.item).got,relation:v.relations.player,seen:s.market.seen.slice()});
  const initial=read(),period=Math.floor(s.simTime/3600),command={type:'needDeliver',villageId:v.id,item:w.item,qty:1,txId:'quote-test',...(scenario==='legacy'?{}:{expectedPeriod:scenario==='stale-period'?0:period,expectedPay:scenario==='stale-price'?w.pay:now.pay})};
  g.command(command);const first=read();const accepted=first.seen.includes(command.txId),stale=scenario.startsWith('stale');const rejectedAtomic=JSON.stringify(first)===JSON.stringify(initial);let retryAccepted=false;
  if(candidate&&stale){check(!accepted&&rejectedAtomic,'stale atomic');g.command({...command,expectedPeriod:period,expectedPay:now.pay});retryAccepted=read().seen.includes(command.txId);check(retryAccepted,'retry');}else check(accepted,'accepted');
  const final=read();check(final.coins-initial.coins===now.pay&&initial.treasury-final.treasury===now.pay,'coins');check(final.qty===initial.qty-1&&final.progress===initial.progress+1,'goods progress');check(final.coins+final.treasury===initial.coins+initial.treasury,'conserve');
  g.command({...command,expectedPeriod:period,expectedPay:now.pay});check(JSON.stringify(read())===JSON.stringify(final),'replay');
  rows.push({seed,mapId,worldV,scenario,village:v.id,item:w.item,oldPay:w.pay,livePay:now.pay,period,accepted,rejectedAtomic,retryAccepted,initial,final});
 }
 console.log(JSON.stringify({checks,fail,rows}));if(fail)process.exitCode=1;
}

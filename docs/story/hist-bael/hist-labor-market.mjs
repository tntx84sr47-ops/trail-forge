import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const f=new URL('./horse-gear-play-DbjdS2U1.js',import.meta.url),raw=readFileSync(f,'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
const a='e.villageId===n&&ms(e)&&!e.shopKeep',b='e.villageId===n&&ms(e)&&!e.shopKeep&&!e.cargo&&e.hold===void 0&&!((e.taskKind===`harvest`||e.taskKind===`yard`)&&(e.workT??0)>0)';
if(!process.argv[2]){
 if(sha(raw)!=='2dae2aaa8174ed3017e09a58ad7ec40489c7400ddfebe36b868a18430dcf7a27'||raw.split(a).length!==2)throw Error('preimage');const cand=raw.replace(a,b);if(cand.replace(b,a)!==raw)throw Error('reverse');
 const run=mode=>{const p=spawnSync(process.execPath,['--experimental-default-type=module',fileURLToPath(import.meta.url),mode],{encoding:'utf8',timeout:60000});if(p.status!==0)throw Error(p.stderr);return JSON.parse(p.stdout)};let x,y;try{x=run('baseline');writeFileSync(f,cand);y=run('candidate')}finally{writeFileSync(f,raw)};
 console.log(JSON.stringify({cases:x.rows.length,checks:x.checks+y.checks,fail:x.fail+y.fail,candidateSha:sha(cand),x,y},null,2));
}else{
 const {t:createGame}=await import('./create-game-DiBP3iiC.js');const candidate=process.argv[2]==='candidate';let checks=0,fail=0,rows=[];const check=(ok,msg)=>{checks++;if(!ok){fail++;console.error(msg)}};
 for(const seed of [7,42])for(const mapId of ['moontrail','florida'])for(const worldV of [1,2])for(const mode of ['idle','cargo','harvest','yard','hold','rest']){
  const g=createGame({seed,mapId,worldV}),s=g.state,v=s.villages.find(v=>v.id==='forest'),n=s.npcs.find(n=>n.villageId===v.id);s.npcs=[n];v.population=[n.id];Object.assign(n,{role:'adult',profession:'lumberjack',knockedOutT:0,hiredT:0,hostile:false,cargo:null,taskKind:'idle',workT:0});delete n.shopKeep;delete n.hold;
  const mk=uid=>({uid,id:'crate',mat:'wood',...v.center,y:0,rot:0,owner:s.activeId,access:'family',shopLvl:1,store:{slots:[]}});const A=mk('review-A'),B=mk('review-B');s.builds.push(A,B);s.player.position={...v.center,y:0};
  if(mode==='cargo')n.cargo={resource:'wood',amount:3};if(mode==='harvest'||mode==='yard'){n.taskKind=mode;n.workT=5}if(mode==='hold')n.hold={until:s.simTime+10};if(mode==='rest'){n.taskKind='yard';n.workT=-1.5}
  const cmd=(type,uid,txId)=>g.command({type,uid,txId,name:uid});cmd('shopOpen',A.uid,'openA');cmd('shopOpen',B.uid,'openB');const initialCoins=s.coins,initialStock=v.stock.coins;
  const snap=()=>({a:A.shop?.keeper??null,b:B.shop?.keeper??null,worker:n.shopKeep??null,cargo:structuredClone(n.cargo),work:n.workT,task:n.taskKind,hold:n.hold??null,coins:s.coins,treasury:v.stock.coins,seen:s.market.seen.slice()});const before=snap();cmd('shopHire',A.uid,'hireA');const first=snap();const blocked=candidate&&['cargo','harvest','yard','hold'].includes(mode);
  check(blocked?JSON.stringify(first)===JSON.stringify(before):first.a===n.id&&first.worker===A.uid,'first '+mode);check(JSON.stringify(first.cargo)===JSON.stringify(before.cargo)&&first.work===before.work&&first.task===before.task,'custody '+mode);
  // Controlled completion/release of fixture, not actual travel or job completion.
  n.cargo=null;n.workT=0;n.taskKind='idle';delete n.hold;
  if(blocked)cmd('shopHire',A.uid,'hireA');check(A.shop.keeper===n.id&&n.shopKeep===A.uid,'retry '+mode);
  const occupied=snap();cmd('shopHire',B.uid,'hireB');check(JSON.stringify(snap())===JSON.stringify(occupied),'competing hire '+mode);
  cmd('shopFire',A.uid,'fireA');check(!A.shop.keeper&&!n.shopKeep,'release '+mode);cmd('shopHire',B.uid,'hireB');check(B.shop.keeper===n.id&&n.shopKeep===B.uid,'same tx second hire '+mode);
  const hired=snap();cmd('shopHire',B.uid,'hireB');check(JSON.stringify(snap())===JSON.stringify(hired),'duplicate '+mode);cmd('shopClose',B.uid,'closeB');check(!B.shop&&!n.shopKeep,'close release '+mode);
  cmd('shopHire',A.uid,'hireAgain');check(A.shop.keeper===n.id&&n.shopKeep===A.uid,'rehire '+mode);check(s.coins===initialCoins&&v.stock.coins===initialStock,'no coin movement '+mode);rows.push({seed,mapId,worldV,mode,firstAccepted:!!first.a,firstClaimed:first.seen.includes('hireA')});
 }
 console.log(JSON.stringify({checks,fail,rows}));if(fail)process.exitCode=1;
}

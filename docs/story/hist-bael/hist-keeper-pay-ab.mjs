import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const file=new URL('./horse-gear-play-DbjdS2U1.js',import.meta.url),raw=readFileSync(file,'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
if(sha(raw)!=='2dae2aaa8174ed3017e09a58ad7ec40489c7400ddfebe36b868a18430dcf7a27')throw Error('wrong artifact');
const edits=[['d=e=>r.keeper?Math.floor(e*fs):0','d=e=>{if(!r.keeper)return 0;let t=(r.keeperPayRemainder??0)+e,n=Math.floor(t/10);return r.keeperPayRemainder=t%10,n}'],['i.shop.keeper=a.id,a.shopKeep=i.uid','i.shop.keeper=a.id,delete i.shop.keeperPayRemainder,a.shopKeep=i.uid'],['t.shop&&delete t.shop.keeper;','t.shop&&(delete t.shop.keeper,delete t.shop.keeperPayRemainder);']];
let cand=raw;for(const [a,b] of edits){if(cand.split(a).length!==2)throw Error('preimage');cand=cand.replace(a,b);}let rev=cand;for(const [a,b] of edits.slice().reverse())rev=rev.replace(b,a);if(rev!==raw)throw Error('reverse');
const run=mode=>{const p=spawnSync(process.execPath,['--experimental-default-type=module',fileURLToPath(new URL('./hist-keeper-pay.mjs',import.meta.url)),mode],{encoding:'utf8',timeout:30000});if(p.status!==0)throw Error(p.stderr);return JSON.parse(p.stdout);};
let a,b;try{a=run('baseline');writeFileSync(file,cand);b=run('candidate');}finally{writeFileSync(file,raw);}
let fail=0;for(let i=0;i<a.rows.length;i++){const x=a.rows[i],y=b.rows[i];if(x.mode==='batch'?JSON.stringify(x)!==JSON.stringify(y):x.cut!==0||y.cut!==y.price||y.net!==x.net-y.price||y.treasury!==x.treasury+y.price)fail++;}
console.log(JSON.stringify({cases:a.cases,checks:a.checks+b.checks+a.cases,fail,originalSha:sha(raw),candidateSha:sha(cand),a,b},null,2));if(fail)process.exitCode=1;

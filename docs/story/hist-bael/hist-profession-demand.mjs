import {readFileSync,writeFileSync,unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
const dir=new URL('.',import.meta.url),file=new URL('create-game-DiBP3iiC.js',dir),raw=readFileSync(file,'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
if(sha(raw)!=='169374fe430875b383160dc64c48856420129b33781e7b6908ddded136459de3')throw Error('wrong artifact');
const a='t&&(t.profession=`fisher`)}}function Zv(',b='t&&(t.profession=`fisher`)}if(e.foodDays<3&&!e.buildings.some(e=>e.type===`field`&&e.stage===`done`)&&!i.some(e=>e.profession===`hunter`||e.profession===`fisher`)){let e=i.find(e=>e.profession===`farmer`&&!((e.workT??0)>0));e&&(e.profession=`hunter`)}}function Zv(';
if(raw.split(a).length!==2)throw Error('anchor');const candidate=raw.replace(a,b);if(candidate.replace(b,a)!==raw)throw Error('reverse');
const files=['hist-role-hook.mjs','hist-role-hook-candidate.mjs'].map(n=>new URL(n,dir));const exports='\nexport { Xv as allocate, Zv as produce };\n';writeFileSync(files[0],raw+exports);writeFileSync(files[1],candidate+exports);
let checks=0,fail=0,rows=[];const check=(x,msg)=>{checks++;if(!x){fail++;console.error(msg);}};
try {const [old,neu]=await Promise.all(files.map(f=>import(f.href)));const g=old.t({seed:7,mapId:'moontrail',worldV:1});
const rng=seed=>({next:()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)});
for(const base of g.state.villages)for(const pop of [4,8,16,32])for(const fields of [0,1,2])for(const shore of [false,true])for(const foodDays of [0,2,8])for(const seed of [7,42,77,123])for(const initial of ['wood','farmer','mixed']){
 const v=structuredClone(base);v.project=null;v.foodDays=foodDays;v.threat=0;v.stock={wood:0,stone:0,fiber:0,hide:0,food:0,tools:0,goods:0,coins:0};v.stockCap=1000;v.buildings=Array.from({length:fields},(_,i)=>({id:'field'+i,type:'field',stage:'done',level:1}));
 const people=Array.from({length:pop},(_,i)=>({id:'fixture'+i,villageId:v.id,profession:initial==='wood'?'lumberjack':initial==='farmer'?'farmer':['farmer','builder','mason','forager','porter'][i%5],hiredT:0,knockedOutT:0,workT:0,cargo:null}));
 const run=mod=>{const vv=structuredClone(v),pp=structuredClone(people);mod.allocate(vv,pp,rng(seed),shore);mod.produce(vv,pp,120);return {roles:pp.map(p=>p.profession),food:vv.stock.food,wood:vv.stock.wood,stone:vv.stock.stone,fiber:vv.stock.fiber,hide:vv.stock.hide}};
 const x=run(old),y=run(neu),target=foodDays<3&&fields===0&&!x.roles.some(r=>r==='hunter'||r==='fisher')&&x.roles.includes('farmer');
 check(x.roles.length===pop&&y.roles.length===pop,'count');check([x,y].every(z=>[z.food,z.wood,z.stone,z.fiber,z.hide].every(n=>Number.isFinite(n)&&n>=0)),'stock');
 if(target){check(x.food===0&&y.food>0,'target food');check(x.roles.filter((r,i)=>r!==y.roles[i]).length===1,'single role');check(y.roles.filter(r=>r==='hunter').length===1,'one hunter');check(['wood','stone','fiber'].every(k=>x[k]===y[k]),'other production');}else check(JSON.stringify(x)===JSON.stringify(y),'control');
 rows.push({village:v.id,pop,fields,shore,foodDays,seed,initial,target,x,y});
}
}finally{for(const f of files)unlinkSync(f)}
const targets=rows.filter(r=>r.target),zero=rows.filter(r=>r.foodDays<3&&r.fields===0&&r.x.food===0),still=rows.filter(r=>r.foodDays<3&&r.fields===0&&r.y.food===0);console.log(JSON.stringify({cases:rows.length,checks,fail,targets:targets.length,zero:zero.length,still:still.length,examples:targets.slice(0,4),candidateSha:sha(candidate),rows},null,2));if(fail)process.exitCode=1;

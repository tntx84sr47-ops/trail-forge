import assert from 'node:assert/strict';
import {buildGoldenBatch,checkGoldenBatch} from './m37-golden-batch-plan.mjs';
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m);};
const camera={back:6.5,up:3.6,look:18,lookUp:1.2,fovY:60,near:.08,far:1600};
const meta={heightFile:'golden-height-v2-s42',n:251,cell:2,origin:[168,-52],bench:{contract:{camera},spots:[{name:'golden-camp',px:8.3205,pz:-5.547,heading:2.1588,gy:10.74},{name:'golden-river',px:242.58,pz:-42.0999,heading:1.8546,gy:5},{name:'golden-market',px:299.6594,pz:-94.8337,heading:1.931093,gy:5.68}]}};
const p={source_commit:'a'.repeat(40),world_commit:'b'.repeat(40),world_sha256:'c'.repeat(64),height_sha256:'d'.repeat(64),spec_sha256:'e'.repeat(64)};
const plan=buildGoldenBatch(meta,p);
check(plan.length===3&&plan.map(x=>x.expected.zone).join(',')==='camp,river,market','fixed route');
for(const item of plan){
 check(item.args.includes('--expect_driver=metal')&&item.args.includes('--expect_method=mobile'),'explicit backend');
 check(item.args.includes('--source_commit='+p.source_commit)&&item.args.includes('--world_commit='+p.world_commit),'explicit pins');
}
for(const [m,v] of [[{...meta,n:250},p],[{...meta,heightFile:'other'},p],[{...meta,origin:[0]},p],[{...meta,bench:{...meta.bench,spots:[...meta.bench.spots].reverse()}},p],[{...meta,bench:{...meta.bench,contract:{camera:{...camera,near:0}}}},p],[meta,{...p,source_commit:'bad'}],[meta,{...p,height_sha256:'bad'}]]){
 let failed=false;try{buildGoldenBatch(m,v);}catch{failed=true;}check(failed,'invalid input');
}
const results=plan.map(item=>({id:item.id,width:1280,height:720,evidence:{status:'REVIEWABLE'},report:{...item.expected,viewport:'(1280,720)',engine:'4.5',adapter:'synthetic',device:'synthetic',build:'test'}}));
const good=checkGoldenBatch(plan,results);
check(good.status==='REVIEWABLE'&&!good.visualAccepted&&!good.deviceAccepted,'review only');
check(checkGoldenBatch(plan,results.slice(0,2)).status==='INCOMPLETE','missing set');
for(const k of ['spot','zone','hour','weather','tier','static_sky_requested','settle_frames','world','world_sha256','height_sha256','spec_sha256','source_commit','world_commit','method','driver','engine','adapter','device','viewport','build']){
 const bad=results.map((r,i)=>i===1?{...r,report:{...r.report,[k]:'wrong'}}:r);
 check(checkGoldenBatch(plan,bad).status==='REJECTED','mismatch '+k);
}
for(const bad of [{...results[1],id:'other'},{...results[1],width:1},{...results[1],height:0},{...results[1],evidence:{status:'REJECTED'}},{...results[1],report:{...results[1].report,camera_contract:{...camera,fovY:61}}},{...results[1],report:{...results[1].report,spot_ground_y:6}}]){
 check(checkGoldenBatch(plan,[results[0],bad,results[2]]).status==='REJECTED','bad capture');
}
console.log(JSON.stringify({suite:'M37 Golden batch plan',checks,status:'PASS',scope:'synthetic report consistency only'}));

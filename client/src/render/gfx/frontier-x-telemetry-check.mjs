import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newFrontierSession,advanceFrontier,frontierAdmission} from './frontier-x-policy.mjs';
const spec=JSON.parse(readFileSync(new URL('../../../../data/art/frontier-x-v1.json',import.meta.url),'utf8'));
const ctx={optIn:true,platform:'macOS',backend:'Metal',wd4Accepted:true,m38Accepted:true,rollbackReady:true,maxShadowTextureSize:8192,verifiedFeatures:['shadow4096','localShadow2','volumetricFog','screenSpaceReflections','supersample125'],thermal:'nominal',memoryPressure:'normal',freeWorkingSetMiB:1024,mode:'interactive'};
let checks=0;const ok=(x,m)=>{assert.ok(x,m);checks++;};
function run(s,start,extra={},patch={}){
 return advanceFrontier(spec,s,{...ctx,nowSeconds:start+30,...extra},{start,end:start+30,p95Ms:13,p99Ms:19,over33Fraction:0,over50Fraction:0,fps:60,complete:true,...patch});
}
function warm(n=4){let s=newFrontierSession();for(let i=0;i<n;i++)s=run(s,i*30).state;return s;}
const active=warm();ok(active.step===1,'setup');
let s=warm(3);ok(s.goodSeconds===90,'interactive history');
let r=run(s,90,{mode:'cinematic'},{fps:30,p95Ms:23,p99Ms:34});
ok(r.state.step===0&&r.state.goodSeconds===30,'mode switch does not borrow headroom');
r=run(r.state,120);ok(r.state.goodSeconds===30&&r.state.step===0,'reverse switch resets credit');
s=warm(3);r=run(s,90.5);ok(r.state.step===0&&r.state.goodSeconds===30,'gap resets headroom');
r=run(s,90,{},{over33Fraction:.009});ok(r.state.step===0&&r.state.goodSeconds===0,'near-limit tail cannot promote');
r=run(s,90,{},{over33Fraction:.004});ok(r.state.step===1,'tail margin can promote');
r=run(active,120,{},{over33Fraction:0,over50Fraction:.001});ok(r.action==='restore-validated-baseline'&&r.state.locked,'impossible tail metrics rejected');
ok(run(active,120,{mode:'invalid'}).state.locked,'invalid mode rollback');
ok(frontierAdmission(spec,{...ctx,optIn:'true'})==='not-opted-in','strict opt-in');
for(const optIn of [undefined,null,0,'false',1]){const x=run(active,120,{optIn});ok(x.state.locked&&x.action==='restore-validated-baseline','invalid opt-in rollback');ok(run(x.state,150,{optIn}).state.locked,'invalid input cannot rearm');ok(!run(x.state,150,{optIn:false}).state.locked,'explicit off clears latch');}
r=run(active,120,{},{p95Ms:25,p99Ms:40});ok(r.state.badWindows===1,'first overloaded window');
r=run(r.state,150,{mode:'cinematic'},{fps:30,p95Ms:45,p99Ms:55});ok(r.state.locked&&r.action==='restore-validated-baseline','switch cannot hide consecutive overload');
let promotions=0,rollbacks=0;
for(let seed=0;seed<64;seed++){
 let state=newFrontierSession(),t=0;
 for(let i=0;i<100;i++){
  const x=(seed*7919+i*104729)%23,mode=x<7?'cinematic':'interactive',fps=mode==='cinematic'?30:60,critical=x===19;
  const q=run(state,t,{mode,thermal:critical?'critical':'nominal'},{fps,p95Ms:x===17?55:fps===30?23:13,p99Ms:x===17?70:fps===30?34:19});
  ok(q.state.step>=0&&q.state.step<spec.steps.length,'valid stage');
  if(critical||state.locked)ok(q.state.step===0&&q.state.locked,'safety latch');
  if(q.action==='promote'){promotions++;ok(q.state.step===state.step+1&&!q.state.locked,'one step');}
  if(q.action==='restore-validated-baseline')rollbacks++;
  ok(q.profile!=='x-cinema'||mode==='cinematic','cinema explicit');
  state=q.state;t+=30;
 }
}
console.log(JSON.stringify({suite:'Frontier X telemetry hardening',checks,promotions,rollbacks,synthetic:true,visualAccepted:false,deviceAccepted:false}));

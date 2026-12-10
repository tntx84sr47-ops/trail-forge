import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newFrontierSession,frontierAdmission,advanceFrontier} from './frontier-x-policy.mjs';
const spec=JSON.parse(readFileSync(new URL('../../../../data/art/frontier-x-v1.json',import.meta.url),'utf8'));
const ctx={optIn:true,platform:'macOS',backend:'Metal',wd4Accepted:true,m38Accepted:true,rollbackReady:true,maxShadowTextureSize:8192,verifiedFeatures:['shadow4096','localShadow2','volumetricFog','screenSpaceReflections','supersample125'],thermal:'nominal',memoryPressure:'normal',freeWorkingSetMiB:1024,mode:'interactive'};
let checks=0;const check=(x,label)=>{checks++;assert.ok(x,label);};
const win=(start,extra={})=>({start,end:start+30,p95Ms:13,p99Ms:19,over33Fraction:0,over50Fraction:0,fps:60,complete:true,...extra});
const run=(state,start,extra={},wExtra={})=>advanceFrontier(spec,state,{...ctx,nowSeconds:start+30,...extra},win(start,wExtra));
check(frontierAdmission(spec,ctx)===null,'valid admission');
for(const [extra,why] of [[{optIn:false},'not-opted-in'],[{platform:'Windows'},'backend'],[{backend:'Vulkan'},'backend'],[{wd4Accepted:false},'acceptance'],[{m38Accepted:false},'acceptance'],[{rollbackReady:false},'acceptance'],[{maxShadowTextureSize:2048},'texture-limit'],[{verifiedFeatures:[]},'feature-probe'],[{thermal:'fair'},'headroom'],[{memoryPressure:'warning'},'headroom'],[{freeWorkingSetMiB:511},'memory'],[{freeWorkingSetMiB:NaN},'memory']]){
 check(frontierAdmission(spec,{...ctx,...extra})===why,why);
}
let state=newFrontierSession(),out;
for(let start=0;start<120;start+=30){out=run(state,start);state=out.state;check(state.step===(start===90?1:0),'120s initial gate '+start);}
check(out.action==='promote','first promotion');
let first=state;
for(let start=120;start<240;start+=30){out=run(state,start);state=out.state;check(state.step===(start===210?2:1),'second staged promotion '+start);}
check(out.profile==='x-depth','depth stage');
let depth=state;
for(let start=240;start<480;start+=30){out=run(state,start);state=out.state;check(state.step===2,'never enter cinema automatically');}
check(out.reason==='cinematic-opt-in-required','cinema explicit');
state=depth;
for(let start=240;start<360;start+=30){out=run(state,start,{mode:'cinematic'},{fps:30,p95Ms:23,p99Ms:34});state=out.state;}
check(out.profile==='x-cinema','cinema promotion');
check(run(state,360).reason==='cinematic-opt-in-ended','exit cinema');
for(const extra of [{thermal:'serious'},{thermal:'critical'},{memoryPressure:'critical'},{deviceLost:true},{renderFailure:true},{backend:'Vulkan'},{verifiedFeatures:[]},{nowSeconds:1000}]){
 const r=run(first,120,extra);
 check(r.action==='restore-validated-baseline'&&r.state.locked&&r.state.step===0,'safety rollback '+JSON.stringify(extra));
 check(run(r.state,150).reason==='manual-rearm-required','latch');
 check(run(r.state,150,{optIn:false}).state.locked===false,'explicit off resets latch');
}
out=run(first,120,{}, {p95Ms:24,p99Ms:40});check(out.state.step===1&&out.state.badWindows===1,'one bad window');
out=run(out.state,150,{}, {p95Ms:24,p99Ms:40});check(out.action==='restore-validated-baseline'&&out.state.locked,'two bad windows');
out=run(first,90);check(out.reason==='duplicate-window'&&out.state.step===1,'no duplicate telemetry');
out=run(first,120,{}, {complete:false});check(out.reason==='telemetry-missing','incomplete window');
state=newFrontierSession();for(let start=0;start<240;start+=30){out=run(state,start,{verifiedFeatures:['shadow4096']});state=out.state;}
check(state.step===1&&out.reason==='next-feature-unverified','partial renderer capability');
state=newFrontierSession();for(let start=0;start<240;start+=30){out=run(state,start,{}, {p95Ms:19,p99Ms:29});state=out.state;}
check(state.step===0,'meeting target alone is insufficient');
check(spec.defaultEnabled===false,'off by default');
console.log(JSON.stringify({suite:'Frontier X policy',checks,status:'PASS',scope:'synthetic telemetry, no device or renderer'}));

import assert from 'node:assert/strict';
import {marineBenchConfig,marineBenchFrame,marineBenchSummary,selectMarineRenderer} from './marine17-bench.mjs';
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m)},close=(a,b)=>Math.abs(a-b)<1e-8;
const query=x=>({get:k=>Object.hasOwn(x,k)?String(x[k]):null});
for(const fleet of [2,8,40])for(const moving of [0,1]){
 const a=marineBenchConfig(query({variant:'legacy',fleet,moving})),b=marineBenchConfig(query({variant:'candidate',fleet,moving}));
 for(let i=0;i<=1200;i++){const t=i/10,x=marineBenchFrame(a,t),y=marineBenchFrame(b,t);check(JSON.stringify(x)===JSON.stringify(y),'same fixture');check(x.boats.length===fleet,'count');check(new Set(x.boats.map(b=>b.id)).size===fleet,'unique ids');check(x.boats.every((b,j)=>b.z===((moving?3.5*t:0)-Math.floor(j/8)*9)),'canonical travel');}
}
for(const mode of ['legacy','candidate']){let counts={legacy:0,candidate:0},updates={legacy:0,candidate:0};const factories=Object.fromEntries(['legacy','candidate'].map(k=>[k,()=>{counts[k]++;return {update(){updates[k]++;}}}]));const a=selectMarineRenderer(mode,factories);for(let i=0;i<7200;i++)a.update();check(counts[mode]===1&&counts[mode==='legacy'?'candidate':'legacy']===0,'single constructor');check(updates[mode]===7200&&updates[mode==='legacy'?'candidate':'legacy']===0,'single updater');}
for(const [n,ms] of [[120,20],[600,1000/60],[600,1000/30]]){const a=marineBenchSummary(Array.from({length:n},()=>({ms,updateMs:2,calls:5,tris:2000})));check(close(a.meanFps,1000/ms)&&close(a.low1,1000/ms),'constant fps');check(close(a.p95,ms)&&close(a.p99,ms)&&close(a.meanUpdateMs,2),'percentiles');check(a.over33===(ms>33?n:0),'slow frames');}
const bad=marineBenchSummary([...Array.from({length:99},()=>({ms:10,updateMs:1,calls:4,tris:100})),{ms:100,updateMs:5,calls:8,tris:200}]);check(close(bad.meanFps,100000/1090)&&bad.p99===10&&bad.low1===10&&bad.over33===1,'stall retained');check(close(bad.meanCalls,4.04)&&close(bad.meanTriangles,101),'mean counters');
for(const x of [{variant:'both'},{fleet:100},{secs:0},{warmup:0},{px:3}]){let rejected=false;try{marineBenchConfig(query(x));}catch{rejected=true;}check(rejected,'invalid config');}
console.log('MARINE-17 PASS',checks);

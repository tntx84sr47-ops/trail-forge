// QA-C C3 readiness source replay; no actual browser. Run at repo root.
import {readFileSync} from 'node:fs';
async function run(s){
 const cut=(a,b)=>{const i=s.indexOf(a),j=b?s.indexOf(b,i+1):s.length;if(i<0||j<=i)throw Error('source layout changed '+a);return s.slice(i,j)};
 const ready=cut('export function whenSettled(','const running =').replace(/export /g,'').replace(/priority: Priority/g,'priority').replace(/: Promise<void>/g,'');
 const model=cut('let modelsInFlight =','export interface LoadState').replace(/export /g,'').replace(/: void|: string/g,'');
 const after=cut('export function afterFirstFrame()').replace(/\(window as unknown as \{ __tfLoad: LoadState \}\)/g,'window').replace(/export /g,'').replace(/: void|: LoadState/g,'');
 const load=cut('function load(url:','function img(').replace(/: string|: number|: Promise<Loaded>|: AssetEntry \| undefined|: Array<\(\) => Promise<Loaded>>|: unknown/g,'').replace(/import\.meta\.env\?\.BASE_URL/g,"'./'").replace(/\(m as \{ data\?: ArrayBufferView \}\)/g,'m').replace(/tries\[i\]!\(\)/g,'tries[i]()');
 const rows=[];
 for(const scenario of ['success','core-failed','two-models-one-failed','both-models-success']){
 let clock=0,nextId=0,timers=new Map(),running=new Map(),queue=[],pendingTranscodes=new Map(),inflight=new Map(),stats={requested:0,failed:0,bytes:0,ktx2:0,fallback:0,activeKeys:new Set()},window={};
 const failures=new Set(),sched=(fn,ms)=>{let id=++nextId;timers.set(id,{fn,t:clock+ms});return id};window.setTimeout=sched;window.clearTimeout=id=>timers.delete(id);
 const manager={itemStart(){},itemEnd(){},itemError(){}},enqueue=(pri,fn)=>{const id=++nextId;running.set(id,pri);return Promise.resolve().then(fn).finally(()=>running.delete(id))};
 const env={PRI:{core:0,near:1,far:2},pendingTranscodes,queue,running,setTimeout:sched,window,performance:{now:()=>clock},startBackgroundLoads:()=>{},THREE:{DefaultLoadingManager:manager},entryOf:()=>null,inflight,loaderStats:stats,document:{baseURI:'test'},URL:class{constructor(p){this.href=p}},withExt:(p,x)=>p,ktxBroken:false,ktx2:null,enqueue,fetchBytes:()=>{},fetchImage:async()=>{if(scenario==='core-failed')throw Error('simulated failure');return {width:2,height:2}},transcode:()=>{},initDone:Promise.resolve(),img:image=>({kind:'img',image,bytes:16}),console:{warn(){}},failures};
 const fn=new Function(...Object.keys(env),[ready,model,load,after,'return {trackModelLoads,afterFirstFrame,load,models:()=>modelsInFlight}'].join('\n'))(...Object.values(env));
 const flush=async()=>{for(let k=0;k<30;k++)await Promise.resolve()};const advance=async(ms)=>{const end=clock+ms;while(true){let due=[...timers].filter(([id,t])=>t.t<=end).sort((a,b)=>a[1].t-b[1].t)[0];if(!due)break;clock=due[1].t;timers.delete(due[0]);due[1].fn();await flush()}clock=end;await flush()};
 fn.trackModelLoads();if(scenario.includes('models')){manager.itemStart('a.glb');manager.itemStart('b.glb')}
 fn.load('./assets/ground/grass_meadow.jpg',0).catch(()=>{});await flush();fn.afterFirstFrame();await flush();
 if(scenario==='two-models-one-failed'){manager.itemError('a.glb');manager.itemEnd('a.glb')}else if(scenario==='both-models-success')manager.itemEnd('a.glb');
 await advance(100);const mid={ready:window.__tfLoad.coreReady,models:fn.models()};if(scenario.includes('models'))manager.itemEnd('b.glb');await advance(100);
 const final={...window.__tfLoad},failed=scenario.includes('failed');rows.push({scenario,mid,final,pass:final.coreReady===!failed&&(!failed||final.coreSettled===true)&&(!scenario.includes('models')||mid.ready===false&&mid.models===1)});
 }return {pass:rows.every(r=>r.pass),rows,limitations:'Mock transport/manager/timers, extracted source. Requires re-review if layout/state naming changes. Existing benchmark consumer and real browser lifecycle separate.'};
}
try{const r=await run(readFileSync('client/src/assets/loader.ts','utf8'));console.log(JSON.stringify(r,null,2));if(!r.pass)process.exitCode=1;}catch(e){console.error('QA-C source layout/runner blocked:',e);process.exitCode=2;}

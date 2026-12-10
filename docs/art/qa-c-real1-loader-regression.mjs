// REAL-1 QA-C source-only regression. Run at root: node docs/art/qa-c-real1-loader-regression.mjs
import {readFileSync} from 'node:fs';
const paths=['client/assets.config.mjs','client/scripts/asset-rules.mjs','client/src/assets/loader.ts'];
function extract(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+1);if(i<0||j<=i)throw Error('source layout changed: '+a);return s.slice(i,j)}
function compile(s,env,ret){return new Function(...Object.keys(env),s+'\nreturn '+ret)(...Object.values(env))}
async function run(src){
 const [config,rules,loader]=paths.map(p=>src[p]);
 const classify=compile(rules.replace(/export function/g,'function'),{},'classify');
 const cfg=compile(config.replace('export default','const config ='),{},'config');
 const sand=classify('assets/ground/sand_nor.jpg',cfg);
 const C1={pass:sand.op==='ktx2'&&sand.rule?.normal===true,op:sand.op};
 const load=extract(loader,'function load(url:','function img(').replace(/: string|: number|: Promise<Loaded>|: AssetEntry \| undefined|: Array<\(\) => Promise<Loaded>>|: unknown/g,'').replace(/import\.meta\.env\?\.BASE_URL/g,"'./'").replace(/\(m as \{ data\?: ArrayBufferView \}\)/g,'m').replace(/tries\[i\]!\(\)/g,'tries[i]()');
 const C2=[];
 for(const mode of ['original','webp','ktx','ktx-fallback']){
   let available=false,attempts=0;
   const key='assets/ground/rock_diff.jpg',hit=mode==='original'?null:{rel:key,e:{k:mode.startsWith('ktx')?1:undefined,w:1,o:0}};
   const env={entryOf:()=>hit,inflight:new Map(),loaderStats:{requested:0,failed:0,bytes:0,ktx2:0,fallback:0,activeKeys:new Set()},document:{baseURI:'mock'},URL:class{constructor(p){this.href=p}},withExt:(p,x)=>p.replace(/\.[^.]+$/,'.'+x),ktxBroken:false,ktx2:{},enqueue:(_p,fn)=>fn(),fetchBytes:async()=>{attempts++;if(!available||mode==='ktx-fallback')throw Error('mock transport');return new Uint8Array(16)},fetchImage:async()=>{attempts++;if(!available)throw Error('mock transport');return {width:2,height:2}},transcode:async()=>({mipmaps:[{data:new Uint8Array(16)}]}),pendingTranscodes:new Map(),initDone:Promise.resolve(),img:image=>({kind:'img',image,bytes:16}),console:{warn(){}}};
   const fn=compile(load,env,'load'),p1=fn(key,0),p2=fn(key,0),first=await Promise.allSettled([p1,p2]);const before=attempts;available=true;
   const next=await Promise.allSettled([fn(key,0),fn(key,0)]);const retry=attempts-before,after=attempts;const repeat=await Promise.allSettled([fn(key,0)]);
   C2.push({mode,pass:p1===p2&&first.every(x=>x.status==='rejected')&&next.every(x=>x.status==='fulfilled')&&repeat[0].status==='fulfilled'&&retry>0&&attempts===after,retry,recovered:next.every(x=>x.status==='fulfilled')});
 }
 const model=extract(loader,'let modelsInFlight =','export interface LoadState').replace(/export /g,'').replace(/: void|: string/g,'');
 const manager={itemStart(){},itemEnd(){},itemError(){}};
 const count=compile(model,{THREE:{DefaultLoadingManager:manager}},'{trackModelLoads,count:()=>modelsInFlight}');
 count.trackModelLoads();manager.itemStart('a.glb');manager.itemStart('b.glb');manager.itemError('a.glb');manager.itemEnd('a.glb');const mid=count.count();manager.itemEnd('b.glb');const C3model={pass:mid===1&&count.count()===0,pendingAfterOneErrorAndEnd:mid};
 return {C1,C2,C3model,pass:C1.pass&&C2.every(x=>x.pass)&&C3model.pass,limitations:'Source extraction, mock transport and manager. Not actual browser, GPU or native acceptance. C3 readiness and C4 separate acceptance.'};
}
try {const result=await run(Object.fromEntries(paths.map(p=>[p,readFileSync(p,'utf8')])));console.log(JSON.stringify(result,null,2));if(!result.pass)process.exitCode=1;}catch(e){console.error('QA-C source layout/runner blocked:',e);process.exitCode=2;}

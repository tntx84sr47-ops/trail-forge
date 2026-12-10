// Agent01 review-only acceptance fixture. No production source changes.
// Run from root: node coord/replies/chatgpt/AGENT01-MODEL-KIT-RETRY.mjs
// Replays exact orchestration with mocked loadOne. Not a GLTFLoader or browser test.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const src=readFileSync('client/src/render/models.ts','utf8');
const blob=createHash('sha1').update('blob '+Buffer.byteLength(src)+'\0').update(src).digest('hex');
if(blob!=='a91f20780d019b32fe944c555e93ffee771be2ce')throw Error('Source changed: re-review preimage');
const result=await (async()=>{
const old = "export function loadModelKit(): Promise<void> {\n  if (!loading) loading = Promise.all([...BUILDINGS.map((n) => loadOne(`./assets/village/${n}.glb`, n)), ...ROCKS.map((n) => loadOne(`./assets/rocks/${n}.glb`, n))]).then(() => { ready = true; }).catch((e) => { console.warn('model kit', e); });\n  return loading;\n}";
const replacement = "export function loadModelKit(): Promise<void> {\n  if (!loading) {\n    const jobs = [...BUILDINGS.map(name => ({ url: `./assets/village/${name}.glb`, name })),\n      ...ROCKS.map(name => ({ url: `./assets/rocks/${name}.glb`, name }))];\n    loading = Promise.all(jobs.map(async ({ url, name }) => {\n      for (let attempt = 0; attempt < 2; attempt++) {\n        try { await loadOne(url, name); return true; }\n        catch (e) { if (attempt === 1) console.warn('model kit', name, e); }\n      }\n      return false;\n    })).then(results => { ready = results.every(Boolean); });\n  }\n  return loading;\n}";
function check(v, label) { if (!v) throw Error(label); }
check(src.split(old).length === 2, 'exact preimage once');
const candidate=src.replace(old,replacement);
check(candidate.replace(replacement,old)===src,'exact text rollback');
function make(source,loadOne,warn) {
  const arrays=source.split('\n').filter(l=>/^const (BUILDINGS|ROCKS) = /.test(l)).map(l=>l.replace(' as const','')).join('\n');
  const load=source.match(/export function loadModelKit\(\): Promise<void> \{[\s\S]*?\n\}/)[0].replace('export function loadModelKit(): Promise<void>','function loadModelKit()');
  const ready=source.match(/export function modelKitReady\(\): boolean \{[^\n]*\}/)[0].replace('export function modelKitReady(): boolean','function modelKitReady()');
  return new Function('loadOne','console',arrays+'\nlet ready=false, loading=null;\n'+load+'\n'+ready+'\nreturn {loadModelKit,modelKitReady};')(loadOne,{warn});
}
const cases=[
  {name:'healthy',fail:{},wantReady:true,wantLoaded:10,wantAttempts:10,wantWarn:0},
  {name:'transient building',fail:{house_a:1},wantReady:true,wantLoaded:10,wantAttempts:11,wantWarn:0},
  {name:'transient rock',fail:{rock_b:1},wantReady:true,wantLoaded:10,wantAttempts:11,wantWarn:0},
  {name:'two transient',fail:{house_a:1,rock_c:1},wantReady:true,wantLoaded:10,wantAttempts:12,wantWarn:0},
  {name:'permanent rock',fail:{rock_b:99},wantReady:false,wantLoaded:9,wantAttempts:11,wantWarn:1},
  {name:'mixed failures',fail:{rock_a:99,house_c:1},wantReady:false,wantLoaded:9,wantAttempts:12,wantWarn:1},
  {name:'all fail',fail:Object.fromEntries(['house_a','house_b','house_c','hall','barn','workshop','tower','rock_a','rock_b','rock_c'].map(x=>[x,99])),wantReady:false,wantLoaded:0,wantAttempts:20,wantWarn:10}
];
const output=[];
for(const [mode,source] of [['baseline',src],['candidate',candidate]]) {
 for(const c of cases) {
   const attempts={},successes={},warnings=[];
   const kit=make(source,async (url,name)=>{attempts[name]=(attempts[name]||0)+1; if(attempts[name]<=(c.fail[name]||0))throw Error('injected'); successes[name]=(successes[name]||0)+1;}, (...args)=>warnings.push(args.map(String)));
   const first=kit.loadModelKit(),second=kit.loadModelKit();
   await first;await second;const third=kit.loadModelKit();await third;
   const actual={ready:kit.modelKitReady(),loaded:Object.keys(successes).length,attempts:Object.values(attempts).reduce((a,b)=>a+b,0),warnings:warnings.length,singleFlight:first===second&&second===third,successOnce:Object.values(successes).every(x=>x===1)};
   const pass=actual.ready===c.wantReady&&actual.loaded===c.wantLoaded&&actual.attempts===c.wantAttempts&&actual.warnings===c.wantWarn&&actual.singleFlight&&actual.successOnce;
   output.push({mode,name:c.name,...actual,pass});
 }
 // A permanently rejected asset must not resolve the kit before another pending request finishes.
 let release;const pending=new Promise(r=>{release=r});let settled=false;
 const kit=make(source,async (_url,name)=>{if(name==='rock_b')throw Error('injected');if(name==='house_a')await pending;},()=>{});
 const p=kit.loadModelKit();p.then(()=>{settled=true;});
 for(let i=0;i<12;i++)await Promise.resolve();
 const early=settled; release();await p;
 output.push({mode,name:'wait for slow sibling after rejection',early,pass:!early&&!kit.modelKitReady()});
}
check(output.filter(x=>x.mode==='candidate').every(x=>x.pass),'candidate failed');
return output;})();
console.log(JSON.stringify({blob,result},null,2));

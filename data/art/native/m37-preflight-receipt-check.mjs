import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {checkGoldenReceipt,parityContract,checkNativeReceipt,checkGodotVersion,checkGodotLog,godotProcessReceipt} from './m37-preflight-receipt.mjs';
const meta={n:251,origin:[168,-52],bench:{spots:['golden-camp','golden-river','golden-market'].map(name=>({name}))}};
const g={golden_load:true,mismatches:0,stable:true,n:251,origin:[168,-52],spots:meta.bench.spots.map(x=>x.name)};
const expected=Object.fromEntries(Array.from({length:28},(_,i)=>['v'+i,i]));
const fixture={schema:1,tolerance:2e-5,cases:Array.from({length:180},()=>({expected}))};
const contract=parityContract(fixture),n={suite:'M37 native parity and restore',checks:5280,failures:0,max_error:1e-6,scope:'headless state only, no visual or Metal proof'};
const log=x=>'Godot test log\n'+JSON.stringify(x)+'\n';
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++;};
const reject=(fn)=>{assert.throws(fn);checks++;};
ok(contract.components===5040&&contract.tolerance===2e-5,'fixture contract');
ok(checkGoldenReceipt(log(g),meta).golden_load===true,'golden valid');
ok(checkNativeReceipt(log(n),contract).checks===5280,'native valid');
ok(checkNativeReceipt(log({...n,max_error:0}),contract).max_error===0,'exact parity');
ok(checkNativeReceipt(log({...n,max_error:2e-5}),contract).max_error===2e-5,'boundary');
for(const bad of [{...g,n:250},{...g,origin:[0,-52]},{...g,origin:[168,-52,1]},{...g,spots:[...g.spots].reverse()},{...g,spots:g.spots.slice(1)},{...g,mismatches:1},{...g,stable:false},{...g,golden_load:false}])reject(()=>checkGoldenReceipt(log(bad),meta));
for(const bad of [{...n,checks:5040},{...n,checks:5040.5},{...n,max_error:-1},{...n,max_error:2.1e-5},{...n,max_error:null},{...n,failures:1},{...n,suite:'other'},{...n,scope:'native accepted'}])reject(()=>checkNativeReceipt(log(bad),contract));
for(const bad of ['', 'null\n[]\n{}',log(g)+log(g),log(g)+log({...g,golden_load:false})])reject(()=>checkGoldenReceipt(bad,meta));
for(const bad of ['',log(n)+log(n),log(n)+log({...n,failures:1})])reject(()=>checkNativeReceipt(bad,contract));
for(const bad of [{...fixture,schema:2},{...fixture,tolerance:.1},{...fixture,cases:fixture.cases.slice(1)},{...fixture,cases:fixture.cases.map(()=>({expected:{}}))},{...fixture,cases:fixture.cases.map(()=>({expected:{v:[1,2]}}))}])reject(()=>parityContract(bad));
// P0: exact version and fatal resource errors must not bypass the existing receipt gate.
for(const v of ['4.5.stable.official.876b29033','4.5.1.stable.official.f62fdbde1','4.6.stable.custom_build','4.5.0.stable','4.10.stable.official'])ok(checkGodotVersion(v+'\n').minor>=5,'supported stable version');
ok(checkGodotVersion('notice\r\n4.5.1.stable.official.f62fdbde1\r\n').patch===1,'CRLF version output');
for(const bad of ['','Godot Engine','4.4.1.stable.official','3.6.stable.official','5.0.stable','4.5.rc1.official','4.6.dev1.official','4.5.1.beta1','4.5.stable\n4.6.stable','4.5.stable\n4.5.stable','4.5.stable trailing junk'])reject(()=>checkGodotVersion(bad));
for(const line of ['SCRIPT ERROR: Invalid call','Parse Error: bad syntax','Failed to load script','ERROR: Failed loading resource: res://world.tscn','ERROR: Failed to load resource','ERROR: Error loading resource','ERROR: Failed to import asset'])reject(()=>checkGodotLog(log(g)+line));
ok(checkGodotLog('WARNING: optional renderer feature disabled\n'+log(g)),'benign warning and valid marker');
ok(checkGodotLog(log(n)),'native receipt without fatal error');
// Actual child-process termination tests (Node fixtures, never Godot).
const dir=mkdtempSync(join(tmpdir(),'m37-process-'));
try{
 const missing=spawnSync(join(dir,'missing-godot'),['--version'],{encoding:'utf8'});
 const m=godotProcessReceipt(missing);
 ok(m.status==='BLOCKED'&&m.error.code==='ENOENT'&&m.exitCode===null&&m.signal===null,'missing host retained');
 ok(m.error.message.includes('missing-godot'),'missing binary message');
 const child=(script,options={})=>spawnSync(process.execPath,['-e',script],{encoding:'utf8',timeout:5000,...options});
 const good=child('console.log("fixture")');
 ok(godotProcessReceipt(good).status==='EXIT_OK'&&good.stdout.trim()==='fixture','zero exit');
 const fail=child('console.error("fixture failure");process.exit(7)');
 ok(godotProcessReceipt(fail).status==='REJECTED'&&godotProcessReceipt(fail).exitCode===7&&fail.stderr.includes('fixture failure'),'nonzero exit');
 const timeout=godotProcessReceipt(child('setInterval(()=>{},100)',{timeout:100,killSignal:'SIGKILL'}));
 ok(timeout.status==='REJECTED'&&timeout.error.code==='ETIMEDOUT'&&timeout.signal==='SIGKILL','timeout retained');
 const overflow=godotProcessReceipt(child('process.stdout.write("x".repeat(65536))',{maxBuffer:1024}));
 ok(overflow.status==='REJECTED'&&overflow.error.code==='ENOBUFS','buffer overflow retained');
 if(process.platform!=='win32'){
  const signal=godotProcessReceipt(child('process.kill(process.pid,"SIGTERM")'));
  ok(signal.status==='REJECTED'&&signal.signal==='SIGTERM'&&signal.exitCode===null,'signal retained');
 }
}finally{rmSync(dir,{recursive:true,force:true});}
console.log(JSON.stringify({suite:'M37 strict preflight receipt',checks,status:'PASS',synthetic:true,visualAccepted:false,deviceAccepted:false}));

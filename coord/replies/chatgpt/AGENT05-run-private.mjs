// QA05 opt-in private full-game runner. No network, installs, pushes or deployment.
// Usage: node coord/replies/chatgpt/AGENT05-run-private.mjs <full clean checkout SHA>
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../../..');
const expected=process.argv[2]??'';
function fail(message){console.error(message);process.exit(2)}
function git(args){
  const r=spawnSync('git',args,{cwd:root,encoding:'utf8'});
  if(r.status!==0)fail('Git preflight failed: '+(r.stderr??''));
  return r.stdout.trim();
}
if(!/^[a-f0-9]{40}$/.test(expected))fail('Provide exact full checkout SHA');
const actual=git(['rev-parse','HEAD']);
if(actual!==expected)fail('Checkout mismatch: '+actual);
if(git(['status','--porcelain','--untracked-files=normal']))fail('Checkout must be clean');
const esbuild=path.join(root,'node_modules','esbuild','bin','esbuild');
const vitest=path.join(root,'node_modules','vitest','vitest.mjs');
if(!fs.existsSync(esbuild)||!fs.existsSync(vitest))fail('Existing locked dependencies required; no install attempted');
const baseline=[
 'tests/lead-save-safe-1.test.ts','tests/lead-save-safe-restore.test.ts',
 'tests/b1-room-backup.test.ts','tests/b1-room-restart.test.ts',
 'tests/k2-saves.test.ts','tests/items-i10.test.ts','tests/lead-start-capital.test.ts',
 'tests/lead-economy-parity.test.ts','tests/items-e02.test.ts'
];
if(!baseline.every(p=>fs.existsSync(path.join(root,p))))fail('Expected baseline suites missing');
// Preserve the repo's configured reporters (including its RPC guard).
// Fail closed if the default reporter changes shape; never accept exit 0 alone.
const expectedMinimum=[5,2,4,4,7,13,4,9,4];
function baselineEvidence(stdout,stderr){
 const lines=(stdout+'\n'+stderr).replace(/\x1b\[[0-9;]*m/g,'').split(/\r?\n/).map(x=>x.trim());
 const suites=baseline.map((file,i)=>{
   const prefix='✓ '+file+' (';
   const found=lines.filter(x=>x.startsWith(prefix));
   const match=found.length===1?found[0].slice(prefix.length).match(/^(\d+) tests?\)/):null;
   const passed=match?Number(match[1]):null;
   return {file,minimum:expectedMinimum[i],passed,complete:passed!==null&&passed>=expectedMinimum[i]};
 });
 const fileTotals=lines.map(x=>x.match(/^Test Files\s+(\d+) passed\s+\((\d+)\)$/)).filter(Boolean);
 const testTotals=lines.map(x=>x.match(/^Tests\s+(\d+) passed\s+\((\d+)\)$/)).filter(Boolean);
 const sum=suites.reduce((n,x)=>n+(x.passed??0),0);
 const complete=suites.every(x=>x.complete)&&fileTotals.length===1&&testTotals.length===1&&
   Number(fileTotals[0][1])===baseline.length&&Number(fileTotals[0][2])===baseline.length&&
   Number(testTotals[0][1])===sum&&Number(testTotals[0][2])===sum;
 return {complete,suites,sum};
}
const receiptDir=fs.mkdtempSync(path.join(os.tmpdir(),'qa05-private-receipt-'));
const tmp=fs.mkdtempSync(path.join(root,'.qa05-private-'));
const env={...process.env,CI:'1'};
delete env.TF_DATA;delete env.TF_TEST;
const receipt={sha:actual,node:process.version,started:new Date().toISOString(),steps:[]};
console.log('Receipt directory: '+receiptDir);
function run(name,cmd,args,timeout){
 const r=spawnSync(cmd,args,{cwd:root,env,encoding:'utf8',timeout,maxBuffer:64*1024*1024});
 fs.writeFileSync(path.join(receiptDir,name+'.stdout.log'),r.stdout??'');
 fs.writeFileSync(path.join(receiptDir,name+'.stderr.log'),r.stderr??'');
 const step={name,status:r.status,signal:r.signal,error:r.error?.message??null};
 receipt.steps.push(step);console.log(JSON.stringify(step));return r;
}
try{
 // Real existing tests, not merely a scan of their names.
 const baseRun=run('baseline-vitest',process.execPath,[vitest,'run',...baseline],300000);
 receipt.baseline=baselineEvidence(baseRun.stdout??'',baseRun.stderr??'');
 const entry=path.join(tmp,'entry.mjs');
 const code=[
 "import {PreMigrate,preKey} from '../server/world/room-premigrate.ts';",
 "import {keepPreMigration} from '../server/world/room-daily.ts';",
 "import {Hub} from '../server/world/hub.ts';",
 "import {RoomSim} from '../server/world/room-sim.ts';",
 "import {createGame} from '../shared/index.ts';",
 "import {serializeState,deserializeSave,applySaveBlob} from '../shared/save.ts';",
 "import {fairPrice} from '../shared/shops.ts';",
 "import {ledger,ledgerDiff} from '../shared/invariants.ts';",
 "import {MEMBERS,phaseA,at,economyPrint} from '../tests/economy-parity.ts';",
 "import {runPreMigrationFaults} from '../coord/replies/chatgpt/AGENT05-PREMIGRATION-FAULTS.mjs';",
 "import {runSharedPreKeys} from '../coord/replies/chatgpt/AGENT05-SHARED-PREKEYS.mjs';",
 "import {runHubRestoreCases} from '../coord/replies/chatgpt/AGENT05-HUB-RESTORE.mjs';",
 "import {runActualCapitalRoundtrip,runAckLostReconnect} from '../coord/replies/chatgpt/AGENT05-CAPITAL-AND-ACK-RECONNECT.mjs';",
 "import {runRestoreUndoCases} from '../coord/replies/chatgpt/AGENT05-RESTORE-UNDO-CANDIDATE.mjs';",
 "import {runRotationCrashMatrix,runRotationEdgeCases} from '../coord/replies/chatgpt/AGENT05-ROTATION-RECOVERY-CANDIDATE.mjs';",
 "import {runHubTwoClientRejoin} from '../coord/replies/chatgpt/AGENT05-HUB-TWO-CLIENT-REJOIN.mjs';",
 "const groups=[",
 "['pre-migration',9,()=>runPreMigrationFaults(PreMigrate)],",
 "['shared-keys',3,()=>runSharedPreKeys(PreMigrate,keepPreMigration)],",
 "['real-hub-restore',4,()=>runHubRestoreCases(Hub,preKey)],",
 "['actual-capital-save',4,()=>runActualCapitalRoundtrip({createGame,serializeState,deserializeSave,applySaveBlob})],",
 "['actual-ack-reconnect',2,()=>runAckLostReconnect({RoomSim,MEMBERS,phaseA,at,fairPrice,economyPrint,ledger,ledgerDiff})],",
 "['sequential-undo',7,()=>runRestoreUndoCases(PreMigrate)],",
 "['rotation-edge',4,()=>runRotationEdgeCases(PreMigrate)],",
 "['wire-two-client-rejoin',4,()=>runHubTwoClientRejoin(Hub,ledger,ledgerDiff)]];",
 "let failed=false;const results=[];",
 "for(const [name,count,fn] of groups){try{const rows=await fn();const complete=Array.isArray(rows)&&rows.length===count;const pass=complete&&rows.every(x=>x.pass===true);results.push({name,count,complete,pass,rows});if(!pass)failed=true;}catch(e){results.push({name,count,complete:false,pass:false,error:String(e?.stack??e)});failed=true;}}",
 "console.log('QA05_RESULT '+JSON.stringify(results));if(failed)process.exitCode=1;"
 ].join('\n');
 fs.writeFileSync(entry,code);
 const bundled=path.join(tmp,'run.mjs');
 const b=run('bundle',esbuild,[entry,'--bundle','--platform=node','--format=esm','--packages=external','--outfile='+bundled],120000);
 if(b.status===0){
   const r=run('real-game-cases',process.execPath,[bundled],300000);
   const lines=(r.stdout??'').split('\n').filter(x=>x.startsWith('QA05_RESULT '));
   if(lines.length===1){try{receipt.groups=JSON.parse(lines[0].slice('QA05_RESULT '.length))}catch(e){receipt.parseError=String(e)}}
 }
}finally{
 fs.rmSync(tmp,{recursive:true,force:true});
 receipt.finished=new Date().toISOString();
 fs.writeFileSync(path.join(receiptDir,'summary.json'),JSON.stringify(receipt,null,2)+'\n');
}
const complete=Array.isArray(receipt.groups)&&receipt.groups.length===8&&receipt.groups.every(x=>x.complete&&x.pass);
if(!receipt.baseline?.complete||!complete||receipt.steps.length!==3||receipt.steps.some(x=>x.status!==0))process.exitCode=1;

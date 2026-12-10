#!/usr/bin/env node
/** Godot 4.5+ in a separately staged WORLD review checkout.
 * --mode=preflight: headless import/parity on supported desktop hosts; capture: macOS/Metal only.
 * Writes only a new evidence directory; Godot import may update its own cache.
 * Does not stage files, deploy, switch production modes or claim visual acceptance. */
import {readFileSync,writeFileSync,mkdirSync,realpathSync} from 'node:fs';
import {resolve,dirname,basename,relative,isAbsolute,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {buildGoldenBatch,checkGoldenBatch} from './m37-golden-batch-plan.mjs';
import {runCaptureEvidence,inspectPng} from './m37-capture-evidence.mjs';
import {reviewCapturePixels} from './m37-pixel-review.mjs';
import {auditGoldenGround} from './m37-golden-ground-audit.mjs';
import {checkGoldenReceipt,parityContract,checkNativeReceipt,checkGodotVersion,checkGodotLog,godotProcessReceipt} from './m37-preflight-receipt.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const hash=b=>createHash('sha256').update(b).digest('hex');
const cli=process.argv.slice(2);
const options={};
for(const arg of cli){
 const m=/^--(godot|world-root|out|source-commit|world-commit|mode)=(.+)$/.exec(arg);
 if(!m||Object.hasOwn(options,m[1]))throw Error('Unknown or duplicate argument: '+arg);
 options[m[1]]=m[2];
}
for(const k of ['godot','world-root','out','source-commit','world-commit'])if(!options[k])throw Error('Required --'+k+'=...');
for(const k of ['source-commit','world-commit'])if(!/^[0-9a-f]{40}$/.test(options[k]))throw Error('Full lowercase SHA required: '+k);
const mode=options.mode??'capture';
if(!['preflight','capture'].includes(mode))throw Error('Unknown mode: '+mode);
if(mode==='capture'&&process.platform!=='darwin')throw Error('Actual capture requires macOS / Metal; use --mode=preflight for headless tests');
const source=realpathSync(root),worldRoot=realpathSync(options['world-root']);
if(source===worldRoot)throw Error('Separate WORLD review checkout required');
const out=join(realpathSync(dirname(resolve(options.out))),basename(resolve(options.out)));
function inside(parent,child){const r=relative(parent,child);return r===''||(!r.startsWith('../')&&r!=='..'&&!isAbsolute(r));}
if(inside(source,out)||inside(worldRoot,out))throw Error('Evidence directory must be outside both checkouts');
function git(cwd,args){const r=spawnSync('git',['-C',cwd,...args],{maxBuffer:32*1024*1024,timeout:30000});if(r.error||r.status!==0)throw Error('git '+args[0]+': '+String(r.stderr||r.error));return r.stdout;}
function pin(cwd,commit){if(git(cwd,['rev-parse','HEAD']).toString().trim()!==commit)throw Error('Checkout HEAD mismatch: '+cwd);if(git(cwd,['status','--porcelain','--untracked-files=no']).length)throw Error('Tracked changes in '+cwd);}
function verifiedFile(cwd,commit,path){const expected=git(cwd,['show',commit+':'+path]);const actual=readFileSync(join(cwd,path));if(!expected.equals(actual))throw Error('Pinned bytes mismatch: '+path);return actual;}
const s=options['source-commit'],w=options['world-commit'];
pin(source,s);pin(worldRoot,w);
const manifest=JSON.parse(verifiedFile(source,s,'data/art/native/m37-integration-package.json'));
for(const entry of manifest.nativeFiles){
 const expected=verifiedFile(source,s,entry.source);
 if(!expected.equals(readFileSync(join(worldRoot,'godot',entry.destination))))throw Error('Stage mismatch: '+entry.destination);
}
for(const path of ['godot/project.godot','godot/scripts/world.gd','godot/tests/test_golden_load.gd'])verifiedFile(worldRoot,w,path);
const meta=verifiedFile(worldRoot,w,'godot/data/golden-v2-s42.json'),height=verifiedFile(worldRoot,w,'godot/data/golden-height-v2-s42.bin');
if(height.length!==251*251*2)throw Error('Unexpected height-grid byte count');
const metadata=JSON.parse(meta);
const groundAudit=auditGoldenGround(metadata,height);
const contract=parityContract(JSON.parse(verifiedFile(source,s,'data/art/native/m37-native-parity.json')));
const spec=verifiedFile(source,s,'data/art/cinematic-lighting-v1.json');
const plan=buildGoldenBatch(JSON.parse(meta),{source_commit:s,world_commit:w,world_sha256:hash(meta),height_sha256:hash(height),spec_sha256:hash(spec)});
mkdirSync(out); // must be new, never overwrite
const results=[];
const state={schema:1,source_commit:s,world_commit:w,mode,scope:mode==='preflight'?'Headless Godot import and state checks only; no graphics acceptance':'WORLD pilot static preview; not final M3.8 or performance acceptance',status:'INCOMPLETE',results:[],processes:[],visualAccepted:false,deviceAccepted:false};
const save=()=>writeFileSync(join(out,'batch-report.json'),JSON.stringify(state,null,2)+'\n');
const godot=options.godot;
const project=join(worldRoot,'godot');
function run(label,args,timeout=180000){
 const argv=['--path',project,...args];
 const r=spawnSync(godot,argv,{encoding:'utf8',timeout,killSignal:'SIGKILL',maxBuffer:16*1024*1024});
 const log=(r.stdout||'')+'\n'+(r.stderr||'');
 writeFileSync(join(out,label+'.log'),log);
 const receipt=godotProcessReceipt(r);
 state.processes.push({label,executable:godot,args:argv,timeoutMs:timeout,...receipt});save();
 if(receipt.status!=='EXIT_OK'){
  const e=Error(label+' failed: '+(receipt.error?receipt.error.code+' '+receipt.error.message:receipt.signal??('exit '+receipt.exitCode))+'; inspect log and process receipt');
  if(receipt.status==='BLOCKED')e.code='M37_HOST_BLOCKED';
  throw e;
 }
 try{checkGodotLog(log);}catch(e){throw Error(label+' failed; inspect log: '+String(e));}
 return log;
}
save();
try{
 state.groundAudit=groundAudit;save();
 if(groundAudit.status!=='GROUND_DATA_PASS')throw Error('Offline WORLD ground audit rejected');
 state.engineVersion=checkGodotVersion(run('engine-version',['--version'],15000));save();
 run('import',['--headless','--import'],300000);
 const golden=checkGoldenReceipt(run('golden-load',['--headless','--script','res://tests/test_golden_load.gd']),metadata);
 state.preflight={golden,contract};save();
 const native=checkNativeReceipt(run('native-parity',['--headless','--script','res://tests/test_m37_native.gd']),contract);
 state.preflight.native=native;save();
 if(mode==='preflight'){
  state.status='PREFLIGHT_PASS';save();console.log(JSON.stringify(state,null,2));
 }else{
 for(const item of plan){
  const dir=join(out,item.id),expectedPath=join(out,item.id+'-expected.json');
  writeFileSync(expectedPath,JSON.stringify(item.expected,null,2)+'\n');
  run(item.id,['--rendering-method','mobile','--rendering-driver','metal','--resolution','1280x720','--script','res://tests/m37_capture.gd','--',...item.args,'--out='+dir]);
  const report=JSON.parse(readFileSync(join(dir,'report.json'),'utf8'));
  const evidence=runCaptureEvidence(dir,'mobile','metal',expectedPath);
  const {width,height}=inspectPng(readFileSync(join(dir,'before.png')));
  state.results.push({id:item.id,evidence,width,height});save();
  if(evidence.status!=='REVIEWABLE')throw Error(item.id+' evidence rejected');
  const pixelReview=reviewCapturePixels(dir,report.hashes);
  writeFileSync(join(dir,'pixel-review.json'),JSON.stringify(pixelReview,null,2)+'\n');
  state.results.at(-1).pixelReview=pixelReview;save();
  results.push({id:item.id,report,evidence,width,height});
 }
 const verdict=checkGoldenBatch(plan,results);Object.assign(state,verdict);save();
 if(verdict.status!=='REVIEWABLE')throw Error('Cross-capture consistency rejected');
 console.log(JSON.stringify(state,null,2));
 }
}catch(e){state.status=e.code==='M37_HOST_BLOCKED'?'BLOCKED':'REJECTED';state.error=String(e);save();console.error(String(e));process.exitCode=1;}

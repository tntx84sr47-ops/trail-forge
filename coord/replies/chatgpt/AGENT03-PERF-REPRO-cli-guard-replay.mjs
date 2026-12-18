// Node process/receipt regression; Playwright is a deliberately synthetic fault injector.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
const [baselineFile, candidateFile, evaluatorFile] = process.argv.slice(2);
if (!baselineFile || !candidateFile || !evaluatorFile) throw Error('Usage: node replay.mjs baseline-cli.mjs candidate-cli.mjs bench-eval.mjs');
const { evaluate } = await import(pathToFileURL(path.resolve(evaluatorFile)).href);
const baseline=fs.readFileSync(baselineFile,'utf8');
const candidate=fs.readFileSync(candidateFile,'utf8');
const evaluator=fs.readFileSync(evaluatorFile,'utf8');
const stub=`import fs from 'node:fs';
const scenario=JSON.parse(process.env.AGENT03_SCENARIO);
function fault(stage){if(scenario.errors?.includes(stage)){const e=new Error('synthetic '+stage);e.name=stage==='wait'?'TimeoutError':'Error';throw e;}}
const launch=async()=>{fault('launch');return {newContext:async()=>{fault('context');return {newPage:async()=>{fault('page');return {goto:async()=>fault('navigate'),waitForFunction:async()=>fault('wait'),evaluate:async()=>{fault('capture');return scenario.report;}};}};},close:async()=>{fs.writeFileSync('close-attempt','yes');fault('close');}};};
export const chromium={launch},webkit={launch};\n`;
const raw=(extra={},point={})=>({done:true,build:'candidate',renderer:'WebGL fixture',viewport:'1470x835',dpr:2,tiers:[{tier:'high',points:[{name:'camp',frames:300,meanMs:16,low1Fps:50,slow33:0,fpsFirst:60,fpsLast:60,...point}]}],...extra});
const target='https://example.invalid/game/?bench=1&secs=5&tier=high&spots=camp&dyn=1';
const prev=(report=raw({}, {meanMs:20}),extra={})=>({host:os.hostname().replace(/\.local$/,''),platform:`${os.platform()} ${os.arch()}`,browser:'chromium',headless:true,url:target,report,verdict:evaluate(report),runnerErrors:[],...extra});
const cases=[
 {name:'healthy matched',report:raw(),prev:prev(),exit:0,status:'PASS',comparison:true},
 {name:'measured failure strict',report:raw({}, {meanMs:25}),prev:prev(),exit:1,status:'FAIL',comparison:true},
 {name:'measured failure non-strict',report:raw({}, {meanMs:25}),strict:false,exit:0,status:'FAIL',comparison:false},
 {name:'no history',report:raw(),exit:0,status:'PASS',comparison:false},
 {name:'current invalid',report:raw({invalid:'Battery Saver'}),prev:prev(),exit:1,status:'INVALID',comparison:false},
 {name:'current incomplete',report:raw({done:false}),prev:prev(),exit:1,status:'INCOMPLETE',comparison:false},
 {name:'old invalid stored PASS',report:raw(),prev:prev(raw({invalid:'hidden'},{meanMs:20}),{verdict:evaluate(raw({}, {meanMs:20}))}),exit:0,status:'PASS',comparison:false},
 {name:'old incomplete',report:raw(),prev:prev(raw({done:false},{meanMs:20})),exit:0,status:'PASS',comparison:false},
 {name:'old runner error',report:raw(),prev:prev(undefined,{runnerErrors:[{stage:'wait'}]}),exit:0,status:'PASS',comparison:false},
 {name:'old malformed receipt',report:raw(),prev:'{broken',exit:0,status:'PASS',comparison:false},
 {name:'different URL fixed/adaptive',report:raw(),prev:prev(undefined,{url:target.replace('&dyn=1','')}),exit:0,status:'PASS',comparison:false},
 {name:'different viewport',report:raw(),prev:prev(raw({viewport:'844x390'}, {meanMs:20})),exit:0,status:'PASS',comparison:false},
 {name:'unknown prior headless',report:raw(),prev:prev(undefined,{headless:undefined}),exit:0,status:'PASS',comparison:false},
 {name:'different host',report:raw(),prev:prev(undefined,{host:'another-host'}),exit:0,status:'PASS',comparison:false},
 {name:'timeout partial capture',report:raw({done:false}),errors:['wait'],strict:false,exit:1,status:'INCOMPLETE',comparison:false},
 {name:'timeout with late done',report:raw(),errors:['wait'],exit:1,status:'INCOMPLETE',comparison:false},
 {name:'timeout and invalid',report:raw({done:false,invalid:'hidden'}),errors:['wait'],exit:1,status:'INVALID',comparison:false},
 {name:'page lost during capture',report:raw(),errors:['wait','capture'],exit:1,status:'INCOMPLETE',comparison:false,expectedRaw:null},
 {name:'navigation failure',report:raw({done:false}),errors:['navigate'],exit:1,status:'INCOMPLETE',comparison:false},
 {name:'launch failure',report:raw(),errors:['launch'],exit:1,status:'INCOMPLETE',comparison:false,expectedRaw:null},
 {name:'close failure',report:raw(),errors:['close'],exit:1,status:'INCOMPLETE',comparison:false},
 {name:'context failure',report:raw(),errors:['context'],exit:1,status:'INCOMPLETE',comparison:false,expectedRaw:null},
];
function run(source,c){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agent03-cli-case-'));try{
 fs.mkdirSync(path.join(dir,'scripts'));fs.writeFileSync(path.join(dir,'scripts/bench-mac.mjs'),source);fs.writeFileSync(path.join(dir,'scripts/bench-eval.mjs'),evaluator);
 const mod=path.join(dir,'node_modules/@playwright/test');fs.mkdirSync(mod,{recursive:true});fs.writeFileSync(path.join(mod,'package.json'),JSON.stringify({type:'module',exports:'./index.js'}));fs.writeFileSync(path.join(mod,'index.js'),stub);
 const out=path.join(dir,'docs/perf/runs');fs.mkdirSync(out,{recursive:true});const previous='2000-01-01T00-00-00-chromium.json';const previousText=typeof c.prev==='string'?c.prev:JSON.stringify(c.prev);if(c.prev)fs.writeFileSync(path.join(out,previous),previousText);
 const args=['scripts/bench-mac.mjs','--url','https://example.invalid/game/','--browser','chromium','--secs','5','--spots','camp','--headless'];if(c.strict!==false)args.push('--strict');
 const p=spawnSync(process.execPath,args,{cwd:dir,env:{...process.env,AGENT03_SCENARIO:JSON.stringify(c)},encoding:'utf8',timeout:5000});
 const files=fs.readdirSync(out).filter(x=>x!==previous);const receipt=files.length===1?JSON.parse(fs.readFileSync(path.join(out,files[0]),'utf8')):null;
 const comparison=/\(compared with /.test(p.stdout);const closed=fs.existsSync(path.join(dir,'close-attempt'));const rawExpected='expectedRaw' in c?c.expectedRaw:c.report;
 const errors=c.errors??[];const expectedErrors=errors.map(e=>e==='context'?'context':e);
 const rawSame=!!receipt&&JSON.stringify(receipt.report)===JSON.stringify(rawExpected);
 const closure=closed===!errors.includes('launch');const unchanged=!c.prev||fs.readFileSync(path.join(out,previous),'utf8')===previousText;
 const stageMatch=errors.length===0||JSON.stringify(receipt?.runnerErrors?.map(e=>e.stage))===JSON.stringify(expectedErrors);
 return {pass:p.status===c.exit&&receipt?.verdict.status===c.status&&comparison===c.comparison&&rawSame&&closure&&unchanged&&stageMatch,exit:p.status,status:receipt?.verdict.status??null,receipt:!!receipt,comparison,rawSame,closed,unchanged,stageMatch,stages:receipt?.runnerErrors?.map(e=>e.stage)??[],stderr:p.stderr.trim().slice(0,150)};
 }finally{fs.rmSync(dir,{recursive:true,force:true});}}
const results=cases.map(c=>({name:c.name,baseline:run(baseline,c),candidate:run(candidate,c)}));console.log(JSON.stringify({baseline:results.filter(r=>r.baseline.pass).length,candidate:results.filter(r=>r.candidate.pass).length,total:results.length,results},null,2));process.exitCode=results.every(r=>r.candidate.pass)?0:1;

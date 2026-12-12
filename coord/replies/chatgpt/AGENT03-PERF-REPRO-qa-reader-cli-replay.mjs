import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { once } from 'node:events';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { nodeQaInbox } from './server/world/qa-inbox-node.ts';
import { benchSubmit as baseline } from './shared/bench-submit.ts';
import { benchSubmit as proposed } from './shared/bench-submit-candidate.ts';
import { QA_VERSION } from './shared/qa-inbox.ts';
const exec=promisify(execFile);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agent03-reader-test-'));
const token='synthetic-local-token';
const q=nodeQaInbox(dir,token);
const server=http.createServer((req,res)=>{if(!q.route(req,res)){res.writeHead(404);res.end();}});
const statuses=[];
try {
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const url=`http://127.0.0.1:${server.address().port}`;
 const device='synthetic-test-device-123';
 const ctx=json=>({device,sha:'abc123',ver:'bench',lang:'en',screen:'956x381@3.0',url:'https://example.invalid/game/?bench=1',rows:['| camp |'],matched:['| web |'],matchedHeader:'| Device | Runtime |',json});
 const raw=(extra={})=>JSON.stringify({done:true,build:'abc123',tiers:[{tier:'high',points:[{name:'camp',frames:1000,meanMs:16.7}]}],...extra});
 const b=(json,api=baseline)=>{const r=api(ctx(json));if(!r.ok)throw Error(r.err);return r.body;};
 const tf={test:'synthetic TFREPORT',value:42};
 const shot=Buffer.from([255,216,255,217]).toString('base64');
 const cases=[
 ['full valid',b(raw()),'RAW JSON PRESENT'],
 ['full invalid',b(raw({invalid:'page hidden'})),'INVALID'],
 ['done false',b(raw({done:false})),'INCOMPLETE'],
 ['missing done',b(raw({done:undefined})),'INCOMPLETE'],
 ['empty tier',b(raw({tiers:[{tier:'high',points:[]}]})),'INCOMPLETE'],
 ['legacy cut',b(raw({pad:'x'.repeat(17000)})),'PARTIAL'],
 ['new partial',b(raw({done:false,pad:'x'.repeat(17000),invalid:'Battery Saver'}),proposed),'PARTIAL'],
 ['truncated no marker',{...b(raw()),text:'WD BENCH · build abc123\n\n{"done":true,"tiers":['},'UNVERIFIED'],
 ['unknown format',{...b(raw()),text:'unknown '+raw()},'UNVERIFIED'],
 ['table only',{...b(raw()),text:'WD BENCH · build abc123\n\n| table |'},'UNVERIFIED'],
 ['ordinary QA',{v:QA_VERSION,device,sha:'abc123',ver:'game',lang:'en',cats:['gfx'],note:'ordinary',text:'normal synthetic report',tf:'TFREPORT1.'+Buffer.from(JSON.stringify(tf)).toString('base64'),screen:'956x381',shot},null],
 ];
 const records=[];
 for(const [name,body,expected] of cases){const r=await fetch(url+'/qa/submit',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});const result=await r.json();if(r.status!==201)throw Error(name+': '+JSON.stringify(result));const get=await fetch(url+'/qa/r/'+result.code);records.push({name,id:result.code,expected,record:await get.json()});}
 const run=async(file,out,args=[],readToken=token)=>{try{const r=await exec(process.execPath,['--experimental-strip-types',file,'--server',url,'--out',out,...args],{env:{...process.env,QA_READ_TOKEN:readToken},timeout:15000});return{code:0,stdout:r.stdout,stderr:r.stderr};}catch(e){return{code:e.code,stdout:e.stdout,stderr:e.stderr};}};
 const oldOut=path.join(dir,'old'),newOut=path.join(dir,'new');
 const oldFile='scripts/qa-pull.mts',newFile='scripts/qa-pull-candidate.mts';
 const old=await run(oldFile,oldOut,['--list','--all']),next=await run(newFile,newOut,['--list','--all']);
 if(old.code||next.code)throw Error(JSON.stringify({old,next}));
 const load=(out,id,file)=>fs.readFileSync(path.join(out,id,file),'utf8');
 for(const p of records){const oldMd=load(oldOut,p.id,'report.md'),newMd=load(newOut,p.id,'report.md'),oldJson=load(oldOut,p.id,'report.json'),newJson=load(newOut,p.id,'report.json');const same=oldJson===newJson&&JSON.stringify(JSON.parse(newJson))===JSON.stringify(p.record);const label=md=>md.match(/\*\*Benchmark receipt: (RAW JSON PRESENT|INVALID|INCOMPLETE|PARTIAL|UNVERIFIED)/)?.[1]??null;
 const regular=p.expected===null;const check=md=>regular?md===oldMd&&md.includes('## TFREPORT (decoded)')&&md.includes('"value": 42')&&md.includes('![shot](shot.jpg)'):label(md)===p.expected&&md.includes(p.record.text.trim())&&!md.includes('ALL SCENES PASS');
 statuses.push({name:p.name,expected:p.expected,baseline:check(oldMd)&&same,candidate:check(newMd)&&same,recordUnchanged:same,actualCandidateLabel:label(newMd)});
 if(regular){const a=fs.readFileSync(path.join(oldOut,p.id,'shot.jpg')),b=fs.readFileSync(path.join(newOut,p.id,'shot.jpg'));statuses.push({name:'ordinary attachment bytes',baseline:a.equals(Buffer.from(shot,'base64')),candidate:a.equals(b)&&b.equals(Buffer.from(shot,'base64'))});}}
 const rec=records[0];
 for(const [name,file,out] of [['baseline',oldFile,oldOut],['candidate',newFile,newOut]]){
 const json=await run(file,out,[rec.id,'--json']);const denied=await run(file,out,['--list'],'wrong-synthetic-token');const missing=await run(file,out,['invalid-code']);const noArgs=await run(file,out,[]);
 const values={json:json.code===0&&JSON.stringify(JSON.parse(json.stdout))===JSON.stringify(rec.record),denied:denied.code===1,invalid:missing.code===1,noArgs:noArgs.code===2};
 for(const [key,value] of Object.entries(values)){const item=statuses.find(x=>x.name===key);if(item)item[name]=value;else statuses.push({name:key,[name]:value});}}
 const staleBefore=load(oldOut,rec.id,'report.md');const allAgain=await run(newFile,oldOut,['--list','--all']);const unchanged=load(oldOut,rec.id,'report.md')===staleBefore;const explicit=await run(newFile,oldOut,[rec.id]);const refreshed=load(oldOut,rec.id,'report.md').includes('**Benchmark receipt: RAW JSON PRESENT');
 console.log(JSON.stringify({baseline:statuses.filter(x=>x.baseline).length,candidate:statuses.filter(x=>x.candidate).length,total:statuses.length,statuses,existingReports:{allExit:allAgain.code,skippedOldMarkdown:unchanged,explicitExit:explicit.code,explicitRefresh:refreshed}},null,2));
 process.exitCode=statuses.every(x=>x.candidate)&&unchanged&&refreshed?0:1;
}finally{await new Promise(resolve=>server.close(resolve));fs.rmSync(dir,{recursive:true,force:true});}

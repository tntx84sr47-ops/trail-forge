import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { nodeQaInbox } from './server/world/qa-inbox-node.ts';
import { QA_LIMITS } from './shared/qa-inbox.ts';
import { benchSubmit, benchText } from './shared/bench-submit.ts';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agent03-qa-store-'));
const token='synthetic-local-read-token';
let server,base;
async function start(){const q=nodeQaInbox(dir,token);server=http.createServer((req,res)=>{if(!q.route(req,res)){res.writeHead(404);res.end();}});server.listen(0,'127.0.0.1');await once(server,'listening');base=`http://127.0.0.1:${server.address().port}`;}
async function stop(){await new Promise((res,rej)=>server.close(e=>e?rej(e):res()));server=null;}
async function req(route,method='GET',body,headers={}){const res=await fetch(base+route,{method,headers:{...(body===undefined?{}:{'content-type':'application/json'}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:res.status,data:await res.json()};}
const ctx=(json,rows=['| camp |'],matched=['| web |'])=>({device:'synthetic-device-123',sha:'abc123',ver:'bench',lang:'en',screen:'956x381@3.0',url:'https://example.invalid/game/?bench=1&send=1',rows,matched,matchedHeader:'| Device | Runtime |',json});
const raw=(x={})=>JSON.stringify({done:true,build:'abc123',tiers:[{tier:'high',points:[{name:'camp',frames:1000,meanMs:16.7}]}],...x});
const long=Array.from({length:128},(_,i)=>'| '+i+' | '+'x'.repeat(150)+' |');
const room=QA_LIMITS.textMax-20-benchText(ctx('')).length;
const exact=(n)=>raw({pad:'x'.repeat(room-raw({pad:''}).length+n)});
const cases=[['small full',ctx(raw()),'full'],['small invalid',ctx(raw({invalid:'page hidden'})),'full'],['boundary full',ctx(exact(0)),'full'],['boundary overflow',ctx(exact(1)),'partial'],['huge table prefix',ctx(raw({invalid:'Battery Saver'}),long,long),'partial'],['invalid after payload',ctx(raw({pad:'x'.repeat(17000),invalid:'page hidden'})),'partial-invalid'],['incomplete after payload',ctx(raw({done:false,pad:'x'.repeat(17000)})),'partial-incomplete'],['unknown raw',ctx('x'.repeat(100000)),'partial-unknown'],['privacy scrub',ctx(raw({pad:'x'.repeat(17000),invalid:'page hidden qa@example.invalid'})),'partial-private'],['bad device',{...ctx(raw()),device:'short'},'refused']];
const result=[];const pending=[];
try {
 await start();
 for(const [name,c,want] of cases){const before=JSON.stringify(c),b=benchSubmit(c);if(!b.ok){result.push({name,pass:want==='refused',localRefusal:b.err});continue;}
  const p=await req('/qa/submit','POST',b.body); if(p.status!==201){result.push({name,pass:false,http:p.status,err:p.data.err});continue;}
  const id=p.data.code, get=await req('/qa/r/'+id),t=get.data.text||'';const full=t.endsWith(c.json),partial=t.includes('[cut] PARTIAL');const good=want==='full'?full&&!partial:want.startsWith('partial')&&partial&&t.includes('raw JSON omitted')&&!full&&(!want.endsWith('invalid')||t.includes('invalid=present')&&t.includes('page hidden'))&&(!want.endsWith('incomplete')||t.includes('done=false'))&&(!want.endsWith('unknown')||t.includes('done=unknown'))&&(!want.endsWith('private')||t.includes('[email]')&&!t.includes('qa@example.invalid'));
  const row={name,pass:get.status===200&&good&&t.length<=QA_LIMITS.textMax&&JSON.stringify(c)===before&&!('device'in get.data)&&!JSON.stringify(get.data).includes(c.device),post:p.status,get:get.status,chars:t.length,full,partial};result.push(row);pending.push({id,record:get.data,row,device:c.device});
 }
 const unauthorized=await req('/qa/list'),authorized=await req('/qa/list','GET',undefined,{authorization:'Bearer '+token}),health=await req('/qa/health');
 result.push({name:'read-token / health',pass:unauthorized.status===403&&authorized.status===200&&authorized.data.list.length===pending.length&&health.data.count===pending.length,unauthorized:unauthorized.status,authorized:authorized.status,count:health.data.count});
 await stop(); await start();
 let recovered=0;for(const p of pending){const v=await req('/qa/r/'+p.id);if(v.status===200&&JSON.stringify(v.data)===JSON.stringify(p.record))recovered++;}
 result.push({name:'new server instance / same disk',pass:recovered===pending.length&&pending.length>0,recovered,expected:pending.length,files:fs.readdirSync(path.join(dir,'qa')).length});
 const p=pending[0];if(p){const bad=await req('/qa/r/'+p.id,'DELETE',undefined,{'x-qa-device':'wrong-device-123'}),ok=await req('/qa/r/'+p.id,'DELETE',undefined,{'x-qa-device':p.device}),gone=await req('/qa/r/'+p.id);result.push({name:'delete authorization and persistence',pass:bad.status===404&&ok.status===200&&gone.status===404,wrong:bad.status,owner:ok.status,gone:gone.status});}
 console.log(JSON.stringify({passed:result.filter(x=>x.pass).length,total:result.length,results:result},null,2));
 process.exitCode=result.every(x=>x.pass)?0:1;
} finally {if(server)await stop();fs.rmSync(dir,{recursive:true,force:true});}

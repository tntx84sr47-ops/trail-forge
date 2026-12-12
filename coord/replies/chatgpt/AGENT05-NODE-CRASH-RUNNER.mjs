import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const self=fileURLToPath(import.meta.url);
const code='QA05', pre=i=>'simpre:'+code+':'+i, ver='simver:'+code, live='sim:'+code, pending=pre('info')+':pending';
// Exact Node Store operations from node-server.ts; only directory supplied by fixture.
function nodeStore(dir){
  fs.mkdirSync(dir,{recursive:true});
  const file = (k) => path.join(dir, k.replace(/[^a-zA-Z0-9_-]/g, '_') + '.json');
  return {
    async get(k) {
      try { return fs.readFileSync(file(k), 'utf8'); } catch { return undefined; }
    },
    async put(k, v) {
      fs.writeFileSync(file(k) + '.tmp', v);
      fs.renameSync(file(k) + '.tmp', file(k));
    },
    async del(k) { fs.rmSync(file(k), { force: true }); },
  };
}
const payload=(tag,n)=>JSON.stringify({tag,inventory:'é🍎\\"'.repeat(n)});
const hash=s=>createHash('sha256').update(s).digest('hex');
async function seed(store,n){
  const [w0,w1,w2]=['W0','W1','W2'].map(x=>payload(x,n));
  for(const [k,v] of [[live,w2],[ver,'A'],[pre(0),w1],[pre(1),w0],[pre('info'),JSON.stringify([{slot:0,from:'P',to:'A',at:1},{slot:1,from:'O',to:'P',at:0}])]])await store.put(k,v);
  return {w0,w1,w2};
}
if(process.argv[2]==='child'){
  const [, , ,dir,mod,phase,atRaw]=process.argv;
  const {PreMigrate}=await import(mod);
  const store=nodeStore(dir);let op=0;const at=Number(atRaw);
  const wrapped={get:store.get};
  for(const name of ['put','del'])wrapped[name]=async(...args)=>{
    const n=++op;
    if(n===at&&phase==='before')process.kill(process.pid,'SIGKILL');
    await store[name](...args);
    if(n===at&&phase==='after')process.kill(process.pid,'SIGKILL');
  };
  const p=new PreMigrate(wrapped,()=>2,'B');await p.beforeOpen(code,await store.get(live));
}else{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'qa05-crash-'));
  const rows=[];
  try{
    for(const mode of ['baseline','candidate'])for(const n of [10,200000])for(const phase of ['before','after'])for(let at=1;at<=(mode==='baseline'?4:6);at++){
      const dir=fs.mkdtempSync(path.join(root,'case-'));const store=nodeStore(dir);const {w1,w2}=await seed(store,n);
      const mod=new URL('./'+mode+'.mjs',import.meta.url).href;
      const p=spawnSync(process.execPath,[self,'child',dir,mod,phase,String(at)],{encoding:'utf8'});
      const retry=spawnSync(process.execPath,[self,'child',dir,mod,'none','0'],{encoding:'utf8'});
      const [newest,prev,stamp,raw,pendingValue,current]=await Promise.all([pre(0),pre(1),ver,pre('info'),pending,live].map(k=>store.get(k)));
      const info=JSON.parse(raw);
      const checks={killed:p.signal==='SIGKILL',retry:retry.status===0,newest:newest===w2,previous:prev===w1,live:current===w2,stamp:stamp==='B',provenance:info[0]?.from==='A'&&info[0]?.to==='B'&&info[1]?.from==='P'&&info[1]?.to==='A',pendingCleared:pendingValue===undefined};
      rows.push({mode,n,bytes:Buffer.byteLength(w2),phase,at,pass:Object.values(checks).every(Boolean),checks,previousHash:hash(prev),expectedPreviousHash:hash(w1),retryError:retry.stderr});
      fs.rmSync(dir,{recursive:true,force:true});
    }
  }finally{fs.rmSync(root,{recursive:true,force:true});}
  console.log(JSON.stringify({node:process.version,rows},null,2));
}

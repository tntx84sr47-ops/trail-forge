// Review-only orchestrator. Use an approved disposable checkout, never live storage.
// node coord/replies/chatgpt/W2-05-run-all.mjs EXACT_CLEAN_SHA
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../../..');
const expected=process.argv[2]??'';
const fail=m=>{console.error(m);process.exit(2)};
function git(args){
  const r=spawnSync('git',args,{cwd:root,encoding:'utf8'});
  if(r.status!==0)fail('git '+args.join(' ')+': '+(r.stderr??''));
  return r.stdout.trim();
}
if(!/^[a-f0-9]{40}$/.test(expected)||git(['rev-parse','HEAD'])!==expected)fail('Exact clean SHA required');
if(git(['status','--porcelain','--untracked-files=normal']))fail('Clean checkout required');
const pins={
 'AGENT05-run-private.mjs':'c49c97484857eff9d2ca9f92ea769e7787a34464',
 'AGENT05-PREMIGRATION-FAULTS.mjs':'a49b89d6850e061ea72a29af36b8f498179b1e4e',
 'AGENT05-SHARED-PREKEYS.mjs':'7eed6c0b26841dd094a938729161300cf4382b90',
 'AGENT05-HUB-RESTORE.mjs':'a738064f1423ce72e174fd290cc80c3e79f129f6',
 'AGENT05-CAPITAL-AND-ACK-RECONNECT.mjs':'5b1b8a13d84a91e60f1bc75fbeb0ebea4eb41be4',
 'AGENT05-RESTORE-UNDO-CANDIDATE.mjs':'be9319d4282765f888dce9f0a09189a6af86b8d5',
 'AGENT05-ROTATION-RECOVERY-CANDIDATE.mjs':'72a74e2b00f51c275b1b9ce4e3309a970f799563',
 'AGENT05-HUB-TWO-CLIENT-REJOIN.mjs':'b39bd282751bf53de48d3f5a178bfafc9445a762',
 'W2-05-hub-save-retry.mjs':'6a5296584b3efd5aff19b0dc350c03934fc7b79a',
 'W2-05-membership-rejoin.mjs':'c5b658bb90d554bb79efd7bbf94bcadbd4263f39'
};
for(const [file,sha] of Object.entries(pins)){
  const abs=path.join(here,file);
  if(!fs.existsSync(abs)||git(['hash-object',abs])!==sha)fail('Missing or changed fixture: '+file);
}
const esbuild=path.join(root,'node_modules/esbuild/bin/esbuild');
const vitest=path.join(root,'node_modules/vitest/vitest.mjs');
if(!fs.existsSync(esbuild)||!fs.existsSync(vitest))fail('Existing locked dependencies required');
const dest=fs.mkdtempSync(path.join(os.tmpdir(),'w205-all-receipt-'));
const env={...process.env,CI:'1'};delete env.TF_DATA;delete env.TF_TEST;
const receipt={sha:expected,node:process.version,started:new Date().toISOString(),pins,steps:[],groups:[]};
console.log('Receipt directory: '+dest);
function run(name,cmd,args,timeout){
  const r=spawnSync(cmd,args,{cwd:root,env,encoding:'utf8',timeout,maxBuffer:64*1024*1024});
  fs.writeFileSync(path.join(dest,name+'.stdout.log'),r.stdout??'');
  fs.writeFileSync(path.join(dest,name+'.stderr.log'),r.stderr??'');
  receipt.steps.push({name,status:r.status,signal:r.signal,error:r.error?.message??null});
  return r;
}
function parseRows(r,prefix,names){
  const lines=(r.stdout??'').split(/\r?\n/).filter(s=>s.startsWith(prefix));
  if(lines.length!==1)return {complete:false,pass:false,error:'Missing/duplicate result marker'};
  try{
    const rows=JSON.parse(lines[0].slice(prefix.length));
    const complete=Array.isArray(rows)&&rows.length===names.length&&names.every(n=>rows.filter(x=>x.scenario===n).length===1);
    return {complete,pass:complete&&rows.every(x=>x.pass===true)&&r.status===0,rows};
  }catch(e){return {complete:false,pass:false,error:String(e)}}
}
try{
  // The original runner verifies cleanliness; run before creating any in-tree bundle directory.
  const r=run('existing-37',process.execPath,[path.join(here,'AGENT05-run-private.mjs'),expected],900000);
  const match=(r.stdout??'').split(/\r?\n/).filter(s=>s.startsWith('Receipt directory: '));
  let original;
  if(match.length===1){
    const dir=match[0].slice('Receipt directory: '.length);
    try{
      const raw=fs.readFileSync(path.join(dir,'summary.json'),'utf8');
      original=JSON.parse(raw);
      fs.mkdirSync(path.join(dest,'existing-37'),{recursive:true});
      for(const f of fs.readdirSync(dir)){
        if(f==='summary.json'||f.endsWith('.stdout.log')||f.endsWith('.stderr.log'))
          fs.copyFileSync(path.join(dir,f),path.join(dest,'existing-37',f));
      }
    }catch(e){receipt.originalError=String(e)}
  }
  const expectedGroups={'pre-migration':9,'shared-keys':3,'real-hub-restore':4,'actual-capital-save':4,'actual-ack-reconnect':2,'sequential-undo':7,'rotation-edge':4,'wire-two-client-rejoin':4};
  const complete=original?.sha===expected&&Array.isArray(original.groups)&&original.groups.length===8&&Object.entries(expectedGroups).every(([name,n])=>original.groups.filter(g=>g.name===name&&g.complete===true&&Array.isArray(g.rows)&&g.rows.length===n).length===1);
  receipt.groups.push({name:'existing-37',count:37,complete,pass:complete&&original.baseline?.complete===true&&original.groups.every(g=>g.pass===true&&g.rows.every(x=>x.pass===true))&&r.status===0});
  const tmp=fs.mkdtempSync(path.join(root,'.w205-all-'));
  try{
    for(const [name,file,prefix,names] of [
      ['save-retry','W2-05-hub-save-retry.mjs','W205_HUB_SAVE_RETRY ',['none','meta:before','meta:after','meta:bak:before','meta:bak:after','A:before','A:after','B:before','B:after']],
      ['membership','W2-05-membership-rejoin.mjs','W205_MEMBERSHIP_REJOIN ',['leave-rejoin','switch-room','kick']]
    ]){
      const outfile=path.join(tmp,name+'.mjs');
      const b=run(name+'-bundle',esbuild,[path.join(here,file),'--bundle','--platform=node','--format=esm','--packages=external','--outfile='+outfile],120000);
      if(b.status!==0){receipt.groups.push({name,count:names.length,complete:false,pass:false,error:'Bundle failed'});continue}
      const result=run(name,process.execPath,[outfile],300000);
      receipt.groups.push({name,count:names.length,...parseRows(result,prefix,names)});
    }
  }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}catch(e){receipt.error=String(e?.stack??e)}
finally{
  receipt.finished=new Date().toISOString();
  receipt.pass=receipt.groups.length===3&&receipt.groups.every(g=>g.complete&&g.pass)&&receipt.steps.length===5&&receipt.steps.every(s=>s.status===0)&&!receipt.error;
  fs.writeFileSync(path.join(dest,'summary.json'),JSON.stringify(receipt,null,2)+'\n');
  console.log('W205_ALL '+JSON.stringify(receipt.groups.map(({name,count,complete,pass})=>({name,count,complete,pass}))));
}
if(!receipt.pass)process.exitCode=1;

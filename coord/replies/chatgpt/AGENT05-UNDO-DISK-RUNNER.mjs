import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {createHash} from 'node:crypto';
const out=[];for(const mode of ['baseline','candidate']){
 const {PreMigrate,preKey}=await import('./'+mode+'.mjs');
 for(const name of ['same-slot-repeat','different-slots-same-ms','preexisting-undo','already-at-copy']){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'qa05-undo-'));try{
   const file=k=>path.join(dir,k.replace(/[^a-zA-Z0-9_-]/g,'_')+'.json');
   let writes=0;const s={async get(k){try{return fs.readFileSync(file(k),'utf8')}catch{return undefined}},async put(k,v){writes++;fs.writeFileSync(file(k)+'.tmp',v);fs.renameSync(file(k)+'.tmp',file(k))},async del(k){fs.rmSync(file(k),{force:true})}};
   const code='QA05',live='sim:'+code,undo='simbad:'+code+':1000';
   await s.put(live,'W2');await s.put(preKey(code,0),'W1');await s.put(preKey(code,1),'W0');
   if(name==='preexisting-undo')await s.put(undo,'OLDER');
   if(name==='already-at-copy')await s.put(live,'W1');
   const first=new PreMigrate(s,()=>1000,'B');let before=writes;
   const r1=await first.restore(code,0);const r2=name==='same-slot-repeat'||name==='different-slots-same-ms'?await new PreMigrate(s,()=>1000,'B').restore(code,name==='different-slots-same-ms'?1:0):true;
   const keys=fs.readdirSync(dir).filter(k=>k.startsWith('simbad_'));const undos=keys.map(k=>fs.readFileSync(path.join(dir,k),'utf8'));
   const checks={success:r1&&r2,selected:await s.get(live)===(name==='different-slots-same-ms'?'W0':'W1'),undo:name==='already-at-copy'?undos.length===0:undos.includes('W2')};
   if(name==='different-slots-same-ms')checks.both=undos.includes('W1');if(name==='preexisting-undo')checks.older=undos.includes('OLDER');if(name==='already-at-copy')checks.noWrites=writes===before;
   out.push({mode,name,pass:Object.values(checks).every(Boolean),checks,undos,operationWrites:writes-before});
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
 }
}console.log(JSON.stringify(out,null,2));if(out.some(x=>x.mode==='candidate'&&!x.pass))process.exitCode=1;

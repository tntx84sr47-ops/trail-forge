import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {RoomBackups,backupKey,BACKUP_EVERY_MS} from '../../../server/world/room-backup.ts';
const code='QA05', stamp=2*BACKUP_EVERY_MS;
const timeKey='simbak:'+code+':t';
const keys=[backupKey(code,2),backupKey(code,1),backupKey(code,0),timeKey];
const sim={loadFailed:false,save:()=> 'NEW'};
function store(dir,fault){
 const file=k=>path.join(dir,k.replace(/[^a-zA-Z0-9_-]/g,'_')+'.json');
 function crash(k,phase){if(fault===k+'|'+phase)process.kill(process.pid,'SIGKILL')}
 return {async get(k){try{return fs.readFileSync(file(k),'utf8')}catch(e){if(e.code==='ENOENT')return undefined;throw e}},async put(k,v){crash(k,'before');fs.writeFileSync(file(k)+'.tmp',v);fs.renameSync(file(k)+'.tmp',file(k));crash(k,'after')},async del(k){fs.rmSync(file(k),{force:true})}};
}
if(process.argv[2]==='child'){
 const [, , ,dir,fault]=process.argv;
 const backup=new RoomBackups(store(dir,fault),()=>stamp);
 console.log(JSON.stringify({rotated:await backup.maybeBackup(code,sim)}));
}else{
 const rows=[];
 const entry=fileURLToPath(import.meta.url);
 const run=(dir,fault)=>spawnSync(process.execPath,['--experimental-transform-types',entry,'child',dir,fault],{encoding:'utf8',timeout:15000});
 for(const fault of ['none',...keys.flatMap(k=>[k+'|before',k+'|after'])]){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'qa05-hourly-'));
  try{
   const s=store(dir,'none');
   for(let i=0;i<3;i++)await s.put(backupKey(code,i),'OLD'+i);
   await s.put(timeKey,String(BACKUP_EVERY_MS));
   const first=run(dir,fault);
   const afterFirst=await Promise.all([0,1,2].map(i=>s.get(backupKey(code,i))));
   const retry=run(dir,'none');
   const final=await Promise.all([0,1,2].map(i=>s.get(backupKey(code,i))));
   const finalTime=await s.get(timeKey);
   const pass=(fault==='none'?first.status===0:first.signal==='SIGKILL')&&retry.status===0&&JSON.stringify(final)===JSON.stringify(['NEW','OLD0','OLD1'])&&finalTime===String(stamp);
   rows.push({fault,pass,firstStatus:first.status,firstSignal:first.signal,retryStatus:retry.status,afterFirst,final,finalTime,firstOut:first.stdout.trim(),retryOut:retry.stdout.trim(),retryError:retry.status!==0?retry.stderr:null});
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
 }
 const source=fs.readFileSync(new URL('../../../server/world/room-backup.ts',import.meta.url));
 const sourceBlob=createHash('sha1').update('blob '+source.length+'\0').update(source).digest('hex');
 const result={node:process.version,sourceBlob,expected:['NEW','OLD0','OLD1'],cases:rows.length,passed:rows.filter(x=>x.pass).length,rows};
 console.log(JSON.stringify(result,null,2));
 if(rows.some(x=>!x.pass))process.exitCode=1;
}

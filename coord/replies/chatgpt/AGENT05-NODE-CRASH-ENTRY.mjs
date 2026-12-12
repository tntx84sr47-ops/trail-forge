// Run from a local private checkout, Node >=22.16 (experimental transform types).
// No live world access, network, deploy, production source edit or installed dependency needed.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {stripTypeScriptTypes} from 'node:module';
import {createHash} from 'node:crypto';
import {before,after,dropBefore,dropAfter} from './AGENT05-ROTATION-RECOVERY-CANDIDATE.mjs';
import {cleanupBefore,cleanupAfter} from './AGENT05-ROTATION-CLEANUP-CANDIDATE.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../../..');
const source=fs.readFileSync(path.join(root,'server/world/room-premigrate.ts'),'utf8');
const blob=createHash('sha1').update('blob '+Buffer.byteLength(source)+'\0').update(source).digest('hex');
if(blob!=='94112c54a375e7df220ffa2b4a960cd2303a3722')throw Error('Unexpected PreMigrate blob '+blob+'; review new source before applying');
function replaceOnce(s,a,b){if(s.split(a).length!==2)throw Error('Missing or ambiguous preimage');return s.replace(a,b);}
const revised=replaceOnce(after,cleanupBefore,cleanupAfter);
const candidate=replaceOnce(replaceOnce(source,before,revised),dropBefore,dropAfter);
if(replaceOnce(replaceOnce(candidate,revised,before),dropAfter,dropBefore)!==source)throw Error('Non-reversible candidate');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'qa05-run-'));
try{
  for(const [mode,s] of [['baseline',source],['candidate',candidate]]){
    // The only runtime import is SAVE_VERSION; explicit build A/B supplied in fixture.
    const ts=replaceOnce(s,"import { SAVE_VERSION } from '../../shared/save.ts';","const SAVE_VERSION = 4;");
    fs.writeFileSync(path.join(temp,mode+'.mjs'),stripTypeScriptTypes(ts,{mode:'transform'}));
  }
  fs.copyFileSync(path.join(here,'AGENT05-NODE-CRASH-RUNNER.mjs'),path.join(temp,'runner.mjs'));
  const r=spawnSync(process.execPath,[path.join(temp,'runner.mjs')],{encoding:'utf8',maxBuffer:2*1024*1024});
  if(r.stderr)process.stderr.write(r.stderr);
  if(r.error)throw r.error;
  if(r.status!==0)throw Error('Crash runner exited '+r.status);
  const receipt=JSON.parse(r.stdout);
  process.stdout.write(JSON.stringify({...receipt,sourceBlob:blob},null,2)+'\n');
  const b=receipt.rows.filter(x=>x.mode==='baseline'),c=receipt.rows.filter(x=>x.mode==='candidate');
  if(b.length!==16||c.length!==24||!receipt.rows.every(x=>x.checks.killed&&x.checks.retry)||!c.every(x=>x.pass))process.exitCode=1;
}finally{fs.rmSync(temp,{recursive:true,force:true});}

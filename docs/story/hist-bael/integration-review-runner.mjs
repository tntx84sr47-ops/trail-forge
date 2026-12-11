// Offline runner for pinned HIST review fixtures; no production, network or deployment.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const dir=dirname(fileURLToPath(import.meta.url));
const manifest=JSON.parse(readFileSync(join(dir,'INTEGRATION-REVIEW-MANIFEST.json'),'utf8'));
const args=process.argv.slice(2);
if(args.length && (args.length!==2||args[0]!=='--source-ref'||!args[1]||args[1].startsWith('-')))throw Error('Usage: node integration-review-runner.mjs [--source-ref <git-ref>]');
const sourceRef=args[1]??manifest.main;
const blobHash=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
function sourceBlob(path){const p=spawnSync('git',['rev-parse','--verify',sourceRef+':'+path],{cwd:dir,encoding:'utf8',timeout:10000});return p.status===0?p.stdout.trim():null;}
const source=Object.fromEntries(Object.keys(manifest.sourceCurrent).map(p=>[p,sourceBlob(p)]));
const changed=Object.entries(manifest.sourceCurrent).filter(([p,h])=>source[p]!==h).map(([path,expected])=>({path,expected,actual:source[path]}));
const reports=[];
for(const row of manifest.scripts){
 const result={file:row.file,fixture:'NOT_RUN',sourceDrift:Object.entries(row.pins).filter(([p,h])=>source[p]!==h).map(([path,expected])=>({path,expected,actual:source[path]}))};
 try{
  if(!/^[a-z0-9-]+-review\.mjs$/.test(row.file))throw Error('invalid script path');
  const path=join(dir,row.file);
  if(blobHash(readFileSync(path))!==row.blob)throw Error('script blob differs from reviewed version');
  const run=spawnSync(process.execPath,[path],{cwd:dir,encoding:'utf8',timeout:30000,maxBuffer:2*1024*1024});
  if(run.error||run.status!==0)throw Error('script failed: '+String(run.error??run.stderr??run.status));
  const out=JSON.parse(run.stdout);
  const fail=out.fail??out.totals?.fail;
  if(fail!==0)throw Error('assertions failed or missing');
  for(const [key,value] of Object.entries(row.expectedNumbers))if(out[key]!==value)throw Error('metric drift: '+key);
  if(row.expectedTotals&&JSON.stringify(out.totals)!==JSON.stringify(row.expectedTotals))throw Error('total drift');
  result.fixture='PASS';
 }catch(e){result.fixture='FAIL';result.error=String(e);}
 result.source=result.sourceDrift.length?'REVALIDATE':'PIN_MATCH';
 reports.push(result);
}
const failed=reports.filter(r=>r.fixture!=='PASS').length;
const revalidate=reports.filter(r=>r.source==='REVALIDATE').length;
console.log(JSON.stringify({sourceRef,manifestMain:manifest.main,fixturePass:reports.length-failed,fixtureFail:failed,sourceRevalidate:revalidate,unexpectedSourceDrift:changed,productionAcceptance:'NOT_RUN',reports},null,2));
// Known source drift still blocks promotion; unexpected drift or unavailable refs also fail closed.
process.exitCode=failed?1:(changed.length||revalidate)?2:0;

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { composeActors, inspectAssembly } from './compose-actors.mjs';

const here=dirname(fileURLToPath(import.meta.url));
const pins=JSON.parse(readFileSync(resolve(here,'actor-assembly-pins.json'),'utf8'));
const inputRoot=resolve(process.argv[2]||'.'), output=resolve(process.argv[3]||'');
if(!process.argv[3])throw Error('Usage: node export-actors.mjs <repo containing pinned inputs> <fresh output directory>');
const files={};
for(const [key,p] of Object.entries(pins.pins)){
  const bytes=readFileSync(resolve(inputRoot,p.file));
  const actual=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
  if(actual!==p.gitBlobSha)throw Error(key+' changed: expected '+p.gitBlobSha+', got '+actual+'; repin and review');
  files[key]=JSON.parse(bytes.toString('utf8'));
}
const audit={sourceCommit:pins.sourceCommit,studyOnly:true,results:{}};
const builds={};
for(const lod of ['mid','near']){
  const d=composeActors({body:files.body,head:files.head,eyes:files.eyes,hair:files[lod==='mid'?'hairMid':'hairNear'],horse:files[lod==='mid'?'horseMid':'horseNear']},lod);
  const stats=inspectAssembly(d);
  if(JSON.stringify(stats)!==JSON.stringify(pins.observed[lod]))throw Error(lod+' structural regression');
  builds[lod]=JSON.stringify(d);
  audit.results[lod]=stats;
}
mkdirSync(output,{recursive:false});
for(const [lod,bytes] of Object.entries(builds))writeFileSync(resolve(output,'actors-'+lod+'.gltf'),bytes,{flag:'wx'});
writeFileSync(resolve(output,'actor-assembly-audit.json'),JSON.stringify(audit,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(audit,null,2));

import { readFileSync, realpathSync, statSync } from 'node:fs';
import { resolve, relative, isAbsolute, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { evaluate } from './evaluate.mjs';
import { frameMetrics, inspectBundle } from './raw-audit.mjs';

export function makeLoader(root) {
  const base=realpathSync(root);
  return path=>{
    if(typeof path!=='string'||isAbsolute(path)||path.includes('\\')||path.split('/').some(x=>!x||x==='.'||x==='..'))throw Error('unsafe relative path');
    const actual=realpathSync(resolve(base,path)), rel=relative(base,actual);
    if(!rel||rel==='..'||rel.startsWith('..'+sep)||isAbsolute(rel))throw Error('path outside bundle');
    const stat=statSync(actual);
    if(!stat.isFile()||stat.size>256*1024*1024)throw Error('not a regular file or >256 MiB');
    const bytes=readFileSync(actual);
    const info={size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),gitBlobSha:createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')};
    if(bytes.length>=33&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.readUInt32BE(8)===13&&bytes.toString('ascii',12,16)==='IHDR'){
      info.png={width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20)};
    }
    if(path.endsWith('.json')){try{info.json=JSON.parse(bytes.toString('utf8'));}catch{}}
    return info;
  };
}
export function audit(root,reportPath){
  const loader=makeLoader(root), file=loader(reportPath);
  if(!file.json)throw Error('invalid report JSON');
  return inspectBundle(file.json,loader,evaluate,frameMetrics);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const r=audit(process.argv[2],process.argv[3]||'report.json');
    console.log(JSON.stringify(r,null,2));
    process.exitCode=r.status==='EVIDENCE_COMPLETE'?0:r.status==='FAIL'?1:2;
  }catch(e){console.error('BLOCKED: '+e.message);process.exitCode=2;}
}

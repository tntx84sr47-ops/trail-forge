#!/usr/bin/env node
/** Offline reader for trusted, completed manual capture directories. No writes or acceptance. */
import {lstatSync,readFileSync,realpathSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {decodePng,comparePixels} from './m37-pixel-review.mjs';
import {inspectManualTriplet} from './m37-manual-triplet-policy.mjs';
const roles=['before','after','restored'];
function readRegular(dir,name,limit){
 const p=join(dir,name),info=lstatSync(p);
 if(!info.isFile()||info.size>limit||realpathSync(p)!==p)throw Error('Invalid capture file '+name);
 return readFileSync(p);
}
export function reviewManualTriplet(folder){
 const dir=realpathSync(folder);
 if(!lstatSync(dir).isDirectory())throw Error('Capture directory required');
 const report=JSON.parse(readRegular(dir,'manual-review.json',1024*1024).toString('utf8'));
 const images={},frames={};
 for(const role of roles){
  const bytes=readRegular(dir,role+'.png',80*1024*1024);
  const f=decodePng(bytes);frames[role]=f;
  images[role]={valid:true,width:f.width,height:f.height,sha:createHash('sha256').update(bytes).digest('hex')};
 }
 const result=inspectManualTriplet(report,images);
 if(result.status!=='MANUAL_REVIEWABLE')return result;
 const effect=comparePixels(frames.before,frames.after),restore=comparePixels(frames.before,frames.restored);
 return {...result,width:images.before.width,height:images.before.height,
  provenance:{spec_sha256:report.spec_sha256,world_sha256:report.world_sha256,height_sha256:report.height_sha256,preview_sha256:report.preview_sha256,method:report.method,driver:report.driver,spot:report.spot,hour:report.hour,weather:report.weather,tier:report.tier},
  provenanceScope:'receipt-declared file hashes; not independent source, camera or hardware authentication',
  units:'8-bit encoded RGB channel values, not linear light or perceptual distance',effect,restore,
  flags:{effectPixelIdentical:effect.maxChannelDelta===0&&effect.alphaChangedPixels===0,restorePixelIdentical:restore.maxChannelDelta===0&&restore.alphaChangedPixels===0}};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{if(process.argv.length!==3)throw Error('Usage: node m37-review-manual-triplet.mjs <capture-directory>');const r=reviewManualTriplet(process.argv[2]);console.log(JSON.stringify(r,null,2));process.exitCode=r.status==='MANUAL_REVIEWABLE'?0:1;}
 catch(e){console.error(String(e));process.exitCode=2;}
}

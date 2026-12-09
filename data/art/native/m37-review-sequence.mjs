#!/usr/bin/env node
/** Offline capture-sequence reader. Operator supplies actual timestamps and fixed-camera segment labels. */
import {readFileSync,statSync,realpathSync} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {decodePng} from './m37-pixel-review.mjs';
import {frameLuma,analyzeTemporal} from './m37-temporal-review.mjs';
export function reviewSequence(path){
 const file=realpathSync(path),dir=dirname(file);
 if(statSync(file).size>4*1024*1024)throw Error('Manifest too large');
 const m=JSON.parse(readFileSync(file,'utf8'));
 if(m.schema!==1||!Array.isArray(m.frames)||m.frames.length<3||m.frames.length>600)throw Error('Need schema 1 and 3–600 frames');
 for(const k of ['source_commit','world_commit'])if(!/^[0-9a-f]{40}$/.test(m[k]??''))throw Error('Missing commit '+k);
 for(const k of ['device','engine','driver','method','spot','cameraLabel'])if(typeof m[k]!=='string'||!m[k].trim())throw Error('Missing context '+k);
 const seen=new Set(),samples=[];let width=0,height=0;
 for(const f of m.frames){
  if(typeof f.file!=='string'||!/^frame-[0-9]{4,6}\.png$/.test(f.file)||seen.has(f.file)||!Number.isFinite(f.ms)||typeof f.segment!=='string'||!f.segment||! /^[0-9a-f]{64}$/.test(f.sha256??''))throw Error('Invalid or duplicate frame entry');
  seen.add(f.file);const p=join(dir,f.file);
  if(realpathSync(p)!==p||statSync(p).size>80*1024*1024)throw Error('Frame path or size');
  const bytes=readFileSync(p);
  if(createHash('sha256').update(bytes).digest('hex')!==f.sha256)throw Error('Frame hash mismatch '+f.file);
  const frame=decodePng(bytes);
  if(width&&(width!==frame.width||height!==frame.height))throw Error('Resolution changed; split capture');
  width=frame.width;height=frame.height;
  samples.push({ms:f.ms,segment:f.segment,tiles:frameLuma(frame)});
 }
 return {...analyzeTemporal(samples,m.thresholds),width,height,provenance:{source_commit:m.source_commit,world_commit:m.world_commit,device:m.device,engine:m.engine,driver:m.driver,method:m.method,spot:m.spot,cameraLabel:m.cameraLabel},provenanceScope:'operator-supplied context and timestamps; file hashes checked, camera and hardware not independently authenticated'};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{if(process.argv.length!==3)throw Error('Usage: node m37-review-sequence.mjs <manifest.json>');console.log(JSON.stringify(reviewSequence(process.argv[2]),null,2));}
 catch(e){console.error(String(e));process.exitCode=1;}
}

#!/usr/bin/env node
/** Offline capture-sequence reader. Operator supplies actual timestamps and fixed-camera segment labels. */
import {readFileSync,statSync,realpathSync} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {decodePng} from './m37-pixel-review.mjs';
import {frameLuma,analyzeTemporal} from './m37-temporal-review.mjs';
import {validateMotionSequence} from './m37-motion-sequence-policy.mjs';
import {frameTileRGB} from './m37-tile-chroma.mjs';
export function reviewSequence(path,{includeManualSamples=false}={}){
 const file=realpathSync(path),dir=dirname(file);
 const info=statSync(file);if(!info.isFile()||info.size>4*1024*1024)throw Error('Manifest type or size');
 const m=JSON.parse(readFileSync(file,'utf8'));
 if(m.schema!==1||!Array.isArray(m.frames)||m.frames.length<3||m.frames.length>600)throw Error('Need schema 1 and 3–600 frames');
 for(const k of ['source_commit','world_commit'])if(!/^[0-9a-f]{40}$/.test(m[k]??''))throw Error('Missing commit '+k);
 for(const k of ['device','engine','driver','method','spot','cameraLabel'])if(typeof m[k]!=='string'||!m[k].trim())throw Error('Missing context '+k);
 if(![m.thresholds?.stepThreshold,m.thresholds?.reversalThreshold,m.thresholds?.maxGapMs].every(v=>Number.isFinite(v)&&v>0))throw Error('Explicit positive review thresholds required');
 const manual=m.capture_kind===undefined?null:validateMotionSequence(m);
 const seen=new Set(),samples=[];let width=0,height=0,lastMs=-Infinity,totalBytes=0;
 for(const f of m.frames){
  if(typeof f.file!=='string'||!/^frame-[0-9]{4,6}\.png$/.test(f.file)||seen.has(f.file)||!Number.isFinite(f.ms)||typeof f.segment!=='string'||!f.segment||! /^[0-9a-f]{64}$/.test(f.sha256??''))throw Error('Invalid or duplicate frame entry');
  if(f.ms<=lastMs)throw Error('Nonincreasing timestamp');lastMs=f.ms;
  seen.add(f.file);const p=join(dir,f.file),info=statSync(p);
  if(realpathSync(p)!==p||!info.isFile()||info.size>80*1024*1024)throw Error('Frame path, type or size');
  const bytes=readFileSync(p);totalBytes+=bytes.length;
  if(manual&&totalBytes>m.total_bytes)throw Error('Manual sequence byte count exceeded');
  if(createHash('sha256').update(bytes).digest('hex')!==f.sha256)throw Error('Frame hash mismatch '+f.file);
  const frame=decodePng(bytes);
  if(width&&(width!==frame.width||height!==frame.height))throw Error('Resolution changed; split capture');
  width=frame.width;height=frame.height;
  samples.push({ms:f.ms,segment:f.segment,tiles:frameLuma(frame),...(manual&&includeManualSamples?{rgbTiles:frameTileRGB(frame)}:{})});
 }
 if(manual&&(width!==m.width||height!==m.height||totalBytes!==m.total_bytes))throw Error('Manual sequence dimensions or byte count mismatch');
 return {...analyzeTemporal(samples,m.thresholds),width,height,...(manual?{manualWeather:manual,...(includeManualSamples?{manualSamples:{receipt:m,samples}}:{})}:{}),provenance:{source_commit:m.source_commit,world_commit:m.world_commit,device:m.device,engine:m.engine,driver:m.driver,method:m.method,spot:m.spot,cameraLabel:m.cameraLabel},provenanceScope:'operator-supplied context and timestamps; file hashes checked, camera and hardware not independently authenticated'};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{if(process.argv.length!==3)throw Error('Usage: node m37-review-sequence.mjs <manifest.json>');console.log(JSON.stringify(reviewSequence(process.argv[2]),null,2));}
 catch(e){console.error(String(e));process.exitCode=1;}
}

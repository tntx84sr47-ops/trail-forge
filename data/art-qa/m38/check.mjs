import { readFileSync } from 'node:fs';
import { evaluate } from './evaluate.mjs';

const scenes=['camp','forest_river','market_stable'];
const devices=['iphone','macbook_m2_8gb'];
const fields=['hero_anatomy','motion_contact','horse_tack','npc_identity','material_response','world_lighting','readability','no_visual_regression'];
const emptyRun=()=>Object.fromEntries(['physical','hardware','os','backend','engine','quality','cameraHash','lightingHash','poseHash','routeHash','capture','rawLog','thermalState','seed','actorCount','width','height','internalWidth','internalHeight','seconds','sha','fps','onePercentLow','p95Ms','p99Ms','slowFraction','firstFps','lastFps','peakMemoryMb','drawCalls','triangles','crashed'].map(k=>[k,null]));
const template={version:1,baseSha:null,candidateSha:null,assetManifestSha:null,wd4Evidence:null,wd4Approved:null,importEvidence:null,parityEvidence:null,ownerApproval:null,pairs:devices.flatMap(device=>scenes.map(scene=>({device,scene,before:emptyRun(),after:emptyRun(),reviewer:null,reviewEvidence:null,visual:Object.fromEntries(fields.map(k=>[k,null]))}))),stress:devices.map(device=>({device,physical:null,sha:null,hardware:null,os:null,backend:null,rawLog:null,thermalState:null,seconds:null,firstFps:null,lastFps:null,peakMemoryMb:null,crashed:null,memoryWarning:null}))};
if(process.argv[2]==='--template'){
  console.log(JSON.stringify(template,null,2));
}else{
  try{
    const r=evaluate(JSON.parse(readFileSync(process.argv[2],'utf8')));
    console.log(JSON.stringify(r,null,2));
    process.exitCode=r.status==='EVIDENCE_COMPLETE'?0:r.status==='FAIL'?1:2;
  }catch(e){console.error('BLOCKED: '+e.message);process.exitCode=2;}
}

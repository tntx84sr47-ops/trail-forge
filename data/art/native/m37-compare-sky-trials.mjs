/** Paired manual weather evidence, aligned by simulated time rather than frame number.
 * Offline triage only; never a visual or device gate. */
import {realpathSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {reviewSequence} from './m37-review-sequence.mjs';
const scalarKeys=['source_commit','world_commit','device','engine','method','driver','spot','cameraLabel','hour','tier','weather_from','weather_to','spec_sha256','world_sha256','height_sha256','preview_sha256','width','height'];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const rounded=v=>Math.round(v*1e6)/1e6;
export function compareSkyTrials(fixedPath,trialPath){
 if(realpathSync(fixedPath)===realpathSync(trialPath))throw Error('Distinct capture receipts required');
 const fixed=reviewSequence(fixedPath,{includeManualSamples:true}),trial=reviewSequence(trialPath,{includeManualSamples:true});
 const a=fixed.manualSamples,b=trial.manualSamples;
 if(!a||!b||a.receipt.sky_trial!==false||b.receipt.sky_trial!==true)throw Error('Require fixed sky then trial sky manual sequences');
 for(const k of scalarKeys)if(a.receipt[k]!==b.receipt[k])throw Error('Mismatched capture '+k);
 for(const k of ['position','basis','window','fov','near','far','current'])if(!same(a.receipt.camera[k],b.receipt.camera[k]))throw Error('Mismatched camera '+k);
 const tolerance=.075,phaseTolerance=.025;
 // Fixed samples are anchors; each trial sample may be used at most once.
 // A pair across a weather phase mismatch is not comparable.
 let j=0;const pairs=[],unmatched=[];
 for(let i=0;i<a.receipt.frames.length;i++){
  const f=a.receipt.frames[i];
  while(j<b.receipt.frames.length&&b.receipt.frames[j].sim_seconds<f.sim_seconds-tolerance)j++;
  let best=-1,bestDelta=Infinity;
  for(let k=j;k<b.receipt.frames.length;k++){
   const g=b.receipt.frames[k],d=Math.abs(g.sim_seconds-f.sim_seconds);
   if(g.sim_seconds>f.sim_seconds+tolerance)break;
   if(d<=tolerance&&Math.abs(g.weather_mix-f.weather_mix)<=phaseTolerance&&d<bestDelta){best=k;bestDelta=d;}
  }
  if(best<0){unmatched.push(i);continue;}
  const g=b.receipt.frames[best],d=a.samples[i].tiles.map((x,k)=>b.samples[best].tiles[k]-x);
  pairs.push({fixedIndex:i,trialIndex:best,simSeconds:f.sim_seconds,phase:f.weather_mix,offsetSeconds:rounded(bestDelta),meanSignedLuma:rounded(d.reduce((s,x)=>s+x,0)/64),meanAbsoluteLuma:rounded(d.reduce((s,x)=>s+Math.abs(x),0)/64),maxTileDelta:rounded(Math.max(...d.map(Math.abs)))});
  j=best+1;
 }
 const phaseCounts={before:pairs.filter(p=>p.phase===0).length,transition:pairs.filter(p=>p.phase>0&&p.phase<1).length,settled:pairs.filter(p=>p.phase===1).length};
 const coverage=pairs.length/Math.max(a.samples.length,b.samples.length),warnings=[];
 if(coverage<.75||Object.values(phaseCounts).some(n=>n<3))warnings.push('Limited paired coverage; repeat capture before comparing appearance.');
 if(fixed.manualWeather.wideGaps||trial.manualWeather.wideGaps)warnings.push('Sampling gaps present; fast transient events may be missed.');
 if(a.receipt.method!=='mobile'||a.receipt.driver!=='metal')warnings.push('Not mobile/Metal capture.');
 return {schema:1,status:'PAIRED_DIAGNOSTICS',scope:'matched sampled tile brightness; not pixel correspondence, perceptual quality, GPU cost or FPS',spot:a.receipt.spot,weatherFrom:a.receipt.weather_from,weatherTo:a.receipt.weather_to,hour:a.receipt.hour,tier:a.receipt.tier,alignment:{toleranceSeconds:tolerance,phaseTolerance,matched:pairs.length,fixedFrames:a.samples.length,trialFrames:b.samples.length,coverage:rounded(coverage),phaseCounts,unmatchedFixed:unmatched,unmatchedTrial:b.samples.length-pairs.length},fixed:{steps:fixed.steps.length,reversals:fixed.reversals.length,wideGaps:fixed.manualWeather.wideGaps},trial:{steps:trial.steps.length,reversals:trial.reversals.length,wideGaps:trial.manualWeather.wideGaps,skyPaletteCommits:b.receipt.frames.at(-1).sky_updates},pairs,warnings,visualAccepted:false,deviceAccepted:false,nativeGateAccepted:false};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{if(process.argv.length!==4)throw Error('Usage: node m37-compare-sky-trials.mjs <fixed/sequence.json> <trial/sequence.json>');console.log(JSON.stringify(compareSkyTrials(process.argv[2],process.argv[3]),null,2));}
 catch(e){console.error(String(e));process.exitCode=1;}
}

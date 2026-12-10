/** Two independent matched captures: distinguish observed repeat noise from restoration residuals.
 * No threshold, device certification, or artistic acceptance is inferred. */
import {readFileSync,realpathSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {decodePng,comparePixels} from './m37-pixel-review.mjs';
import {inspectEvidence} from './m37-capture-evidence.mjs';
const roles=['before','after','restored'];
const fields=['source_commit','world_commit','world_sha256','height_sha256','spec_sha256','world','spot','zone','hour','weather','tier','static_sky_requested','settle_frames','method','driver','engine','adapter','device','build','camera_position','camera_basis','viewport','spot_ground_y','height_path'];
const camera=['back','up','look','lookUp','fovY','near','far'];
export function requireMatched(a,b){
 for(const k of fields)if(a?.[k]===undefined||a[k]===null||a[k]!==b?.[k])throw Error('Unmatched capture: '+k);
 for(const k of camera)if(!Number.isFinite(a.camera_contract?.[k])||a.camera_contract[k]!==b.camera_contract?.[k])throw Error('Unmatched camera: '+k);
}
export function loadRun(folder){
 const report=JSON.parse(readFileSync(join(folder,'report.json'),'utf8')),frames={},images={};
 for(const role of roles){
  const bytes=readFileSync(join(folder,role+'.png')),frame=decodePng(bytes);
  frames[role]=frame;images[role]={valid:true,width:frame.width,height:frame.height,sha:createHash('sha256').update(bytes).digest('hex')};
 }
 const evidence=inspectEvidence(report,images,{method:'mobile',driver:'metal',requireProvenance:true});
 if(evidence.status!=='REVIEWABLE')throw Error('Invalid capture evidence: '+evidence.issues.join(', '));
 return {report,frames};
}
export function compareRuns(a,b){
 requireMatched(a.report,b.report);
 const x=a.frames,y=b.frames;
 const beforeNoise=comparePixels(x.before,y.before),afterNoise=comparePixels(x.after,y.after);
 const restoreA=comparePixels(x.before,x.restored),restoreB=comparePixels(y.before,y.restored);
 const effectA=comparePixels(x.before,x.after),effectB=comparePixels(y.before,y.after);
 const baseline=beforeNoise.mae;
 const ratio=v=>baseline>0?v/baseline:null;
 const maxRestoreTile=restoreA.tileMAE.map((v,i)=>v===null?null:Math.max(v,restoreB.tileMAE[i]));
 const excessTileMAE=maxRestoreTile.map((v,i)=>v===null?null:Math.max(0,v-beforeNoise.tileMAE[i]));
 return {schema:1,status:'REVIEWABLE',scope:'two-run observed variation only; not a calibrated statistical tolerance',spot:a.report.spot,source_commit:a.report.source_commit,world_commit:a.report.world_commit,width:x.before.width,height:x.before.height,beforeNoise,afterNoise,restoreA,restoreB,effectA,effectB,restoreToBaselineRatio:[ratio(restoreA.mae),ratio(restoreB.mae)],excessTileMAE,flags:{zeroObservedBaseline:beforeNoise.maxChannelDelta===0&&beforeNoise.alphaChangedPixels===0,restorationRGBMAEAboveObservedBaseline:Math.max(restoreA.mae,restoreB.mae)>baseline,restorationAlphaChangesAboveObservedBaseline:Math.max(restoreA.alphaChangedPixels,restoreB.alphaChangedPixels)>beforeNoise.alphaChangedPixels},visualAccepted:false,deviceAccepted:false};
}
export function compareFolders(a,b){
 if(realpathSync(a)===realpathSync(b))throw Error('Two separate capture directories required');
 return compareRuns(loadRun(a),loadRun(b));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{if(process.argv.length!==4)throw Error('Usage: node m37-repeatability.mjs <capture-a> <capture-b>');console.log(JSON.stringify(compareFolders(process.argv[2],process.argv[3]),null,2));}
 catch(e){console.error(String(e));process.exitCode=1;}
}

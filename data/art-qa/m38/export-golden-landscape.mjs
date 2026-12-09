// Offline review, using WORLD's existing immutable height/anchor export.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {readGolden,terrainPatch,checkpointPatches,lodError,stageGolden} from './golden-landscape.mjs';
import {terrainReviewGltf,goldenOverviewSvg} from './golden-landscape-review.mjs';
const here=dirname(fileURLToPath(import.meta.url)),audit=JSON.parse(readFileSync(resolve(here,'golden-landscape-audit.json'),'utf8'));
const [worldRoot,out]=process.argv.slice(2);
if(!out)throw Error('Usage: node export-golden-landscape.mjs <world checkout> <fresh output directory>');
function pinned(p){const b=readFileSync(resolve(worldRoot,p.path));if(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')!==p.sha)throw Error('source changed: '+p.path);return b;}
const g=readGolden(JSON.parse(pinned(audit.pins.metadata).toString('utf8')),pinned(audit.pins.height));
const stage=stageGolden(g),lod=audit.lod.map(r=>lodError(g,r.step));
for(let i=0;i<lod.length;i++)for(const k of ['triangles','maxHeightErrorM','rmsHeightErrorM'])if(Math.abs(lod[i][k]-audit.lod[i][k])>1e-8)throw Error('LOD audit mismatch '+k);
const patches=[{id:'overview',patch:terrainPatch(g,{step:5})},...checkpointPatches(g)];
const builds=patches.map(({id,patch})=>[id+'-terrain-review.gltf',JSON.stringify(terrainReviewGltf(g,patch,b=>Buffer.from(b).toString('base64'),{name:id}))]);
mkdirSync(resolve(out),{recursive:false});
for(const [name,data] of builds)writeFileSync(resolve(out,name),data,{flag:'wx'});
writeFileSync(resolve(out,'golden-stage-anchors.json'),JSON.stringify(stage,null,2)+'\n',{flag:'wx'});
writeFileSync(resolve(out,'golden-overview.svg'),goldenOverviewSvg(g,stage),{flag:'wx'});
console.log('Four separate terrain reviews and source anchors; no native integration or performance claim.');

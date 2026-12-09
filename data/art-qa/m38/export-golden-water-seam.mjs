// Standalone offline candidate: source-pin gate, geometry checks, glTF and report.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readGolden} from './golden-landscape.mjs';
import {buildSeamTile,assembleGoldenTiles} from './golden-seam-tiles.mjs';
import {terrainReviewGltf} from './golden-landscape-review.mjs';
import {waterReview,auditWaterReview,appendWaterReview,waterTerrainFit} from './golden-water-review.mjs';
import {junctionAudit} from './golden-water-junction.mjs';
import {resolveWaterJunctions} from './resolve-water-junctions.mjs';
import {waterSeamAudit} from './water-seam-audit.mjs';
import {reconcileWaterSeams} from './reconcile-water-seams.mjs';
const here=dirname(fileURLToPath(import.meta.url)),load=n=>JSON.parse(readFileSync(resolve(here,n),'utf8'));
const saved=load('golden-water-seam-audit.json'),tiles=load('golden-seam-audit.json').tiles;
const [root,out]=process.argv.slice(2);if(!root||!out)throw Error('Usage: node export-golden-water-seam.mjs <pinned world checkout> <fresh output directory>');
function pinned(p){const b=readFileSync(resolve(root,p.path));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),p.sha,p.path);return b;}
const g=readGolden(JSON.parse(pinned(saved.pins[0])),pinned(saved.pins[1]));
const r=resolveWaterJunctions(waterReview(g,JSON.parse(pinned(saved.pins[2])).rivers)),a=waterSeamAudit(r),b=reconcileWaterSeams(r,a,{radius:saved.radiusM}),after=waterSeamAudit(b);
const alt=waterSeamAudit(b,{cell:4});
for(const key of ['heightMismatchIntervals','flowMismatchIntervals','partialIntervals']){assert.equal(a.stats[key],saved.before[key]);assert.equal(after.stats[key],0);assert.equal(alt.stats[key],0);}
const j=junctionAudit(b),fp=Object.fromEntries(['lake','rivers'].map(k=>[k,{p:b[k].p.map(Math.fround)}])),fj=junctionAudit(fp);
for(const k of ['lakeLake','lakeRiver','riverRiver']){assert.equal(j[k].overlapPairs,0);assert.equal(fj[k].overlapPairs,0);}
const mesh=auditWaterReview(g,b),fit=waterTerrainFit(g,b,tiles,buildSeamTile);for(const k of ['lake','rivers']){assert.equal(fit[k].hiddenVertices,0);assert.equal(mesh[k].triangles,saved.mesh[k].triangles);}
const enc=b=>Buffer.from(b).toString('base64'),terrain=terrainReviewGltf(g,assembleGoldenTiles(g,tiles),enc,{name:'GoldenAdaptiveTerrain'}),doc=appendWaterReview(terrain,b,enc);
assert.equal(doc.buffers.reduce((n,b)=>n+b.byteLength,0)-terrain.buffers.reduce((n,b)=>n+b.byteLength,0),saved.portable.rawBytes);
doc.extras.waterOverlapUnresolved=true;doc.extras.waterSeamCandidate={radiusM:saved.radiusM,projectedOverlapPairs:0,sharedEdgeHeightGapM:after.stats.maxHeightGapM,experimentalVisualEnvelope:true,physicsUnchanged:true,nativeAcceptance:false};
mkdirSync(resolve(out),{recursive:false});
writeFileSync(resolve(out,'golden-water-seam-review.gltf'),JSON.stringify(doc),{flag:'wx'});
writeFileSync(resolve(out,'golden-water-seam-report.json'),JSON.stringify({before:a.stats,after:after.stats,blend:b.stats,mesh,fit,float32:fj},null,2)+'\n',{flag:'wx'});
console.log('Offline visual envelope only; source hydrology and native acceptance not approved.');

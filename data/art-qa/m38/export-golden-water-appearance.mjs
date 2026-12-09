// Offline appearance candidate; source geometry and runtime remain unchanged.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readGolden} from './golden-landscape.mjs';
import {assembleGoldenTiles} from './golden-seam-tiles.mjs';
import {terrainReviewGltf} from './golden-landscape-review.mjs';
import {waterReview,appendWaterReview} from './golden-water-review.mjs';
import {resolveWaterJunctions} from './resolve-water-junctions.mjs';
import {waterSeamAudit} from './water-seam-audit.mjs';
import {reconcileWaterSeams} from './reconcile-water-seams.mjs';
import {waterAppearance,appendWaterAppearance} from './water-appearance.mjs';
const here=dirname(fileURLToPath(import.meta.url)),load=n=>JSON.parse(readFileSync(resolve(here,n),'utf8'));
const saved=load('golden-water-appearance-audit.json'),tiles=load('golden-seam-audit.json').tiles;
const [root,out]=process.argv.slice(2);if(!root||!out)throw Error('Usage: node export-golden-water-appearance.mjs <pinned world checkout> <fresh output directory>');
function pinned(p){const b=readFileSync(resolve(root,p.path));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),p.sha,p.path);return b;}
const g=readGolden(JSON.parse(pinned(saved.pins[0])),pinned(saved.pins[1]));
const r=resolveWaterJunctions(waterReview(g,JSON.parse(pinned(saved.pins[2])).rivers)),b=reconcileWaterSeams(r,waterSeamAudit(r)),a=waterAppearance(b);
assert.equal(a.stats.uniquePositions,saved.stats.uniquePositions);
assert.equal(a.stats.normalChangedRecords,saved.stats.normalChangedRecords);
for(const k of ['lake','rivers'])for(const attr of ['p','uv','flow','depth','indices'])assert.equal(a[k][attr],b[k][attr]);
const enc=b=>Buffer.from(b).toString('base64'),terrain=terrainReviewGltf(g,assembleGoldenTiles(g,tiles),enc,{name:'GoldenAdaptiveTerrain'}),doc=appendWaterAppearance(terrain,a,enc,appendWaterReview);
assert.equal(doc.buffers.reduce((n,b)=>n+b.byteLength,0)-terrain.buffers.reduce((n,b)=>n+b.byteLength,0),saved.portable.rawBytes);
mkdirSync(resolve(out),{recursive:false});
writeFileSync(resolve(out,'golden-water-appearance-review.gltf'),JSON.stringify(doc),{flag:'wx'});
writeFileSync(resolve(out,'golden-water-appearance-report.json'),JSON.stringify(saved,null,2)+'\n',{flag:'wx'});
console.log('Opaque offline diagnostic; foam/roughness masks require a renderer. No native acceptance.');

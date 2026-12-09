// Staging export only; no Godot project or gameplay changes.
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
import {waterAppearance} from './water-appearance.mjs';
import {appendPackedWater} from './water-packed-gltf.mjs';
const here=dirname(fileURLToPath(import.meta.url)),load=n=>JSON.parse(readFileSync(resolve(here,n),'utf8'));
const saved=load('golden-water-staging-audit.json'),tiles=load('golden-seam-audit.json').tiles;
const [root,out]=process.argv.slice(2);if(!root||!out)throw Error('Usage: node export-golden-water-staging.mjs <pinned world root> <fresh output directory>');
function pinned(p){const b=readFileSync(resolve(root,p.path));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),p.sha,p.path);return b;}
const raw=saved.pins.files.map(pinned),g=readGolden(JSON.parse(raw[0]),raw[1]),r=resolveWaterJunctions(waterReview(g,JSON.parse(raw[2]).rivers)),b=reconcileWaterSeams(r,waterSeamAudit(r)),a=waterAppearance(b);
const enc=b=>Buffer.from(b).toString('base64'),terrain=terrainReviewGltf(g,assembleGoldenTiles(g,tiles),enc,{name:'GoldenAdaptiveTerrain'}),{doc,sidecars,stats}=appendPackedWater(terrain,a,enc,appendWaterReview);
assert.deepEqual(stats,saved.stats);assert.equal(doc.buffers.reduce((s,b)=>s+b.byteLength,0),saved.fullPackedBytes);
const outputs={'golden-water-staging.gltf':Buffer.from(JSON.stringify(doc)),'lake-water-mask.rg8':Buffer.from(sidecars.lake),'rivers-water-mask.rg8':Buffer.from(sidecars.rivers)};
const manifest={schema:1,reviewOnly:true,nativeAcceptance:false,pins:saved.pins,maskLayout:doc.extras.waterMaskLayout,stats,outputs:Object.entries(outputs).map(([path,b])=>({path,bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')}))};
mkdirSync(resolve(out),{recursive:false});for(const [name,b] of Object.entries(outputs))writeFileSync(resolve(out,name),b,{flag:'wx'});writeFileSync(resolve(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});

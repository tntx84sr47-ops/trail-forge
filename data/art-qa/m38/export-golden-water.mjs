// Offline source-pinned water study on the selected adaptive terrain, not a runtime water renderer.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {readGolden} from './golden-landscape.mjs';
import {buildSeamTile,assembleGoldenTiles} from './golden-seam-tiles.mjs';
import {terrainReviewGltf} from './golden-landscape-review.mjs';
import {waterReview,auditWaterReview,appendWaterReview,waterTerrainFit} from './golden-water-review.mjs';
const here=dirname(fileURLToPath(import.meta.url)),load=n=>JSON.parse(readFileSync(resolve(here,n),'utf8'));
const audit=load('golden-water-audit.json'),tiles=load('golden-seam-audit.json');
const [root,out]=process.argv.slice(2);
if(!out)throw Error('Usage: node export-golden-water.mjs <pinned world checkout> <fresh output directory>');
function pinned(p){const b=readFileSync(resolve(root,p.path));if(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')!==p.sha)throw Error('source changed '+p.path);return b;}
const g=readGolden(JSON.parse(pinned(audit.pins.metadata)),pinned(audit.pins.height));
const r=waterReview(g,JSON.parse(pinned(audit.pins.map)).rivers),stats=auditWaterReview(g,r),fit=waterTerrainFit(g,r,tiles.tiles,buildSeamTile);
for(const k of ['lake','rivers']){
 for(const [name,v] of Object.entries(audit.meshes[k]))if(Math.abs(stats[k][name]-v)>1e-7*Math.max(1,Math.abs(v)))throw Error('water audit '+name);
 for(const [name,v] of Object.entries(audit.adaptiveTerrainFit[k]))if(Math.abs(fit[k][name]-v)>1e-7*Math.max(1,Math.abs(v)))throw Error('fit audit '+name);
}
const enc=b=>Buffer.from(b).toString('base64'),mesh=assembleGoldenTiles(g,tiles.tiles),terrain=terrainReviewGltf(g,mesh,enc,{name:'GoldenAdaptiveTerrain'});
const doc=appendWaterReview(terrain,r,enc);
if(doc.extras.waterReview.lake.vertices!==audit.portable.lakeVertices||doc.extras.waterReview.rivers.vertices!==audit.portable.riverVertices||doc.buffers.reduce((n,b)=>n+b.byteLength,0)-terrain.buffers.reduce((n,b)=>n+b.byteLength,0)!==audit.portable.rawBytes)throw Error('portable water audit mismatch');
mkdirSync(resolve(out),{recursive:false});
writeFileSync(resolve(out,'golden-water-terrain-review.gltf'),JSON.stringify(doc),{flag:'wx'});
writeFileSync(resolve(out,'golden-water-audit.json'),JSON.stringify(audit,null,2)+'\n',{flag:'wx'});
console.log('Static terrain/water diagnostic; no shader, overlap, bridge, or physics parity.');

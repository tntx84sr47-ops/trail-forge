// Offline reproduction only; does not replace the existing WORLD terrain runtime.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {readGolden} from './golden-landscape.mjs';
import {planGoldenTiles,assembleGoldenTiles,tileMapSvg} from './golden-seam-tiles.mjs';
import {terrainReviewGltf} from './golden-landscape-review.mjs';
const here=dirname(fileURLToPath(import.meta.url)),load=n=>JSON.parse(readFileSync(resolve(here,n),'utf8'));
const audit=load('golden-seam-audit.json'),source=load('golden-landscape-audit.json');
const [worldRoot,out]=process.argv.slice(2);
if(!out)throw Error('Usage: node export-golden-seam.mjs <world checkout> <fresh output directory>');
function pinned(p){const b=readFileSync(resolve(worldRoot,p.path));if(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')!==p.sha)throw Error('changed source '+p.path);return b;}
const g=readGolden(JSON.parse(pinned(source.pins.metadata).toString('utf8')),pinned(source.pins.height));
const rows=planGoldenTiles(g,{maxErrorM:audit.chosenToleranceM});
if(rows.length!==audit.tiles.length)throw Error('tile count');
for(let i=0;i<rows.length;i++){const a=rows[i],b=audit.tiles[i];for(const k of ['x','z','step','triangles','borderEdges','samples'])if(a[k]!==b[k])throw Error('tile mismatch '+k);if(JSON.stringify(a.reason)!==JSON.stringify(b.reason)||Math.abs(a.maxErrorM-b.maxErrorM)>1e-8)throw Error('tile error or protection mismatch');}
const mesh=assembleGoldenTiles(g,rows),doc=terrainReviewGltf(g,mesh,b=>Buffer.from(b).toString('base64'),{name:'GoldenAdaptiveTerrain'});
for(const k of ['triangles','vertices','outerBoundaryEdges','interiorEdges'])if(mesh[k]!==audit.welded[k])throw Error('welded mismatch '+k);
if(doc.buffers.reduce((n,b)=>n+b.byteLength,0)!==audit.welded.rawBytes)throw Error('buffer mismatch');
mkdirSync(resolve(out),{recursive:false});
writeFileSync(resolve(out,'golden-adaptive-terrain.gltf'),JSON.stringify(doc),{flag:'wx'});
writeFileSync(resolve(out,'golden-adaptive-lod.svg'),tileMapSvg(g,rows),{flag:'wx'});
writeFileSync(resolve(out,'golden-seam-audit.json'),JSON.stringify(audit,null,2)+'\n',{flag:'wx'});
console.log('Adaptive terrain review, '+mesh.triangles+' triangles, no unmatched interior edges.');

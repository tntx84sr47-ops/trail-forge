// Run with Node against a checkout whose source blobs match the recorded pins.
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readGolden} from './golden-landscape.mjs';
import {waterReview} from './golden-water-review.mjs';
import {junctionAudit} from './golden-water-junction.mjs';
const root=process.argv[2];if(!root)throw Error('Usage: node check-golden-water-junction.mjs <pinned world checkout>');
const saved=JSON.parse(readFileSync(resolve(dirname(fileURLToPath(import.meta.url)),'golden-water-junction-audit.json'),'utf8'));
function pinned(p){const b=readFileSync(resolve(root,p.path));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),p.sha,p.path);return b;}
const g=readGolden(JSON.parse(pinned(saved.pins.metadata)),pinned(saved.pins.height));
const w=waterReview(g,JSON.parse(pinned(saved.pins.map)).rivers);
const a=junctionAudit(w),b=junctionAudit(w,{cell:saved.alternateCellM});
assert.equal(a.triangles,saved.report.triangles);
for(const k of ['lakeLake','lakeRiver','riverRiver']){
 for(const field of ['overlapPairs','pairwiseAreaM2','nearCoplanarPairwiseAreaM2','maxAbsHeightGapM']){
  assert.ok(Math.abs(a[k][field]-saved.report[k][field])<1e-7,k+' '+field);
  assert.ok(Math.abs(a[k][field]-b[k][field])<1e-7,k+' alternate '+field);
 }
 assert.equal(a[k].candidatePairs,saved.report[k].candidatePairs);
 assert.deepEqual(a[k].bounds,saved.report[k].bounds);
}
console.log(JSON.stringify(a,null,2));

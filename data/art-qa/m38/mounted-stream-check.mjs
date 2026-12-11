// Repeat the actual pinned mounted-stream geometry audit in Node, outside gameplay.
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {createMountedStream,auditMountedStream} from './mounted-stream.mjs';
const here=dirname(fileURLToPath(import.meta.url)),read=n=>JSON.parse(readFileSync(resolve(here,n),'utf8'));
const a=read('actor-assembly-pins.json'),m=read('mounted-study-pins.json'),expected=read('mounted-stream-audit.json');
const [actorRoot,riderRoot]=process.argv.slice(2);
if(!riderRoot)throw Error('Usage: node mounted-stream-check.mjs <actor checkout> <rider checkout>');
function pinned(root,path,sha){
 const full=resolve(root,path),bytes=readFileSync(full);
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,'changed source '+path);
 return {full,bytes};
}
const doc=k=>JSON.parse(pinned(actorRoot,a.pins[k].file,a.pins[k].gitBlobSha).bytes.toString('utf8'));
const mod=k=>import(pathToFileURL(pinned(riderRoot,m.sources[k].path,m.sources[k].sha).full).href);
const {createMountedPilot}=await mod('pilot'),{buildMountedTack}=await mod('tack');
const catalog=JSON.parse(pinned(riderRoot,m.sources.catalog.path,m.sources.catalog.sha).bytes.toString('utf8'));
const body=doc('body'),horse=doc('horseMid'),pilot=createMountedPilot(horse,Buffer.from(horse.buffers[0].uri.split(',')[1],'base64'),body);
const results={};
for(const detail of ['mid','near']){
 const stream=createMountedStream(pilot,buildMountedTack,catalog,m.worn,{detail});
 const r=auditMountedStream(stream),e=expected.results[detail];
 for(const k of ['samples','transitions','triangles','positionBytes','indexBytes','retainedBuffers'])assert.equal(r[k],e[k],k);
 for(const k of ['maxFootM','maxHandM','maxReinM','maxLoopVertexM','maxConsecutiveVertexM','maxNormalError','maxTriangleAspect','minTriangleArea2'])assert.ok(Math.abs(r[k]-e[k])<=1e-6*Math.max(1,Math.abs(e[k])),k);
 results[detail]=r;
}
// Reject a malformed later frame before mutating any retained vertex buffer.
let fault=false;
const badBuilder=(...args)=>{const b=buildMountedTack(...args);if(fault)b.at(-1).indices[0]=65535;return b;};
const bad=createMountedStream(pilot,badBuilder,catalog,m.worn);
const before=bad.batches.map(b=>Array.from(b.positions));fault=true;
assert.throws(()=>bad.sample('Walk',.25),/topology/);
assert.deepEqual(bad.batches.map(b=>Array.from(b.positions)),before);
console.log(JSON.stringify({results,atomicTopologyRejection:true},null,2));

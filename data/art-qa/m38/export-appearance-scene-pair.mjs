// Export matched explicit appearance variants without altering canonical receipts.
// All construction and parity checks finish before creating the fresh output directory.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readGolden} from './golden-landscape.mjs';
import {waterReview,appendWaterReview} from './golden-water-review.mjs';
import {resolveWaterJunctions} from './resolve-water-junctions.mjs';
import {waterSeamAudit} from './water-seam-audit.mjs';
import {reconcileWaterSeams} from './reconcile-water-seams.mjs';
import {waterAppearance} from './water-appearance.mjs';
import {appendPackedWater} from './water-packed-gltf.mjs';
import {assembleGoldenTiles} from './golden-seam-tiles.mjs';
import {buildAppearancePair,compareAppearancePair,APPEARANCE_VERSION} from './appearance-scene-pair.mjs';
import {combinedNativePayload} from './combined-native-payload.mjs';
import {packCombinedNative,unpackCombinedNative} from './combined-native-compact.mjs';
const here=dirname(fileURLToPath(import.meta.url)),load=n=>JSON.parse(readFileSync(resolve(here,n),'utf8'));
const [root,out,spanArg='100']=process.argv.slice(2),span=Number(spanArg);
assert.ok(root&&out&&[60,100].includes(span)&&process.argv.length<=5,'Usage: node export-appearance-scene-pair.mjs <pinned-world-root> <new-output-dir> [100|60]');
const audit=load('golden-spatial-scene-package-audit.json'),plan=load('golden-water-corridor-lod-plan.json');
const expected=audit.cases.find(c=>c.terrainSpan===span&&c.waterSpan===span);
assert.ok(expected);
const raw=audit.pins.map(p=>{const b=readFileSync(resolve(root,p.path));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),p.sha,p.path);return b;});
const g=readGolden(JSON.parse(raw[0]),raw[1]),terrain=assembleGoldenTiles(g,plan.rows,plan.size),r=resolveWaterJunctions(waterReview(g,JSON.parse(raw[2]).rivers)),water=waterAppearance(reconcileWaterSeams(r,waterSeamAudit(r))),enc=b=>Buffer.from(b).toString('base64'),dec=s=>Buffer.from(s,'base64');
const packed=appendPackedWater({asset:{version:'2.0'},scene:0,scenes:[{nodes:[]}]},water,enc,appendWaterReview).doc;
const pair=buildAppearancePair(g,terrain,water,packed,dec,enc,{span}),parity=compareAppearancePair(pair.original.doc,pair.candidate.doc,dec);
assert.equal(parity.triangles,expected.triangles);assert.equal(parity.bytes,expected.rawBytes);
assert.equal(Buffer.byteLength(JSON.stringify(pair.original.doc)),expected.jsonChars);
const sha=b=>createHash('sha256').update(b).digest('hex'),json=x=>Buffer.from(JSON.stringify(x));
const packages=[];
for(const [name,doc,version] of [['baseline',pair.original.doc,'m38-spatial-baseline'],['candidate',pair.candidate.doc,APPEARANCE_VERSION]]){
 const gltf=json(doc),payload=combinedNativePayload(doc,dec,expected);
 payload.source={worldRevision:audit.worldRevision,pins:audit.pins,terrainSpan:span,waterSpan:span,gltfSHA256:sha(gltf),appearanceVersion:version};
 const expanded=json(payload),{descriptor,binary}=packCombinedNative(payload),round=unpackCombinedNative(descriptor,binary);
 assert.deepEqual(round,payload);assert.equal(binary.length,expected.rawBytes);
 const files=[['combined-native.json',json(descriptor)],['combined-native.bin',Buffer.from(binary)]];
 const manifest=json({schema:1,format:'M38-COMPACT-NATIVE-LE',reviewOnly:true,nativeAcceptance:false,source:payload.source,expandedSHA256:sha(expanded),stats:payload.stats,outputs:files.map(([path,b])=>({path,bytes:b.length,sha256:sha(b)}))});
 packages.push({name,gltf,expanded,files,manifest,source:payload.source,receipt:{appearanceVersion:version,gltfSHA256:sha(gltf),expandedSHA256:sha(expanded),compactManifestSHA256:sha(manifest),compactBinaryBytes:binary.length,nodes:payload.stats.nodes}});
}
assert.notEqual(packages[0].receipt.gltfSHA256,packages[1].receipt.gltfSHA256);
const summary={schema:1,reviewOnly:true,nativeAcceptance:false,worldRevision:audit.worldRevision,pins:audit.pins,span,parity,variants:packages.map(p=>({directory:p.name,...p.receipt}))};
mkdirSync(resolve(out),{recursive:false});
for(const p of packages){const dir=resolve(out,p.name),compact=resolve(dir,'compact');mkdirSync(dir);mkdirSync(compact);writeFileSync(resolve(dir,'scene.gltf'),p.gltf,{flag:'wx'});writeFileSync(resolve(dir,'expanded.json'),p.expanded,{flag:'wx'});for(const [n,b] of p.files)writeFileSync(resolve(compact,n),b,{flag:'wx'});writeFileSync(resolve(compact,'manifest.json'),p.manifest,{flag:'wx'});}
writeFileSync(resolve(out,'comparison.json'),json(summary),{flag:'wx'});console.log(JSON.stringify(summary,null,2));

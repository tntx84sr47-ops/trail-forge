// Convert exact staged glTF plus hash manifest to Godot review payload.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {nativeWaterPayload} from './water-native-payload.mjs';
const [root,out]=process.argv.slice(2);
if(!root||!out)throw Error('Usage: node export-water-native-payload.mjs <staging dir> <new json path>');
const manifest=JSON.parse(readFileSync(resolve(root,'manifest.json'),'utf8'));
assert.equal(manifest.schema,1);assert.equal(manifest.reviewOnly,true);assert.equal(manifest.nativeAcceptance,false);
const row=manifest.outputs.find(o=>o.path==='golden-water-staging.gltf');
assert.ok(row);
const bytes=readFileSync(resolve(root,row.path));
assert.equal(bytes.length,row.bytes);
assert.equal(createHash('sha256').update(bytes).digest('hex'),row.sha256);
const payload=nativeWaterPayload(JSON.parse(bytes),s=>Buffer.from(s,'base64'));
payload.source={gltfSHA256:row.sha256,pins:manifest.pins};
writeFileSync(resolve(out),JSON.stringify(payload),{flag:'wx'});

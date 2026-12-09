// Convert exact staged glTF plus hash manifest to Godot review payload.
import {readFileSync,writeFileSync,statSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {guardedNativePayload,checkedStagingRow} from './water-native-guard.mjs';
const [root,out]=process.argv.slice(2);
if(!root||!out)throw Error('Usage: node export-water-native-payload.mjs <staging dir> <new json path>');
const expected=JSON.parse(readFileSync(resolve(dirname(fileURLToPath(import.meta.url)),'water-interaction-pins.json'),'utf8')).world;
const manifestPath=resolve(root,'manifest.json');assert.ok(statSync(manifestPath).size<=65536,'manifest budget');
const manifest=JSON.parse(readFileSync(manifestPath,'utf8')),row=checkedStagingRow(manifest,expected);
const path=resolve(root,row.path);assert.equal(statSync(path).size,row.bytes);
const bytes=readFileSync(path);assert.equal(bytes.length,row.bytes);
assert.equal(createHash('sha256').update(bytes).digest('hex'),row.sha256);
const payload=guardedNativePayload(JSON.parse(bytes),s=>Buffer.from(s,'base64'));
payload.source={gltfSHA256:row.sha256,pins:manifest.pins};
writeFileSync(resolve(out),JSON.stringify(payload),{flag:'wx'});

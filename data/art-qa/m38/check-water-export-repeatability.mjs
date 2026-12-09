// Execute the real CLI chain twice in separate fresh directories; never touch runtime.
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {verifyWaterBundle} from './water-bundle-verify.mjs';
import {guardedNativePayload} from './water-native-guard.mjs';
const here=dirname(fileURLToPath(import.meta.url)),root=process.argv[2];
if(!root)throw Error('Usage: node check-water-export-repeatability.mjs <pinned-world-root>');
const expectedPins=JSON.parse(readFileSync(join(here,'water-interaction-pins.json'),'utf8')).world;
const sha256=b=>createHash('sha256').update(b).digest('hex');
const scratch=mkdtempSync(join(tmpdir(),'m38-water-repeat-'));
const run=(file,...args)=>{
 const p=spawnSync(process.execPath,[join(here,file),...args],{encoding:'utf8',timeout:180000,maxBuffer:4*1024*1024});
 assert.equal(p.error,undefined,p.error?.message);assert.equal(p.status,0,p.stderr||p.stdout);
};
try {
 const results=[];
 for(const id of ['a','b']){
  const dir=join(scratch,id),path=join(scratch,id+'.json');
  run('export-golden-water-staging.mjs',resolve(root),dir);
  run('export-water-native-payload.mjs',dir,path);
  const manifestBytes=readFileSync(join(dir,'manifest.json')),manifest=JSON.parse(manifestBytes),payloadBytes=readFileSync(path),payload=JSON.parse(payloadBytes);
  const files=Object.fromEntries(['golden-water-staging.gltf','lake-water-mask.rg8','rivers-water-mask.rg8'].map(n=>[n,readFileSync(join(dir,n))]));
  const stats=verifyWaterBundle({manifest,files,payload,expectedPins,sha256,decode:b=>b.toString('utf8'),guardedNativePayload:d=>guardedNativePayload(d,s=>Buffer.from(s,'base64'))});
  const hashes=Object.fromEntries(Object.entries({...files,'manifest.json':manifestBytes,'native-payload.json':payloadBytes}).map(([n,b])=>[n,{bytes:b.length,sha256:sha256(b)}]));
  results.push({hashes,stats});
 }
 assert.deepEqual(results[0],results[1],'two exports must be byte-identical by SHA256');
 console.log(JSON.stringify({status:'PASS',node:process.version,platform:process.platform,runs:2,subprocesses:4,...results[0],scope:'filesystem export and native payload only; no Godot or GPU'},null,2));
} finally {rmSync(scratch,{recursive:true,force:true});}

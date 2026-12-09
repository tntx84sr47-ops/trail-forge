import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync,mkdirSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {packCombinedNative} from './combined-native-compact.mjs';
const here=fileURLToPath(new URL('.',import.meta.url)),sha=b=>createHash('sha256').update(b).digest('hex'),json=v=>Buffer.from(JSON.stringify(v));
const blocks=['terrain','lake','rivers'].map((kind,material)=>{
 const b={name:kind+'_0_0',kind,material,min:[0,1,0],max:[2,1,2],positions:[0,1,0,0,1,2,2,1,0],normals:[0,1,0,0,1,0,0,1,0],colors:Array(9).fill(Math.fround(.3)),uv:[0,0,0,1,1,0],indices:[0,2,1]};
 if(kind!=='terrain'){b.depth=[.25,.5,.75];b.flow=[0,0,1,0,.5,.5];b.uv2=b.depth.flatMap((v,i)=>[v,Math.hypot(b.flow[i*2],b.flow[i*2+1])]);b.masks=[26,51,0,0,51,77,0,0,77,102,0,0];}return b;
});
const p={schema:1,reviewOnly:true,nativeAcceptance:false,coordinateSpace:'world XYZ, Y up; identity MeshInstance transform',winding:'Godot clockwise',materials:[{name:'relief'},{name:'lake'},{name:'rivers'}],blocks,stats:{nodes:3,triangles:3,byKind:{terrain:1,lake:1,rivers:1}},source:{gltfSHA256:'a'.repeat(64)}};
const root=mkdtempSync(join(tmpdir(),'m38-compact-receipt-')),dir=join(root,'compact'),input=join(root,'expanded.json');mkdirSync(dir);
let checks=0,runs=0;const ok=(v,m)=>{checks++;assert.ok(v,m);};
function packageFiles(payload){const {descriptor,binary}=packCombinedNative(payload),files={'combined-native.json':json(descriptor),'combined-native.bin':Buffer.from(binary)},manifest={schema:1,format:'M38-COMPACT-NATIVE-LE',reviewOnly:true,nativeAcceptance:false,source:payload.source,expandedSHA256:sha(json(payload)),stats:payload.stats,outputs:Object.entries(files).map(([path,b])=>({path,bytes:b.length,sha256:sha(b)}))};return {...files,'manifest.json':json(manifest)};}
const original=packageFiles(p),approved=sha(original['manifest.json']);
function write(files=original){for(const n of Object.keys(original)){rmSync(join(dir,n),{force:true});if(files[n])writeFileSync(join(dir,n),files[n]);}writeFileSync(input,json(p));}
function run(hash=approved){runs++;return spawnSync(process.execPath,[join(here,'verify-compact-native-receipt.mjs'),dir,input,hash],{encoding:'utf8',timeout:10000});}
function reject(r,pattern){ok(r.status!==0,r.stdout);if(pattern)ok(r.stderr.includes(pattern),r.stderr);}
try{
 write();let r=run();ok(r.status===0,r.stderr);const result=JSON.parse(r.stdout);ok(result.status==='MATCH');ok(result.expectedNodes===3&&result.triangles===3);ok(result.manifestSHA256===approved&&result.nativeAcceptance===false);
 write();reject(run('0'.repeat(64)),'approved manifest digest');
 write();const corrupt=Buffer.from(original['combined-native.bin']);corrupt[0]^=1;writeFileSync(join(dir,'combined-native.bin'),corrupt);reject(run());
 write();rmSync(join(dir,'combined-native.bin'));reject(run());
 write();rmSync(join(dir,'combined-native.bin'));symlinkSync(join(dir,'combined-native.json'),join(dir,'combined-native.bin'));reject(run(),'bounded regular file');
 write();writeFileSync(join(dir,'combined-native.json'),Buffer.alloc(262145));reject(run(),'bounded regular file');
 write();writeFileSync(input,Buffer.from(JSON.stringify(p,null,2)));reject(run());
 const changed=structuredClone(p);changed.blocks[0].colors[0]=Math.fround(.7);const tampered=packageFiles(changed);write(tampered);reject(run(),'approved manifest digest');
 // Even if attacker supplies a different valid manifest hash, unchanged independently verified source rejects it.
 write(tampered);reject(run(sha(tampered['manifest.json'])));
 // Self-consistent binary digest but wrong source channel must fail exact roundtrip.
 write();const b=Buffer.from(original['combined-native.bin']),d=JSON.parse(original['combined-native.json']);b.writeFloatLE(.7,d.blocks[0].attrs.colors.offset);const m=JSON.parse(original['manifest.json']);m.outputs[1].sha256=sha(b);const newManifest=json(m);writeFileSync(join(dir,'combined-native.bin'),b);writeFileSync(join(dir,'manifest.json'),newManifest);reject(run(sha(newManifest)));
 console.log(JSON.stringify({checks,runs,node:process.version,scope:'real Node receipt subprocesses on synthetic nine-vertex fixture; no Godot or canonical file export'}));
}finally{rmSync(root,{recursive:true,force:true});}

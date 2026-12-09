import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,copyFileSync,mkdirSync,rmSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {guardedNativePayload} from './water-native-guard.mjs';
import {WATER_BUNDLE_NAMES,compareWaterReceipt} from './water-export-receipt.mjs';
const here=fileURLToPath(new URL('.',import.meta.url)),pins=JSON.parse(readFileSync(join(here,'water-interaction-pins.json'))).world;
const sha256=b=>createHash('sha256').update(b).digest('hex'),json=v=>Buffer.from(JSON.stringify(v));
let checks=0,runs=0;const ok=(v,m)=>{checks++;assert.ok(v,m);};
const fixture=()=>{
 const d={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0,1]}],nodes:[],meshes:[],accessors:[],bufferViews:[],buffers:[]};
 function put(v,type,componentType,count,normalized=false){const width={5121:1,5123:2,5126:4}[componentType],b=Buffer.alloc(v.length*width);v.forEach((x,i)=>componentType===5121?b.writeUInt8(x,i):componentType===5123?b.writeUInt16LE(x,i*2):b.writeFloatLE(x,i*4));const buffer=d.buffers.push({byteLength:b.length,uri:'data:application/octet-stream;base64,'+b.toString('base64')})-1,bufferView=d.bufferViews.push({buffer,byteLength:b.length})-1;return d.accessors.push({bufferView,type,componentType,count,...(normalized?{normalized:true}:{})})-1;}
 for(const kind of ['lake','rivers']){
  const attributes={POSITION:put([0,1,0,0,1,1,1,1,0],'VEC3',5126,3),NORMAL:put([0,1,0,0,1,0,0,1,0],'VEC3',5126,3),COLOR_0:put([.2,.3,.4,.2,.3,.4,.2,.3,.4],'VEC3',5126,3),TEXCOORD_0:put([0,0,0,1,1,0],'VEC2',5126,3),_DEPTH:put([.1,.2,.3],'SCALAR',5126,3),_FLOW:put([.3,.4,0,0,.6,.8],'VEC2',5126,3),_WATER_MASK:put([0,38,0,0,128,56,0,0,255,102,0,0],'VEC4',5121,3,true)};
  d.nodes.push({name:kind+'_water_review',mesh:d.meshes.push({primitives:[{attributes,indices:put([0,1,2],'SCALAR',5123,3)}]})-1});
 }
 return d;
};
const receipt=files=>Object.fromEntries(Object.entries(files).map(([n,b])=>[n,{bytes:b.length,sha256:sha256(b)}]));
function bundle(doc=fixture()){
 const p=guardedNativePayload(doc,s=>Buffer.from(s,'base64')),files={'golden-water-staging.gltf':json(doc),'lake-water-mask.rg8':Buffer.from([0,38,128,56,255,102]),'rivers-water-mask.rg8':Buffer.from([0,38,128,56,255,102])};
 const stats=Object.fromEntries(['lake','rivers'].map(k=>[k,{vertices:3,rg8Bytes:6,glTFMaskBytes:12,floatMaskBytes:24}]));
 const manifest={schema:1,reviewOnly:true,nativeAcceptance:false,pins,stats,outputs:Object.entries(receipt(files)).map(([path,v])=>({path,...v}))};
 p.source={gltfSHA256:manifest.outputs[0].sha256,pins};return {...files,'manifest.json':json(manifest),'native-payload.json':json(p)};
}
const root=mkdtempSync(join(tmpdir(),'m38-receipt-')),code=join(root,'code'),stage=join(root,'stage');
try{
 mkdirSync(code);mkdirSync(stage);
 for(const n of ['verify-water-export-receipt.mjs','water-export-receipt.mjs','water-bundle-verify.mjs','water-native-guard.mjs','water-native-payload.mjs','water-interaction-pins.json'])copyFileSync(join(here,n),join(code,n));
 const original=bundle(),baseline={schema:1,pins,hashes:receipt(original)};
 const baselinePath=join(code,'golden-water-export-repeatability-audit.json');writeFileSync(baselinePath,json(baseline));
 const write=files=>{for(const n of WATER_BUNDLE_NAMES){rmSync(join(stage,n),{force:true});writeFileSync(join(stage,n),files[n]);}};
 const run=()=>{runs++;return spawnSync(process.execPath,[join(code,'verify-water-export-receipt.mjs'),stage,join(stage,'native-payload.json')],{encoding:'utf8',timeout:10000});};
 write(original);let r=run();ok(r.status===0,r.stderr);ok(JSON.parse(r.stdout).status==='MATCH');ok(JSON.parse(r.stdout).stats.lake.vertices===3);
 const pretty={...original,'manifest.json':Buffer.from(JSON.stringify(JSON.parse(original['manifest.json']),null,2))};write(pretty);r=run();ok(r.status===1);ok(JSON.parse(r.stdout).comparison.mismatches.map(x=>x.path).join()==='manifest.json');
 const changed=fixture();changed.extras={different:true};write(bundle(changed));r=run();ok(r.status===1);ok(JSON.parse(r.stdout).comparison.mismatches.some(x=>x.path==='golden-water-staging.gltf'));
 write(original);writeFileSync(join(stage,'lake-water-mask.rg8'),Buffer.from([1,38,128,56,255,102]));r=run();ok(r.status!==0);ok(r.stderr.includes('digest lake-water-mask.rg8'));
 write(original);rmSync(join(stage,'rivers-water-mask.rg8'));r=run();ok(r.status!==0);
 write(original);rmSync(join(stage,'rivers-water-mask.rg8'));symlinkSync(join(stage,'lake-water-mask.rg8'),join(stage,'rivers-water-mask.rg8'));r=run();ok(r.status!==0);ok(r.stderr.includes('invalid file'));
 write(original);writeFileSync(join(stage,'manifest.json'),Buffer.alloc(65537));r=run();ok(r.status!==0);ok(r.stderr.includes('invalid file'));
 write(original);writeFileSync(baselinePath,json({...baseline,pins:{revision:'wrong'}}));r=run();ok(r.status!==0);ok(r.stderr.includes('invalid baseline'));
 for(const name of WATER_BUNDLE_NAMES){const a=structuredClone(baseline.hashes);a[name].sha256='0'.repeat(64);const c=compareWaterReceipt(a,baseline,pins);ok(c.status==='MISMATCH');ok(c.mismatches.length===1&&c.mismatches[0].path===name);}
 for(const bad of [{...baseline.hashes,unexpected:{bytes:1,sha256:'0'.repeat(64)}},Object.fromEntries(Object.entries(baseline.hashes).slice(1)),{...baseline.hashes,'manifest.json':{bytes:-1,sha256:'0'.repeat(64)}}]){assert.throws(()=>compareWaterReceipt(bad,baseline,pins));checks++;}
 console.log(JSON.stringify({checks,runs,node:process.version,scope:'synthetic filesystem fixture and exact baseline comparator; no canonical export or Godot'}));
}finally{rmSync(root,{recursive:true,force:true});}

import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {guardedNativePayload} from './water-native-guard.mjs';
const pins=JSON.parse(readFileSync(new URL('./water-interaction-pins.json',import.meta.url))).world;
const cli=fileURLToPath(new URL('./export-water-native-payload.mjs',import.meta.url));
let checks=0;const ok=(v,m)=>{checks++;assert.ok(v,m);};
const hash=b=>createHash('sha256').update(b).digest('hex');
function fixture(){
 const d={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0,1]}],nodes:[],meshes:[],accessors:[],bufferViews:[],buffers:[]};
 function put(values,type,componentType,count,normalized=false){
  const b=Buffer.alloc(values.length*({5121:1,5123:2,5126:4}[componentType]));
  values.forEach((v,i)=>{if(componentType===5121)b.writeUInt8(v,i);else if(componentType===5123)b.writeUInt16LE(v,i*2);else b.writeFloatLE(v,i*4);});
  const buffer=d.buffers.push({byteLength:b.length,uri:'data:application/octet-stream;base64,'+b.toString('base64')})-1,bufferView=d.bufferViews.push({buffer,byteLength:b.length})-1;
  return d.accessors.push({bufferView,type,componentType,count,...(normalized?{normalized:true}:{})})-1;
 }
 for(const kind of ['lake','rivers']){
  const attributes={POSITION:put([0,1,0,0,1,1,1,1,0],'VEC3',5126,3),NORMAL:put([0,1,0,0,1,0,0,1,0],'VEC3',5126,3),COLOR_0:put([.2,.3,.4,.2,.3,.4,.2,.3,.4],'VEC3',5126,3),TEXCOORD_0:put([0,0,0,1,1,0],'VEC2',5126,3),_DEPTH:put([.1,.2,.3],'SCALAR',5126,3),_FLOW:put([.3,.4,0,0,.6,.8],'VEC2',5126,3),_WATER_MASK:put([0,38,0,0,128,56,0,0,255,102,0,0],'VEC4',5121,3,true)};
  const mesh=d.meshes.push({primitives:[{attributes,indices:put([0,1,2],'SCALAR',5123,3)}]})-1;d.nodes.push({name:kind+'_water_review',mesh});
 }
 return d;
}
const cases=[
 ['version',d=>d.asset.version='1.0'],['duplicate node',d=>d.nodes.push({...d.nodes[0]})],['duplicate scene root',d=>d.scenes[0].nodes.push(0)],['nested root',d=>d.nodes[1].children=[0]],['missing root',d=>d.scenes[0].nodes.pop()],['skin',d=>d.nodes[0].skin=0],['shared mesh',d=>d.nodes[1].mesh=0],['multiple primitives',d=>d.meshes[0].primitives.push(d.meshes[0].primitives[0])],['nontriangle mode',d=>d.meshes[0].primitives[0].mode=1],['morph target',d=>d.meshes[0].primitives[0].targets=[{}]],['extra channel',d=>d.meshes[0].primitives[0].attributes.EXTRA=0],['vertex budget',d=>d.accessors[0].count=100001],['zero vertices',d=>d.accessors[0].count=0],['zero indices',d=>d.accessors[7].count=0],['index budget',d=>d.accessors[7].count=600003],['float normalized',d=>d.accessors[0].normalized=true],['shared accessor',d=>d.meshes[0].primitives[0].attributes.NORMAL=0],['bad base64',d=>d.buffers[0].uri+='!'],['buffer budget',d=>d.buffers[0].byteLength=4800001],['color range',d=>{const b=Buffer.from(d.buffers[2].uri.split(',')[1],'base64');b.writeFloatLE(1.25,0);d.buffers[2].uri='data:application/octet-stream;base64,'+b.toString('base64');}]
];
const root=mkdtempSync(join(tmpdir(),'m38-guard-'));
try{
 const stage=join(root,'golden-water-staging.gltf'),manifest=join(root,'manifest.json'),out=join(root,'payload.json');
 const write=(d,mutate=()=>{})=>{const b=Buffer.from(JSON.stringify(d));writeFileSync(stage,b);const m={schema:1,reviewOnly:true,nativeAcceptance:false,pins:structuredClone(pins),outputs:[{path:'golden-water-staging.gltf',bytes:b.length,sha256:hash(b)}]};mutate(m);writeFileSync(manifest,JSON.stringify(m));};
 const run=path=>spawnSync(process.execPath,[cli,root,path],{encoding:'utf8'});
 write(fixture());const good=run(out);ok(good.status===0,good.stderr);const bytes=readFileSync(out),payload=JSON.parse(bytes);ok(payload.surfaces.lake.indices.join()==='0,2,1');ok(payload.source.gltfSHA256===hash(readFileSync(stage)));ok(run(out).status!==0,'existing output refused');ok(readFileSync(out).equals(bytes),'existing output intact');
 for(const [name,mutate] of cases){const d=fixture();mutate(d);assert.throws(()=>guardedNativePayload(d,s=>Buffer.from(s,'base64')),Error,name);checks++;write(d);const target=join(root,'reject.json');const result=run(target);ok(result.status!==0,name+' CLI');ok(!existsSync(target),name+' no output');}
 const manifestCases=[['wrong pin',m=>m.pins.revision='other'],['wrong blob',m=>m.pins.files[0].sha='wrong'],['duplicate output',m=>m.outputs.push(m.outputs[0])],['wrong hash',m=>m.outputs[0].sha256='0'.repeat(64)],['wrong size',m=>m.outputs[0].bytes++],['false review',m=>m.reviewOnly=false],['native claim',m=>m.nativeAcceptance=true],['file size budget',m=>m.outputs[0].bytes=16000001]];
 for(const [name,mutate] of manifestCases){write(fixture(),mutate);const target=join(root,'reject.json');ok(run(target).status!==0,name);ok(!existsSync(target),name+' no output');}
 console.log(JSON.stringify({checks,documentRejections:cases.length,manifestRejections:manifestCases.length,validCliRuns:1,node:process.version,scope:'synthetic filesystem subprocess tests; no canonical scene or Godot'},null,2));
}finally{rmSync(root,{recursive:true,force:true});}

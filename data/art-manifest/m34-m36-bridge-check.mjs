/** Run against the actual M36 headgear source after both branches are available:
 * node data/art-manifest/m34-m36-bridge-check.mjs data/art-manifest/m36-headgear-iron-mid.gltf
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {bridgeM36} from './m34-m36-material-bridge.mjs';
import {png} from './m34-pbr-export.mjs';
const input=process.argv[2];if(!input)throw Error('provide original M36 headgear glTF');
const base=JSON.parse(readFileSync(input,'utf8'));let checks=0;
const ck=(v,m)=>{assert.ok(v,m);checks++},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const encodePNG=(bytes,n)=>'data:image/png;base64,'+png(bytes,n,false).toString('base64');
function decodePNG(uri,n){
 const b=Buffer.from(uri.split(',')[1],'base64'),chunks=[];ck(b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),'PNG signature');
 ck(b.readUInt32BE(16)===n&&b.readUInt32BE(20)===n,'PNG dimensions');
 for(let off=8;off<b.length;){const len=b.readUInt32BE(off),type=b.toString('ascii',off+4,off+8);ck(off+12+len<=b.length,'PNG chunk bounds');if(type==='IDAT')chunks.push(b.subarray(off+8,off+8+len));off+=len+12;}
 const raw=inflateSync(Buffer.concat(chunks));ck(raw.length===n*(4*n+1),'PNG pixel bytes');return raw;
}
for(const size of [64,128,256])for(const condition of [1,.5,.25]){
 const maps=[];const {doc,report}=bridgeM36(base,{size,condition,encodePNG:(bytes,n)=>{maps.push(bytes.slice());ck(bytes.length===n*n*4,'map size');return encodePNG(bytes,n);}});
 for(const k of ['nodes','meshes','accessors','bufferViews','buffers','skins','animations','scenes'])ck(same(base[k],doc[k]),k);
 ck(report.surfaces===3&&report.uniqueNewTextures===2,'dedup');ck(report.addedSamplerMaterials===3,'samplers');
 ck(doc.materials[0].pbrMetallicRoughness.metallicRoughnessTexture.index===doc.materials[2].pbrMetallicRoughness.metallicRoughnessTexture.index,'rim share');
 for(let i=0;i<3;i++){ck(same(base.materials[i].pbrMetallicRoughness.baseColorFactor,doc.materials[i].pbrMetallicRoughness.baseColorFactor),'palette');ck(same(base.materials[i].normalTexture,doc.materials[i].normalTexture),'normal');}
 ck(maps[1].every((v,i)=>i%4!==2||v===0),'lining dielectric');ck(maps.every(m=>m.every((v,i)=>i%4!==3||v===255)),'alpha');
 for(let i=0;i<maps.length;i++){const raw=decodePNG(doc.images[doc.images.length-maps.length+i].uri,size);
  for(let y=0;y<size;y++){const off=y*(size*4+1);ck(raw[off]===0&&raw.subarray(off+1,off+1+size*4).equals(Buffer.from(maps[i].subarray(y*size*4,(y+1)*size*4))),'PNG row roundtrip');}
 }
 ck(!base.asset.extras?.m34Bridge,'input untouched');
}
console.log('M34/M36 bridge:',checks,'assertions passed');

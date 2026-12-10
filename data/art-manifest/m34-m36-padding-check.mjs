/** node data/art-manifest/m34-m36-padding-check.mjs <hero.gltf> [new-output.gltf] [256|512] */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {buildEquipment} from './m36-portable-equipment.mjs';
import {applyPaddingAtlas,paddingAtlasLayout} from './m34-m36-padding-atlas.mjs';
import {png} from './m34-pbr-export.mjs';
const [input,output,sizeText='512']=process.argv.slice(2),size=Number(sizeText),{tile:T,gutter:G}=paddingAtlasLayout(size);if(!input)throw Error('provide hero glTF');
const base=JSON.parse(readFileSync(input,'utf8')),eq=buildEquipment(base,'lamellar','near','core-fit'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),decode=d=>Buffer.from(d.buffers[0].uri.split(',')[1],'base64');
let count=0;const ck=(v,m)=>{assert.ok(v,m);count++};
const {doc,report,atlas}=applyPaddingAtlas(eq.doc,{size,encodePNG:(bytes,n)=>'data:image/png;base64,'+png(bytes,n,false).toString('base64')});
for(const k of ['nodes','skins','animations','scenes'])ck(same(doc[k],eq.doc[k]),k);
const old=decode(eq.doc),next=decode(doc);ck(next.subarray(0,old.length).equals(old),'old bytes');ck(same(doc.accessors.slice(0,eq.doc.accessors.length),eq.doc.accessors),'old accessors');
const original=eq.doc.meshes.at(-1).primitives,modified=doc.meshes.at(-1).primitives;ck(original.length===modified.length,'primitive count');
for(let i=0;i<original.length;i++){const a=original[i],b=modified[i];ck(same(a.attributes.TEXCOORD_0===report.sourceUV?{...b,attributes:{...b.attributes,TEXCOORD_0:report.sourceUV}}:b,a),'only padding UV');}
for(let i=0;i<doc.materials.length;i++)if(doc.materials[i].name!=='M36 padding')ck(same(doc.materials[i],eq.doc.materials[i]),'other material');
const dv=new DataView(next.buffer,next.byteOffset,next.byteLength),ac=doc.accessors[report.outputUV],o=doc.bufferViews[ac.bufferView].byteOffset;
for(let i=0;i<report.panels;i++){const uv=Array.from({length:18},(_,k)=>dv.getFloat32(o+(i*18+k)*4,true));for(let k=0;k<9;k++){const col=Math.floor(uv[k*2]*4),row=Math.floor(uv[k*2+1]*4);ck(col===Math.floor(uv[0]*4)&&row===Math.floor(uv[1]*4),'same tile');const tx=uv[k*2]*size-col*T,ty=uv[k*2+1]*size-row*T;ck(tx>=4.49&&tx<=T-4.49&&ty>=4.49&&ty<=T-4.49,'gutter');}}
for(const tile of report.tiles){const row=Math.floor(tile/4),col=tile%4;for(const key of ['normal','orm'])for(let y=0;y<T;y++)for(const [x1,x2] of [[0,G],[T-1,T-1-G]]){const a=((row*T+y)*size+col*T+x1)*4,b=((row*T+y)*size+col*T+x2)*4;ck(atlas[key].subarray(a,a+4).every((v,i)=>v===atlas[key][b+i]),'gutter duplicate');}}
ck(atlas.orm.every((v,i)=>i%4!==2||v===0),'dielectric');ck(atlas.normal.length===size*size*4,'map size');
if(output)writeFileSync(output,JSON.stringify(doc),{flag:'wx'});
console.log(JSON.stringify({checks:count,report,geometry:eq.audit}));

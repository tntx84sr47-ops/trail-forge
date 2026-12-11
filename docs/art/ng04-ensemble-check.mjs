import {readFileSync} from 'node:fs';
import {specs,unpack,assemble,audit} from './ng04-ensemble-source.mjs';
const root='docs/art/ng04-ensemble/',scene=JSON.parse(readFileSync(root+'ensemble.gltf','utf8')),receipt=JSON.parse(readFileSync(root+'receipt.json','utf8')),inputs=[],buffers=[];
let byteChecks=0,checks=0;
for(const spec of specs){const a=unpack(readFileSync('docs/art/ng04-interior-preview/'+spec.file+'.glb')),bb=readFileSync(root+spec.id+'.bin');if(a.bin.length!==bb.length||a.bin.some((v,i)=>v!==bb[i]))throw Error('bytes');byteChecks+=bb.length;inputs.push({spec,...a});buffers.push(bb);}
if(JSON.stringify(assemble(inputs))!==JSON.stringify(scene)||JSON.stringify(audit(inputs))!==JSON.stringify(receipt.result))throw Error('replay');
for(const v of scene.bufferViews){if(v.byteOffset%4||v.byteOffset+v.byteLength>buffers[v.buffer].length)throw Error('view');checks++;}
for(const a of scene.accessors){const v=scene.bufferViews[a.bufferView];if(a.count*12+(a.byteOffset||0)>v.byteLength||a.componentType!==5126||a.type!=='VEC3')throw Error('accessor');checks++;}
for(const m of scene.meshes)for(const p of m.primitives){const n=scene.accessors[p.attributes.POSITION].count;if(p.mode!==4||n%3||Object.values(p.attributes).some(i=>scene.accessors[i].count!==n)||!scene.materials[p.material])throw Error('primitive');checks++;}
console.log(JSON.stringify({byteChecks,checks,scene:scene.nodes.length,result:receipt.result},null,2));

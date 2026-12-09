/** node data/art-manifest/m34-m36-bridge-export.mjs input.gltf output.gltf [size] [condition] [grade] [--phase-iron] */
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {bridgeM36} from './m34-m36-material-bridge.mjs';
import {diversifyM36Iron} from './m34-m36-uv-phase.mjs';
import {png} from './m34-pbr-export.mjs';
const args=process.argv.slice(2),phase=args.includes('--phase-iron');
const positional=args.filter(a=>a!=='--phase-iron');
if(positional.length>5||positional.some(a=>a.startsWith('--')))throw Error('unknown argument');
const [input,output,size='128',condition='1',grade='2']=positional;
if(!input||!output||resolve(input)===resolve(output))throw Error('separate input and output paths required');
const doc=JSON.parse(readFileSync(input,'utf8'));
// Relative dependencies must keep their original directory; don't silently break paths.
const external=[...(doc.buffers??[]),...(doc.images??[])].some(x=>x.uri&&!x.uri.startsWith('data:'));
if(external&&dirname(resolve(input))!==dirname(resolve(output)))throw Error('external dependencies require same output directory');
const result=bridgeM36(doc,{size:Number(size),condition:Number(condition),grade:Number(grade),encodePNG:(bytes,n)=>'data:image/png;base64,'+png(bytes,n,false).toString('base64')});
const phased=phase?diversifyM36Iron(result.doc):null;
writeFileSync(output,JSON.stringify(phased?.doc??result.doc),{flag:'wx'});
console.log(JSON.stringify({bridge:result.report,phase:phased?.audit??null},null,2));

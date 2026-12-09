/** Offline asset builder; no engine dependencies. Run from repo root:
 * node data/art-manifest/m34-pbr-export.mjs /tmp/m34-pbr 256 0,2,4 1
 */
import {SURFACES,bakeMaterial} from './m34-portable-pbr.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {join,resolve} from 'node:path';
import {deflateSync} from 'node:zlib';
function crc32(buf){let c=0xffffffff;for(const x of buf){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function chunk(type,data){const t=Buffer.from(type),n=Buffer.alloc(4),crc=Buffer.alloc(4);n.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([t,data])));return Buffer.concat([n,t,data,crc]);}
export function png(rgba,size,srgb){const head=Buffer.alloc(13);head.writeUInt32BE(size);head.writeUInt32BE(size,4);head[8]=8;head[9]=6;
 const scan=Buffer.alloc(size*(size*4+1));for(let y=0;y<size;y++)scan.set(rgba.subarray(y*size*4,(y+1)*size*4),y*(size*4+1)+1);
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),...(srgb?[chunk('sRGB',Buffer.from([0]))]:[]),chunk('IDAT',deflateSync(scan,{level:9})),chunk('IEND',Buffer.alloc(0))]);}
export function exportSwatches(out,size=256,grades=[0,2,4],condition=1){
 if(!Number.isInteger(size)||size<32||size>1024||(size&(size-1))||!Array.isArray(grades)||!grades.length||grades.some(g=>![0,1,2,3,4].includes(g))||!Number.isFinite(condition)||condition<0||condition>1)throw Error('size 32..1024 power of two; grades 0..4; condition 0..1');
 grades=[...new Set(grades)];
 mkdirSync(out,{recursive:true});
const images=[],textures=[],materials=[],meshes=[],nodes=[],rows=[],detailNodes=[],flatNodes=[];
 const lin=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4};
const bin=Buffer.alloc(4*3*4+4*3*4+4*2*4+4*4*4+6*2);
let off=0;
for(const values of [[-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],[0,0,1,0,0,1,0,0,1,0,0,1],[0,1,1,1,1,0,0,0],[1,0,0,-1,1,0,0,-1,1,0,0,-1,1,0,0,-1]])for(const x of values){bin.writeFloatLE(x,off);off+=4;}
for(const x of [0,1,2,0,2,3]){bin.writeUInt16LE(x,off);off+=2;}
writeFileSync(join(out,'swatch.bin'),bin);
function addTexture(name){const i=images.length;images.push({uri:name});textures.push({source:i,sampler:0});return i;}
for(const [index,[id,s]] of Object.entries(SURFACES).entries())for(const [column,grade] of grades.entries()){
 const baked=bakeMaterial(id,size,grade,42,condition),prefix=id+'-g'+grade;
 const tex={};for(const [k,srgb] of [['albedo',true],['normal',false],['orm',false]]){const name=prefix+'-'+k+'.png';writeFileSync(join(out,name),png(baked[k],size,srgb));tex[k]=addTexture(name);}
 const m=materials.length;materials.push({name:prefix,pbrMetallicRoughness:{baseColorTexture:{index:tex.albedo},metallicRoughnessTexture:{index:tex.orm},metallicFactor:1,roughnessFactor:1},normalTexture:{index:tex.normal},occlusionTexture:{index:tex.orm},extras:{tileMeters:s.meters,grade,condition,source:'M3.4 procedural original'}});
 const geometry={attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2,TANGENT:3},indices:4};
 const transform={translation:[column*.78,-index*.78,0],scale:[s.meters,s.meters,s.meters]};
 const detailMesh=meshes.length;meshes.push({name:prefix,primitives:[{...geometry,material:m}]});
 detailNodes.push(nodes.length);nodes.push({name:prefix,mesh:detailMesh,...transform});
 const flat=materials.length;materials.push({name:prefix+'-flat-reference',pbrMetallicRoughness:{baseColorFactor:[...s.base.map(lin),1],metallicFactor:s.metal,roughnessFactor:s.rough}});
 const flatMesh=meshes.length;meshes.push({name:prefix+'-flat-reference',primitives:[{...geometry,material:flat}]});
 flatNodes.push(nodes.length);nodes.push({name:prefix+'-flat-reference',mesh:flatMesh,...transform});
 rows.push({id,grade,condition,tileMeters:s.meters,files:[prefix+'-albedo.png',prefix+'-normal.png',prefix+'-orm.png']});
}
const gltf={asset:{version:'2.0',generator:'Trail Frontier M3.4'},scene:0,scenes:[{name:'PBR detail',nodes:detailNodes},{name:'Flat reference (not previous game renderer)',nodes:flatNodes}],nodes,meshes,materials,textures,images,samplers:[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497}],buffers:[{uri:'swatch.bin',byteLength:bin.length}],bufferViews:[{buffer:0,byteOffset:0,byteLength:48,target:34962},{buffer:0,byteOffset:48,byteLength:48,target:34962},{buffer:0,byteOffset:96,byteLength:32,target:34962},{buffer:0,byteOffset:128,byteLength:64,target:34962},{buffer:0,byteOffset:192,byteLength:12,target:34963}],accessors:[{bufferView:0,componentType:5126,count:4,type:'VEC3',min:[-.5,-.5,0],max:[.5,.5,0]},{bufferView:1,componentType:5126,count:4,type:'VEC3'},{bufferView:2,componentType:5126,count:4,type:'VEC2'},{bufferView:3,componentType:5126,count:4,type:'VEC4'},{bufferView:4,componentType:5123,count:6,type:'SCALAR',min:[0],max:[3]}]};
writeFileSync(join(out,'m34-swatches.gltf'),JSON.stringify(gltf,null,2));
writeFileSync(join(out,'manifest.json'),JSON.stringify({schema:2,size,seed:42,condition,rows,source:'original procedural; no third-party input',gpuEstimateRGBA8MipBytes:rows.length*size*size*16},null,2));
return {gltf,rows,images:images.length};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const out=resolve(process.argv[2]??'m34-pbr-output'),size=Number(process.argv[3]??256),raw=process.argv[4]??'0,2,4',condition=Number(process.argv[5]??1);
 if(!/^[0-4](,[0-4])*$/.test(raw))throw Error('grades must be comma separated integers 0..4');
 const result=exportSwatches(out,size,raw.split(',').map(Number),condition);
 console.log('M3.4 exported',result.rows.length,'surfaces and',result.images,'maps to',out);
}

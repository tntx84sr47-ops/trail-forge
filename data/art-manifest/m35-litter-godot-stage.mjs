// G2 isolated scratch Godot project. No copy into the actual game.
import {mkdir,readFile,writeFile,copyFile} from "node:fs/promises";
import {resolve,dirname,relative,join} from "node:path";
import {exportRegional} from "./m35-litter-regional-export.mjs";
import {fileURLToPath} from "node:url";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"../..");
const kits=["m35-decayed-leaf-kit/leaves.gltf","m35-sculpted-stone-kit/stones.gltf","m35-collared-twig-kit/twigs.gltf","m35-litter-micro-needle-kit/needles.gltf","m35-litter-density-kit/patch.gltf"];
export async function stageGodotReview(out){
 const dest=resolve(out);if(dest===root||!relative(root,dest).startsWith(".."))throw Error("scratch directory must be outside repository");
 await mkdir(dest,{recursive:true});
 const expected=[];
 for(const p of kits){
 const src=resolve(root,"data/art-manifest",p),d=JSON.parse(await readFile(src,"utf8"));
 for(const file of [src,...[...d.buffers,...d.images].map(x=>resolve(dirname(src),x.uri))]){
 const rel=relative(resolve(root,"data/art-manifest"),file);if(rel.startsWith(".."))throw Error("escaped asset root");
 const target=join(dest,"assets",rel);await mkdir(dirname(target),{recursive:true});await copyFile(file,target);
 }
 expected.push({path:"res://assets/"+p,meshes:d.meshes.length,triangles:d.meshes.reduce((n,m)=>n+m.primitives.reduce((s,v)=>s+d.accessors[v.indices].count/3,0),0),surfaces:d.meshes.reduce((n,m)=>n+m.primitives.length,0)});
 }
 const regional=await exportRegional(join(dest,"regional"),{size:128,seed:42,variant:"dense"});
 const positions=new Float32Array([-.5,0,-.5,.5,0,-.5,.5,0,.5,-.5,0,.5]),normals=new Float32Array([0,1,0,0,1,0,0,1,0,0,1,0]),uv=new Float32Array([0,0,1,0,1,1,0,1]),tangents=new Float32Array([1,0,0,-1,1,0,0,-1,1,0,0,-1,1,0,0,-1]),indices=new Uint16Array([0,2,1,0,3,2]);
 const parts=[positions,normals,uv,tangents,indices].map(x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength));let offset=0;const views=parts.map((x,i)=>{const v={buffer:0,byteOffset:offset,byteLength:x.length,target:i===4?34963:34962};offset+=x.length;return v});
 const bin=Buffer.concat(parts);await writeFile(join(dest,"regional/swatches.bin"),bin);
 const doc={asset:{version:"2.0",generator:"M35 G2 isolated swatch review"},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],images:[],textures:[],samplers:[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497}],buffers:[{uri:"swatches.bin",byteLength:bin.length}],bufferViews:views,accessors:[{bufferView:0,componentType:5126,count:4,type:"VEC3",min:[-.5,0,-.5],max:[.5,0,.5]},{bufferView:1,componentType:5126,count:4,type:"VEC3"},{bufferView:2,componentType:5126,count:4,type:"VEC2"},{bufferView:3,componentType:5126,count:4,type:"VEC4"},{bufferView:4,componentType:5123,count:6,type:"SCALAR",min:[0],max:[3]}]};
 for(const [i,e] of regional.entries.entries()){
 const tex=role=>{const j=doc.images.length;doc.images.push({uri:e.levels[0].files[role].file});doc.textures.push({sampler:0,source:j});return j};
 const a=tex("albedo"),n=tex("normal"),o=tex("orm"),name=e.kind+(e.wetness?"-wet":"-dry");
 doc.materials.push({name,pbrMetallicRoughness:{baseColorTexture:{index:a},metallicRoughnessTexture:{index:o},metallicFactor:1,roughnessFactor:1},normalTexture:{index:n},occlusionTexture:{index:o}});
 doc.meshes.push({name,primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2,TANGENT:3},indices:4,material:i}]});
 doc.nodes.push({name,mesh:i,translation:[Math.floor(i/2)*1.12,0,(i%2)*1.12]});doc.scenes[0].nodes.push(i);
 }
 await writeFile(join(dest,"regional/swatches.gltf"),JSON.stringify(doc));
 expected.push({path:"res://regional/swatches.gltf",meshes:8,triangles:16,surfaces:8});
 await writeFile(join(dest,"expected.json"),JSON.stringify(expected,null,2));
 await writeFile(join(dest,"project.godot"),'; isolated M35 review\nconfig_version=5\n[application]\nconfig/name="M35 G2 isolated"\n[rendering]\nrenderer/rendering_method="gl_compatibility"\n');
 await copyFile(join(root,"data/art-manifest/m35-litter-godot-review.gd"),join(dest,"verify.gd"));
 return expected;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){if(!process.argv[2])throw Error("usage: node m35-litter-godot-stage.mjs OUT");console.log(JSON.stringify(await stageGodotReview(process.argv[2]),null,2))}

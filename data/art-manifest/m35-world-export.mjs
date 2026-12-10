// Node 20+ offline baker. No runtime dependencies; generated files belong outside git.
import {mkdir,writeFile} from "node:fs/promises";
import {resolve,join} from "node:path";
import {deflateSync} from "node:zlib";
import {pathToFileURL} from "node:url";
import {WORLD_SURFACES,bakeWorldSurface} from "./m35-world-pbr.mjs";
import {enrichGround} from "./m35-world-details.mjs";

function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function chunk(type,data){const t=Buffer.from(type,"ascii"),out=Buffer.alloc(12+data.length);out.writeUInt32BE(data.length,0);t.copy(out,4);data.copy(out,8);out.writeUInt32BE(crc32(Buffer.concat([t,data])),8+data.length);return out;}
export function pngRGBA(size,rgba,srgb=false){
 if(!Number.isInteger(size)||size<1||rgba.length!==4*size*size)throw Error("bad PNG dimensions");
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(size,0);ihdr.writeUInt32BE(size,4);ihdr[8]=8;ihdr[9]=6;
 const scan=Buffer.alloc(size*(size*4+1));for(let y=0;y<size;y++)Buffer.from(rgba.subarray(y*size*4,(y+1)*size*4)).copy(scan,y*(size*4+1)+1);
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",ihdr),...(srgb?[chunk("sRGB",Buffer.from([0]))]:[]),chunk("IDAT",deflateSync(scan,{level:9})),chunk("IEND",Buffer.alloc(0))]);
}
export async function exportWorldPbr(out,size=256,seed=42,variant="baseline"){
 if(!["baseline","detail"].includes(variant))throw Error("invalid surface variant");
 const root=resolve(out);await mkdir(root,{recursive:true});
 const entries=[];
 for(const [id,s] of Object.entries(WORLD_SURFACES))for(const [state,wet] of [["dry",0],["wet",1]]){
  const baked=bakeWorldSurface(id,size,wet,seed),maps=variant==="detail"?enrichGround(id,baked,s.meters,wet,seed):baked;
  const names={baseColor:id+"-"+state+"-basecolor.png",normal:id+"-normal.png",orm:id+"-"+state+"-orm.png"};
  for(const [name,bytes,srgb] of [[names.baseColor,maps.albedo,true],[names.normal,maps.normal,false],[names.orm,maps.orm,false]])if(state==="dry"||name!==names.normal)await writeFile(join(root,name),pngRGBA(size,bytes,srgb));
  entries.push({id,state,wetness:wet,metersPerRepeat:s.meters,resolution:size,source:"original procedural M3.5 "+variant,maps:names});
 }
 const manifest={version:2,seed,variant,normalConvention:"OpenGL +Y tangent space",baseColorSpace:"sRGB",normalColorSpace:"linear",ormColorSpace:"linear",ormChannels:{R:"occlusion",G:"roughness",B:"metallic"},sampler:{wrapS:"repeat",wrapT:"repeat",mipmaps:true},entries};
 await writeFile(join(root,"manifest.json"),JSON.stringify(manifest,null,2)+"\n");
 // glTF material swatch board: 12 XY panels, dry above wet; no scene lighting baked in.
 const positions=new Float32Array([-0.45,-0.45,0,0.45,-0.45,0,0.45,0.45,0,-0.45,0.45,0]);
 const normals=new Float32Array([0,0,1,0,0,1,0,0,1,0,0,1]);
 const uv=new Float32Array([0,1,1,1,1,0,0,0]);const indices=new Uint16Array([0,1,2,0,2,3]);
 const tangents=new Float32Array([1,0,0,-1,1,0,0,-1,1,0,0,-1,1,0,0,-1]);
 const buffers=[positions,normals,uv,indices,tangents].map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength));
 const bin=Buffer.concat(buffers);await writeFile(join(root,"swatches.bin"),bin);
 let offset=0;const bufferViews=buffers.map((b,i)=>{const v={buffer:0,byteOffset:offset,byteLength:b.length,target:i===3?34963:34962};offset+=b.length;return v;});
 const images=[],textures=[],materials=[],meshes=[],nodes=[],textureByUri=new Map();
 function texture(uri){if(!textureByUri.has(uri)){const i=images.length;images.push({uri});textures.push({sampler:0,source:i});textureByUri.set(uri,i);}return textureByUri.get(uri); }
 for(const [i,e] of entries.entries()){
  const base=texture(e.maps.baseColor),normal=texture(e.maps.normal),orm=texture(e.maps.orm);
  materials.push({name:e.id+"-"+e.state,pbrMetallicRoughness:{baseColorTexture:{index:base},metallicRoughnessTexture:{index:orm},metallicFactor:1,roughnessFactor:1},normalTexture:{index:normal},occlusionTexture:{index:orm}});
  meshes.push({primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2,TANGENT:4},indices:3,material:i}]});
  nodes.push({name:e.id+"-"+e.state,mesh:i,translation:[Math.floor(i/2)*1.05, i%2?-1.05:0,0]});
 }
 const gltf={asset:{version:"2.0",generator:"Trail Frontier M3.5"},scene:0,scenes:[{nodes:nodes.map((_,i)=>i)}],nodes,meshes,materials,textures,images,samplers:[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497}],buffers:[{uri:"swatches.bin",byteLength:bin.length}],bufferViews,accessors:[{bufferView:0,componentType:5126,count:4,type:"VEC3",min:[-.45,-.45,0],max:[.45,.45,0]},{bufferView:1,componentType:5126,count:4,type:"VEC3"},{bufferView:2,componentType:5126,count:4,type:"VEC2"},{bufferView:3,componentType:5123,count:6,type:"SCALAR",min:[0],max:[3]},{bufferView:4,componentType:5126,count:4,type:"VEC4"}]};
 await writeFile(join(root,"swatches.gltf"),JSON.stringify(gltf,null,2)+"\n");
 return manifest;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [, ,out,size="256",seed="42",variant="baseline"]=process.argv;if(!out)throw Error("Usage: node m35-world-export.mjs OUTPUT_DIR [SIZE] [SEED] [baseline|detail]");
 const m=await exportWorldPbr(out,Number(size),Number(seed),variant);console.log("Exported",m.entries.length,"surface states");
}

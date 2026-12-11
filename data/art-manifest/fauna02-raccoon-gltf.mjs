import {buildRaccoon} from "./fauna02-raccoon-mesh.mjs";
import {raccoonPose} from "./fauna02-raccoon-motion.mjs";
import {raccoonCoatSample} from "./fauna02-raccoon-coat.mjs";
import {deerAtlas} from "./fauna02-deer-coat-atlas.mjs";
import {exportDeer} from "./fauna02-deer-gltf.mjs";
import {coatPng,coatBase64} from "./fauna02-deer-coat-gltf.mjs";
export function raccoonAtlas(mesh,{variant="silver",seed=37,size=mesh.tier==="near"?1024:512}={}){
 return deerAtlas(mesh,{variant,seed,size,sample:raccoonCoatSample});
}
export function exportRaccoonAtlas(atlas,{fps=60,deflate}={}){
 const m=atlas.mesh,g=exportDeer(m,raccoonPose,{fps,clips:["walk","trot","run","idle","alert","sniff","inspect"]});
 g.nodes[0].name="raccoon_"+m.tier;
 g.images=[atlas.baseColor,atlas.normal,atlas.orm].map((rgb,i)=>({name:["baseColor_sRGB","normal_linear","roughness_linear"][i],uri:"data:image/png;base64,"+coatBase64(coatPng(rgb,atlas.size,atlas.size,deflate))}));
 g.samplers=[{magFilter:9729,minFilter:9729,wrapS:33071,wrapT:33071}];g.textures=g.images.map((_,source)=>({source,sampler:0}));
 g.materials=[{name:"raccoon "+atlas.variant,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:1,metallicRoughnessTexture:{index:2}},normalTexture:{index:1,scale:.85}}];
 g.extras={kind:"raccoon",tier:m.tier,source:"FAUNA-02E independent raccoon rig, articulated forepaws and ringed tail",variant:atlas.variant,seed:atlas.seed,atlasSize:atlas.size,chartPadding:atlas.pad,mipmapPolicy:"linear-no-mip review candidate"};
 return g;
}
export const makeRaccoonGltf=(tier,options={})=>exportRaccoonAtlas(raccoonAtlas(buildRaccoon(tier),options),options);

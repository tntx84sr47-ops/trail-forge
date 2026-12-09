import {buildBoar} from "./fauna02-boar-mesh.mjs";
import {boarPose} from "./fauna02-boar-motion.mjs";
import {boarCoatSample} from "./fauna02-boar-coat.mjs";
import {deerAtlas} from "./fauna02-deer-coat-atlas.mjs";
import {exportDeer} from "./fauna02-deer-gltf.mjs";
import {coatPng,coatBase64} from "./fauna02-deer-coat-gltf.mjs";
export function boarAtlas(mesh,{variant="dark",seed=27,size=mesh.tier==="near"?1024:512}={}){
 const bodyEnd=mesh.parts[0].count;
 return deerAtlas(mesh,{variant,seed,size,sample:(p,v,s,t)=>t<bodyEnd?boarCoatSample(p,v,s):{color:[.70,.59,.43],roughness:.47,height:0}});
}
export function exportBoarAtlas(atlas,{fps=60,deflate}={}){
 const m=atlas.mesh,g=exportDeer(m,boarPose,{fps,clips:["walk","trot","run","idle","alert","rooting"]});
 g.nodes[0].name="boar_"+m.tier;
 g.images=[atlas.baseColor,atlas.normal,atlas.orm].map((rgb,i)=>({name:["baseColor_sRGB","normal_linear","roughness_linear"][i],uri:"data:image/png;base64,"+coatBase64(coatPng(rgb,atlas.size,atlas.size,deflate))}));
 g.samplers=[{magFilter:9729,minFilter:9729,wrapS:33071,wrapT:33071}];g.textures=g.images.map((_,source)=>({source,sampler:0}));
 g.materials=[{name:"wild boar "+atlas.variant,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:1,metallicRoughnessTexture:{index:2}},normalTexture:{index:1,scale:.85}}];
 g.extras={kind:"boar",tier:m.tier,source:"FAUNA-02D independent boar rig and original bristle atlas",variant:atlas.variant,seed:atlas.seed,atlasSize:atlas.size,chartPadding:atlas.pad,mipmapPolicy:"linear-no-mip review candidate",dentalParts:"closed seated tusks, intentional body overlap"};
 return g;
}
export const makeBoarGltf=(tier,options={})=>exportBoarAtlas(boarAtlas(buildBoar(tier),options),options);

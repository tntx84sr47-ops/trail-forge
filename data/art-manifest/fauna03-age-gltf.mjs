import {buildAgeAnatomy} from "./fauna03-age-anatomy.mjs";
import {addAgeAntlers} from "./fauna03-age-antlers.mjs";
import {ageCoatField} from "./fauna03-age-coat.mjs";
import {agePose,ageNormalizedMesh,ageClips} from "./fauna03-age-motion.mjs";
import {buildDeer} from "./fauna02-deer-mesh.mjs";
import {buildBoar} from "./fauna02-boar-mesh.mjs";
import {buildRaccoon} from "./fauna02-raccoon-mesh.mjs";
import {faunaCharts} from "./fauna03-charts.mjs";
import {packFaunaCharts} from "./fauna03-pack.mjs";
import {bakeFaunaCharts} from "./fauna03-bake.mjs";
import {exportDeer} from "./fauna02-deer-gltf.mjs";
import {coatPng,coatBase64} from "./fauna02-deer-coat-gltf.mjs";
export const faunaAgeStages=Object.freeze(["adultFemale","adultMale","juvenile"]);
export function makeAgeFauna(kind,tier,stage){
 const fn={deer:buildDeer,boar:buildBoar,raccoon:buildRaccoon}[kind];
 if(!fn||!["near","mid"].includes(tier)||!faunaAgeStages.includes(stage))throw Error("age asset");
 return addAgeAntlers(buildAgeAnatomy(fn(tier),stage));
}
export function makeAgeAtlas(mesh,{seed=17}={}){
 if(!Number.isInteger(seed))throw Error("seed");
 // Maintain previous texture dimensions; optional age bundles are not per-animal textures.
 const sample=ageCoatField(mesh),charts=faunaCharts(mesh),pack=packFaunaCharts(charts,mesh.tier==="near"?1024:512,mesh.tier==="near"?8:4);
 return bakeFaunaCharts(mesh,charts,pack,sample,{variant:mesh.stage,seed});
}
export function exportAgeFauna(kind,tier,stage,{fps=60,seed=17,deflate,atlas=null}={}){
 const m=makeAgeFauna(kind,tier,stage),a=atlas??makeAgeAtlas(m,{seed});
 if(a.mesh.kind!==kind||a.mesh.tier!==tier||a.mesh.stage!==stage||a.seed!==seed)throw Error("atlas identity");
 const n=ageNormalizedMesh(m),g=exportDeer(a.mesh,(_,clip,phase)=>agePose(m,clip,phase,{normalized:n}),{fps,clips:ageClips[kind]});
 g.asset.generator="Trail Frontier FAUNA-03E";g.nodes[0].name=[kind,stage,tier].join("_");
 g.images=[a.baseColor,a.normal,a.orm].map((rgb,i)=>({name:["baseColor_sRGB","normal_linear","roughness_linear"][i],uri:"data:image/png;base64,"+coatBase64(coatPng(rgb,a.size,a.size,deflate))}));
 g.samplers=[{magFilter:9729,minFilter:9729,wrapS:33071,wrapT:33071}];g.textures=g.images.map((_,source)=>({source,sampler:0}));
 g.materials=[{name:kind+" "+stage,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:1,metallicRoughnessTexture:{index:2}},normalTexture:{index:1,scale:.85}}];
 g.extras={kind,tier,stage,seed,source:"FAUNA-03E optional age anatomy and coat, not runtime integrated",triangles:m.indices.length/3,atlasSize:a.size,chartPadding:a.pad,mipmapPolicy:"linear-no-mip; age atlas not B aligned mip review",eyeIntegration:false,ageProfile:m.ageProfile,antlers:m.antlers??null};
 return g;
}

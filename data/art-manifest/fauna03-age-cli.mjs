import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {deflateSync} from "node:zlib";
import {exportAgeFauna,faunaAgeStages,makeAgeFauna} from "./fauna03-age-gltf.mjs";
import {refitAgeEyes} from "./fauna03-age-eyes.mjs";
import {buildDeer} from "./fauna02-deer-mesh.mjs";
import {buildBoar} from "./fauna02-boar-mesh.mjs";
import {buildRaccoon} from "./fauna02-raccoon-mesh.mjs";
const [dir,selection="all"]=process.argv.slice(2),kinds=["deer","boar","raccoon"];
if(!dir||!(selection==="all"||kinds.includes(selection)))throw Error("usage: node data/art-manifest/fauna03-age-cli.mjs OUTPUT_DIR [all|deer|boar|raccoon]");
mkdirSync(dir,{recursive:true});
const manifest=[];
for(const kind of kinds.filter(k=>selection==="all"||selection===k))for(const tier of ["near","mid"])for(const stage of faunaAgeStages){
 const mesh=makeAgeFauna(kind,tier,stage),source={deer:buildDeer,boar:buildBoar,raccoon:buildRaccoon}[kind](tier),g=exportAgeFauna(kind,tier,stage,{deflate:raw=>deflateSync(raw,{level:6})}),key=[kind,stage,tier].join("-");
 const model=key+".gltf",eyes=key+"-eye-anchors.json";writeFileSync(join(dir,model),JSON.stringify(g));writeFileSync(join(dir,eyes),JSON.stringify(refitAgeEyes(source,mesh),null,2));
 manifest.push({kind,tier,stage,model,eyes,triangles:mesh.indices.length/3,animations:g.animations.map(a=>a.name),textureSize:g.extras.atlasSize,nativeAccepted:false});
 console.log(model+" "+mesh.indices.length/3+" tris "+g.animations.length+" clips");
}
writeFileSync(join(dir,"age-manifest-"+selection+".json"),JSON.stringify({schema:"trail-frontier/fauna-age@1",assets:manifest,sharedBy:"species/stage/tier/seed",noRuntimeIntegration:true},null,2));

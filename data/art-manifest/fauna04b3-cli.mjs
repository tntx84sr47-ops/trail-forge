import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {deflateSync} from "node:zlib";
import {exportSmall04,smallKinds04} from "./fauna04b3-gltf.mjs";
const [dir,selection="all"]=process.argv.slice(2);
if(!dir||!(selection==="all"||smallKinds04.includes(selection)))throw Error("usage: node data/art-manifest/fauna04b3-cli.mjs OUTPUT_DIR [all|armadillo|opossum|iguana|anolis_green|anolis_brown|gecko|skink|gopher_tortoise]");
mkdirSync(dir,{recursive:true});const assets=[];
for(const kind of smallKinds04.filter(k=>selection==="all"||selection===k))for(const tier of ["near","mid"]){
 const g=exportSmall04(kind,tier,{deflate:raw=>deflateSync(raw,{level:6})}),file=kind+"-"+tier+".gltf";writeFileSync(join(dir,file),JSON.stringify(g));
 assets.push({kind,tier,file,triangles:g.accessors[g.meshes[0].primitives[0].indices].count/3,scale:g.extras.scale,clips:g.animations.map(a=>a.name),nativeAccepted:false});console.log(file);
}
writeFileSync(join(dir,"small04b3-manifest-"+selection+".json"),JSON.stringify({schema:"trail-frontier/fauna04b3@1",assets,reviewOnly:true,worldTrajectoryIsNotSimulationAuthority:true},null,2));

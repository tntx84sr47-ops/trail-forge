import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {deflateSync} from "node:zlib";
import {exportWildFauna,wildVariants} from "./fauna04a-gltf.mjs";
const [dir,selection="default"]=process.argv.slice(2);
if(!dir||!["default","all"].includes(selection))throw Error("usage: node data/art-manifest/fauna04a-cli.mjs OUTPUT_DIR [default|all]");
mkdirSync(dir,{recursive:true});const assets=[];
for(const kind of ["wolf","fox","rabbit"])for(const tier of ["near","mid"])for(const variant of selection==="all"?wildVariants[kind]:[wildVariants[kind][0]]){
 const g=exportWildFauna(kind,tier,{variant,deflate:raw=>deflateSync(raw,{level:6})}),file=[kind,tier,variant].join("-")+".gltf";
 writeFileSync(join(dir,file),JSON.stringify(g));
 assets.push({kind,tier,variant,file,clips:g.animations.map(a=>a.name),triangles:g.accessors[g.meshes[0].primitives[0].indices].count/3,textureSize:g.extras.atlasSize,nativeAccepted:false});
 console.log(file);
}
writeFileSync(join(dir,"fauna04a-manifest.json"),JSON.stringify({schema:"trail-frontier/fauna04a@1",assets,sharedBy:"kind/tier/variant/seed",reviewOnly:true,worldTrajectoryIsNotSimulationAuthority:true},null,2));

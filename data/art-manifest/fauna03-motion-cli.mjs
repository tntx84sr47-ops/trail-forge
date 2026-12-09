import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {buildDeer} from "./fauna02-deer-mesh.mjs";
import {buildBoar} from "./fauna02-boar-mesh.mjs";
import {buildRaccoon} from "./fauna02-raccoon-mesh.mjs";
import {exportSpatialReview} from "./fauna03-motion-gltf.mjs";
const [dir]=process.argv.slice(2);if(!dir)throw Error("usage: node data/art-manifest/fauna03-motion-cli.mjs OUTPUT_DIR");
mkdirSync(dir,{recursive:true});const assets=[];
for(const build of [buildDeer,buildBoar,buildRaccoon])for(const tier of ["near","mid"]){const m=build(tier),g=exportSpatialReview(m),file=m.kind+"-"+tier+"-spatial-review.gltf";writeFileSync(join(dir,file),JSON.stringify(g));assets.push({kind:m.kind,tier,file,clips:g.animations.map(a=>a.name),bytes:g.buffers[0].byteLength});console.log(file);}
writeFileSync(join(dir,"spatial-review-manifest.json"),JSON.stringify({schema:"trail-frontier/fauna-spatial-review@1",assets,reviewOnly:true,worldTrajectoryIsNotSimulationAuthority:true},null,2));

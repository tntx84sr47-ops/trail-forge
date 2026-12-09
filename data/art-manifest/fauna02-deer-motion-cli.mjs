import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {makeDeerMotionGltf} from "./fauna02-deer-motion-gltf.mjs";
const dir=process.argv[2];if(!dir)throw Error("usage: node data/art-manifest/fauna02-deer-motion-cli.mjs OUTPUT_DIR");
mkdirSync(dir,{recursive:true});
for(const tier of ["near","mid"]){const path=join(dir,"fauna02-deer-motion-"+tier+".gltf"),g=makeDeerMotionGltf(tier);writeFileSync(path,JSON.stringify(g));console.log(path+" "+g.animations.length+" clips "+g.buffers[0].byteLength+" binary bytes");}

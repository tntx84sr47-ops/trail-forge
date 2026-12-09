import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {makeDeerGltf} from "./fauna02-deer-gltf.mjs";
const dir=process.argv[2];if(!dir)throw Error("usage: node data/art-manifest/fauna02-deer-export-cli.mjs OUTPUT_DIR");
mkdirSync(dir,{recursive:true});
for(const tier of ["near","mid"]){const path=join(dir,"fauna02-deer-"+tier+".gltf"),g=makeDeerGltf(tier);writeFileSync(path,JSON.stringify(g));console.log(path+" "+g.animations.length+" clips "+g.buffers[0].byteLength+" binary bytes");}

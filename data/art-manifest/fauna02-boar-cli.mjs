import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {deflateSync} from "node:zlib";
import {makeBoarGltf} from "./fauna02-boar-gltf.mjs";
const [dir,variant="dark",seedArg="27"]=process.argv.slice(2),seed=Number(seedArg);
if(!dir||!["dark","russet","grizzled"].includes(variant)||!Number.isInteger(seed))throw Error("usage: node data/art-manifest/fauna02-boar-cli.mjs OUTPUT_DIR [dark|russet|grizzled] [seed]");
mkdirSync(dir,{recursive:true});
for(const tier of ["near","mid"]){const path=join(dir,"fauna02-boar-"+variant+"-"+seed+"-"+tier+".gltf"),g=makeBoarGltf(tier,{variant,seed,deflate:raw=>deflateSync(raw,{level:6})});writeFileSync(path,JSON.stringify(g));console.log(path+" "+g.animations.length+" clips; "+g.extras.atlasSize+" px atlas");}

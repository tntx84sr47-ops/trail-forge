import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {deflateSync} from "node:zlib";
import {makeRaccoonGltf} from "./fauna02-raccoon-gltf.mjs";
const [dir,variant="silver",seedArg="37"]=process.argv.slice(2),seed=Number(seedArg);
if(!dir||!["silver","brown","dark"].includes(variant)||!Number.isInteger(seed))throw Error("usage: node data/art-manifest/fauna02-raccoon-cli.mjs OUTPUT_DIR [silver|brown|dark] [seed]");
mkdirSync(dir,{recursive:true});
for(const tier of ["near","mid"]){const path=join(dir,"fauna02-raccoon-"+variant+"-"+seed+"-"+tier+".gltf"),g=makeRaccoonGltf(tier,{variant,seed,deflate:raw=>deflateSync(raw,{level:6})});writeFileSync(path,JSON.stringify(g));console.log(path+" "+g.animations.length+" clips; "+g.extras.atlasSize+" px atlas");}

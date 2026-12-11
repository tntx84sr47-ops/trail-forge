import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {deflateSync} from "node:zlib";
import {makeDeerCoatGltf} from "./fauna02-deer-coat-gltf.mjs";
const [dir,variant="summer",seedArg="17"]=process.argv.slice(2),seed=Number(seedArg);
if(!dir||!["summer","winter","fawn"].includes(variant)||!Number.isInteger(seed))throw Error("usage: node data/art-manifest/fauna02-deer-coat-cli.mjs OUTPUT_DIR [summer|winter|fawn] [integer seed]");
mkdirSync(dir,{recursive:true});
for(const tier of ["near","mid"]){const path=join(dir,"fauna02-deer-coat-"+variant+"-"+seed+"-"+tier+".gltf"),g=makeDeerCoatGltf(tier,{variant,seed,deflate:raw=>deflateSync(raw,{level:6})});writeFileSync(path,JSON.stringify(g));console.log(path+" "+g.animations.length+" clips; "+g.extras.atlasSize+" px atlas");}

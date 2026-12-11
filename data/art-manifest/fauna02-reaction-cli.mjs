import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {buildDeer} from "./fauna02-deer-mesh.mjs";
import {deerPose} from "./fauna02-deer-motion.mjs";
import {buildBoar} from "./fauna02-boar-mesh.mjs";
import {boarPose} from "./fauna02-boar-motion.mjs";
import {buildRaccoon} from "./fauna02-raccoon-mesh.mjs";
import {raccoonPose} from "./fauna02-raccoon-motion.mjs";
import {bakeFaunaReactionTrack,faunaReactionScenario} from "./fauna02-reaction-timeline.mjs";
const [dir,seedArg="17"]=process.argv.slice(2),seed=Number(seedArg);
if(!dir||!Number.isSafeInteger(seed))throw Error("usage: node data/art-manifest/fauna02-reaction-cli.mjs OUTPUT_DIR [seed]");
mkdirSync(dir,{recursive:true});
for(const [build,pose] of [[buildDeer,deerPose],[buildBoar,boarPose],[buildRaccoon,raccoonPose]])for(const tier of ["near","mid"]){
 const m=build(tier),track=bakeFaunaReactionTrack(m,pose,{duration:12,fps:30,seed}),path=join(dir,m.kind+"-"+tier+"-reaction.json");writeFileSync(path,JSON.stringify(track));console.log(path+" "+track.frames.length+" frames "+track.bones.length+" joints");
}
writeFileSync(join(dir,"host-scenario.json"),JSON.stringify(faunaReactionScenario,null,2));

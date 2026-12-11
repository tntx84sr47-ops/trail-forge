import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {deflateSync} from "node:zlib";
import {exportBird04,birdKinds04} from "./fauna04b-gltf.mjs";
const [dir,selection="all"]=process.argv.slice(2);
if(!dir||!(selection==="all"||birdKinds04.includes(selection)))throw Error("usage: node data/art-manifest/fauna04b-cli.mjs OUTPUT_DIR [all|ibis|heron|pelican|osprey|spoonbill]");
mkdirSync(dir,{recursive:true});const assets=[];
for(const kind of birdKinds04.filter(k=>selection==="all"||selection===k))for(const tier of ["near","mid"]){
 const g=exportBird04(kind,tier,{deflate:raw=>deflateSync(raw,{level:6})}),file=kind+"-"+tier+".gltf";
 writeFileSync(join(dir,file),JSON.stringify(g));assets.push({kind,tier,file,triangles:g.extras.triangles,textureSize:g.extras.atlasSize,clips:g.animations.map(a=>({name:a.name,period:a.extras.period,loop:a.extras.loop,sampleRate:a.extras.sampleRate})),nativeAccepted:false});console.log(file);
}
writeFileSync(join(dir,"bird04b-manifest-"+selection+".json"),JSON.stringify({schema:"trail-frontier/fauna04b@1",assets,reviewOnly:true,visualFlightIsNotSimulationAuthority:true},null,2));

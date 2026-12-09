import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {deflateSync} from "node:zlib";
import {fauna03Gltf,fauna03Source,fauna03Atlas} from "./fauna03-gltf.mjs";
import {deerAtlas} from "./fauna02-deer-coat-atlas.mjs";
import {auditChartPair} from "./fauna03-chart-audit.mjs";
const [mode,dir]=process.argv.slice(2);
if(!["audit","export"].includes(mode)||(mode==="export"&&!dir))throw Error("usage: node data/art-manifest/fauna03-cli.mjs audit | export OUTPUT_DIR");
if(mode==="export")mkdirSync(dir,{recursive:true});
for(const kind of ["deer","boar","raccoon"])for(const tier of ["near","mid"]){
 const s=fauna03Source(kind,tier);
 if(mode==="audit"){const a=fauna03Atlas(kind,tier),old=deerAtlas(s.mesh,{variant:s.variant,seed:s.seed,sample:s.sample});console.log(JSON.stringify(auditChartPair(s.mesh,a,old,s.sample,s.variant,s.seed)));}
 else{const g=fauna03Gltf(kind,tier,{deflate:raw=>deflateSync(raw,{level:6})});writeFileSync(join(dir,kind+"-"+tier+"-fauna03.gltf"),JSON.stringify(g));console.log(kind+" "+tier+" "+g.buffers[0].byteLength+" binary bytes");}
}

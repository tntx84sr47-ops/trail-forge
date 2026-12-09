import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {deflateSync} from "node:zlib";
import {fauna03Source,fauna03Atlas} from "./fauna03-gltf.mjs";
import {fauna03DetailBundle} from "./fauna03-detail-gltf.mjs";
import {detailAudit} from "./fauna03-detail-audit.mjs";
import {coatPng} from "./fauna02-deer-coat-gltf.mjs";
const [mode,dir]=process.argv.slice(2);
if(!["audit","export"].includes(mode)||(mode==="export"&&!dir))throw Error("usage: node data/art-manifest/fauna03-detail-cli.mjs audit | export OUTPUT_DIR");
const deflate=raw=>deflateSync(raw,{level:6});
for(const kind of ["deer","boar","raccoon"])for(const tier of ["near","mid"]){
 const s=fauna03Source(kind,tier),z=fauna03DetailBundle(kind,tier,mode==="export"?{deflate}:{});
 if(mode==="audit"){console.log(JSON.stringify({kind,tier,...detailAudit(s.mesh,fauna03Atlas(kind,tier),z.atlas,s.sample,s.variant,s.seed),mips:z.audit,levels:z.chain.stats}));continue;}
 const out=join(dir,kind+"-"+tier);mkdirSync(out,{recursive:true});
 writeFileSync(join(out,"model.gltf"),JSON.stringify(z.gltf));writeFileSync(join(out,"mips.json"),JSON.stringify(z.manifest,null,2));
 for(let i=0;i<z.chain.levels.length;i++){const a=z.chain.levels[i];for(const key of ["baseColor","normal","orm"])writeFileSync(join(out,key+"-"+i+".png"),coatPng(a[key],a.size,a.size,deflate));}
 console.log(out+" review mip levels 0..3; native max LOD clamp REQUIRED");
}

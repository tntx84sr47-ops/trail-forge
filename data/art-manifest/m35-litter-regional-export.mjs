// Offline only; generated PNGs go to user-selected output dir, not runtime.
import {mkdir,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import {bakeRegional,mipRegional} from "./m35-litter-regional-material.mjs";
import {bakeRegionalDense} from "./m35-litter-regional-dense.mjs";
import {pngRGBA} from "./m35-world-export.mjs";
export async function exportRegional(out,{size=128,seed=42,variant="dense"}={}){
 if(!out||!["base","dense"].includes(variant))throw Error("invalid export options");
 const dir=resolve(out);await mkdir(dir,{recursive:true});
 const manifest={version:1,seed,size,variant,metersPerRepeat:null,normalConvention:"OpenGL +Y tangent",roles:{albedo:"sRGB",normal:"linear",orm:"linear R=occlusion G=roughness B=metallic"},mips:"explicit offline reference; not automatic Godot import",entries:[]};
 for(const kind of ["tropical","boreal","temperate","arid"])for(const wetness of [0,1]){
 let m=(variant==="dense"?bakeRegionalDense:bakeRegional)(kind,size,seed,wetness),level=0;
 const entry={kind,wetness,coverage:m.coverage,levels:[]};
 while(true){
 const files={};for(const role of ["albedo","normal","orm"]){
 const name=kind+"-"+(wetness?"wet":"dry")+"-mip"+level+"-"+role+".png",bytes=pngRGBA(m.size,m[role],role==="albedo");
 await writeFile(join(dir,name),bytes);files[role]={file:name,sha256:createHash("sha256").update(bytes).digest("hex"),bytes:bytes.length};
 }entry.levels.push({size:m.size,files});if(m.size===1)break;m=mipRegional(m);level++;
 }manifest.entries.push(entry);
 }
 await writeFile(join(dir,"manifest.json"),JSON.stringify(manifest,null,2)+"\n");return manifest;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [,,out,size="128",seed="42",variant="dense"]=process.argv;
 if(!out)throw Error("usage: node m35-litter-regional-export.mjs OUT [SIZE] [SEED] [base|dense]");
 await exportRegional(out,{size:Number(size),seed:Number(seed),variant});
}

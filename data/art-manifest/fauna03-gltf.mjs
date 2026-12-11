import {faunaCharts} from "./fauna03-charts.mjs";
import {packFaunaCharts} from "./fauna03-pack.mjs";
import {bakeFaunaCharts} from "./fauna03-bake.mjs";
import {buildDeer} from "./fauna02-deer-mesh.mjs";
import {deerCoatMesh} from "./fauna02-deer-coat-mesh.mjs";
import {deerCoatSample} from "./fauna02-deer-coat-field.mjs";
import {buildBoar} from "./fauna02-boar-mesh.mjs";
import {boarCoatSample} from "./fauna02-boar-coat.mjs";
import {buildRaccoon} from "./fauna02-raccoon-mesh.mjs";
import {raccoonCoatSample} from "./fauna02-raccoon-coat.mjs";
import {exportCoatAtlas} from "./fauna02-deer-coat-gltf.mjs";
import {exportBoarAtlas} from "./fauna02-boar-gltf.mjs";
import {exportRaccoonAtlas} from "./fauna02-raccoon-gltf.mjs";
export function fauna03Source(kind,tier){
 if(!["near","mid"].includes(tier))throw Error("tier");
 if(kind==="deer")return {mesh:deerCoatMesh(buildDeer(tier)),sample:deerCoatSample,variant:"summer",seed:17,variants:["summer","winter","fawn"],exporter:exportCoatAtlas};
 if(kind==="boar"){const mesh=buildBoar(tier);return {mesh,sample:(p,v,s,t)=>t>=mesh.parts[0].count?{color:[.70,.59,.43],roughness:.47,height:0}:boarCoatSample(p,v,s),variant:"dark",seed:27,variants:["dark","russet","grizzled"],exporter:exportBoarAtlas};}
 if(kind==="raccoon")return {mesh:buildRaccoon(tier),sample:raccoonCoatSample,variant:"silver",seed:37,variants:["silver","brown","dark"],exporter:exportRaccoonAtlas};
 throw Error("species");
}
export function fauna03Atlas(kind,tier,options={}){
 const s=fauna03Source(kind,tier),variant=options.variant??s.variant,seed=options.seed??s.seed;if(!s.variants.includes(variant)||!Number.isInteger(seed))throw Error("variant/seed");
 const charts=faunaCharts(s.mesh),size=options.size??(tier==="near"?1024:512),pad=options.pad??(tier==="near"?8:4);
 const pack=packFaunaCharts(charts,size,pad);return bakeFaunaCharts(s.mesh,charts,pack,s.sample,{variant,seed});
}
export function fauna03Gltf(kind,tier,options={}){
 const s=fauna03Source(kind,tier),a=fauna03Atlas(kind,tier,options),g=s.exporter(a,options);
 g.asset.generator="Trail Frontier FAUNA-03A";g.extras={...g.extras,source:"FAUNA-03A connected projected chart atlas; FAUNA-02 geometry and clips preserved",charts:a.charts,texelsPerMetre:a.scale,chartPadding:a.pad,mipmapPolicy:"linear-no-mip until independent native mip review"};
 return g;
}

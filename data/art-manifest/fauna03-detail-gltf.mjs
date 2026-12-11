import {fauna03Source} from "./fauna03-gltf.mjs";
import {faunaCharts} from "./fauna03-charts.mjs";
import {faunaDetailCharts,packAlignedFauna} from "./fauna03-detail-pack.mjs";
import {bakeFaunaCharts} from "./fauna03-bake.mjs";
import {faunaMipChain,auditBoundedMip} from "./fauna03-mips.mjs";
export function fauna03DetailAtlas(kind,tier,options={}){
 const s=fauna03Source(kind,tier),variant=options.variant??s.variant,seed=options.seed??s.seed;if(!s.variants.includes(variant)||!Number.isInteger(seed))throw Error("variant/seed");
 // Mid boar compromise: more face density, reduce allocation to constant ivory.
 const settings=kind==="boar"&&tier==="mid"?{faceBoost:1.65,dentalBoost:1.5}:{faceBoost:1.35,dentalBoost:2};
 const charts=faunaDetailCharts(s.mesh,faunaCharts(s.mesh),settings),size=tier==="near"?1024:512,pack=packAlignedFauna(charts,size,{pad:8,alignment:8});
 return {...bakeFaunaCharts(s.mesh,charts,pack,s.sample,{variant,seed}),settings,alignment:8};
}
export function fauna03DetailBundle(kind,tier,options={}){
 const s=fauna03Source(kind,tier),a=fauna03DetailAtlas(kind,tier,options),chain=faunaMipChain(a),audit=auditBoundedMip(a,chain);
 if(audit.fail.some(Boolean)||chain.stats.some(x=>x.mixed))throw Error("bounded mip isolation");
 const g=s.exporter(a,options);g.asset.generator="Trail Frontier FAUNA-03B";
 g.extras={...g.extras,source:"FAUNA-03B block-aligned detail atlas; geometry and clips preserved",mipmapPolicy:"glTF linear no-mip; separate review mip levels 0..3 require native max-LOD clamp",detailSettings:a.settings,chartAlignment:a.alignment,chartPadding:a.pad};
 return {gltf:g,atlas:a,chain,audit,manifest:{schema:"trail-frontier/fauna-bounded-mips@1",kind,tier,variant:a.variant,seed:a.seed,baseSize:a.size,maxLod:3,minLod:0,requiresExplicitMaxLod:true,portableGltfSampler:"LINEAR_NO_MIP",colorSpace:{baseColor:"sRGB",normal:"linear",orm:"linear"},levels:chain.levels.map((l,i)=>({level:i,size:l.size,baseColor:"baseColor-"+i+".png",normal:"normal-"+i+".png",orm:"orm-"+i+".png"}))}};
}

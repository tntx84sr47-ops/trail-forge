import {simplifyFauna} from "./fauna03-far-mesh.mjs";
import {farCollapseGuard} from "./fauna03-far-guard.mjs";
import {buildDeer} from "./fauna02-deer-mesh.mjs";
import {deerPose,deerSkin} from "./fauna02-deer-motion.mjs";
import {deerCoatSample} from "./fauna02-deer-coat-field.mjs";
import {buildBoar} from "./fauna02-boar-mesh.mjs";
import {boarPose} from "./fauna02-boar-motion.mjs";
import {boarCoatSample} from "./fauna02-boar-coat.mjs";
import {buildRaccoon} from "./fauna02-raccoon-mesh.mjs";
import {raccoonPose} from "./fauna02-raccoon-motion.mjs";
import {raccoonCoatSample} from "./fauna02-raccoon-coat.mjs";
import {exportDeer} from "./fauna02-deer-gltf.mjs";
export const farClips=Object.freeze(["walk","trot","idle","alert"]);
export function farSource(kind){
 const s={deer:[buildDeer,deerPose,deerCoatSample,["summer","winter","fawn"],17],boar:[buildBoar,boarPose,boarCoatSample,["dark","russet","grizzled"],27],raccoon:[buildRaccoon,raccoonPose,raccoonCoatSample,["silver","brown","dark"],37]}[kind];
 if(!s)throw Error("species");return {build:s[0],pose:s[1],sample:s[2],variants:s[3],seed:s[4]};
}
export function makeFarFauna(kind,{variant,seed}={}){
 const s=farSource(kind),m=s.build("mid");variant??=s.variants[0];seed??=s.seed;
 if(!s.variants.includes(variant)||!Number.isInteger(seed))throw Error("palette");
 const frames=[m.positions];for(const clip of ["walk","trot"])for(let i=0;i<4;i++)frames.push(deerSkin(m,s.pose(m,clip,i/4)).positions);
 const a=simplifyFauna(m,{ratio:.65,canAccept:farCollapseGuard(m,frames)});
 const teeth=new Set();if(kind==="boar")for(const q of a.parts.slice(1))for(const id of a.indices.slice(q.start*3,(q.start+q.count)*3))teeth.add(id);
 // Shared vertex-pigment palette: no unique texture residency or sampler at distant LOD.
 a.colors=Array.from({length:a.positions.length/3},(_,i)=>teeth.has(i)?[.70,.59,.43]:s.sample(a.positions.slice(i*3,i*3+3),variant,seed).color).flat();
 return {...a,variant,seed};
}
export function exportFarFauna(kind,options={}){
 const a=makeFarFauna(kind,options),s=farSource(kind),g=exportDeer(a,s.pose,{fps:30,clips:farClips});
 g.asset.generator="Trail Frontier FAUNA-03C";g.nodes[0].name=kind+"_far";g.materials[0].name=kind+" shared vertex pigment";
 g.extras={kind,tier:"far",variant:a.variant,seed:a.seed,source:"skin-aware decimation, no texture maps; four flat review clips only",sourceTriangles:a.sourceTriangles,triangles:a.indices.length/3,unsupportedClips:"host must retain near/mid for other behavior; never substitute gameplay action",runtimeIntegrated:false};
 return g;
}

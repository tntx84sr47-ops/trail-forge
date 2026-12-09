import {buildDeer} from "./fauna02-deer-mesh.mjs";
import {deerSkin} from "./fauna02-deer-motion.mjs";
import {deerTerrainPose,deerRunConfig} from "./fauna02-deer-terrain.mjs";
import {deerTransition} from "./fauna02-deer-transition.mjs";
import {buildBoar} from "./fauna02-boar-mesh.mjs";
import {boarPose} from "./fauna02-boar-motion.mjs";
import {buildRaccoon} from "./fauna02-raccoon-mesh.mjs";
import {raccoonPose} from "./fauna02-raccoon-motion.mjs";
import {deerCrossings} from "./fauna02-deer-crossings.mjs";
import {initialFaunaVisual,advanceFaunaVisual} from "./fauna02-reaction-state.mjs";
import {composeFaunaReaction,skinFaunaReaction} from "./fauna02-reaction-pose.mjs";
export function auditReactionTerrain(d){
 let samples=0,crossingFrames=0,checks=0,maxCross=0,maxFootDrift=0,maxPen=0;const ok=(x,m)=>{checks++;if(!x)throw Error(m);};
 const rows=[["deer",d.buildDeer,d.deerTerrainPose,["walk","trot","gallop"],.12],["boar",d.buildBoar,d.boarPose,["walk","trot","run"],.12],["raccoon",d.buildRaccoon,d.raccoonPose,["walk","trot","run"],.08]];
 const inputs=[{intent:"retreat",threat:1,bearing:1.5,wind:1,rain:1},{intent:"alert",sound:1,bearing:-1.5,wind:.8},{intent:"inspect",interest:1,bearing:1.2}];
 const verify=(m,base,height,s,probe)=>{const p=d.composeFaunaReaction(m,base,s),skin=d.skinFaunaReaction(m,p),old=d.deerSkin(m,base);samples++;for(const l of m.legs){let e=Math.hypot(...skin.transforms[l.hoof].p.map((v,i)=>v-old.transforms[l.hoof].p[i]));maxFootDrift=Math.max(maxFootDrift,e);ok(e<1e-10,"foot");}let pen=0;for(let j=0;j<skin.positions.length;j+=3)pen=Math.max(pen,height(skin.positions[j],skin.positions[j+2]+base.worldZ)-skin.positions[j+1]);maxPen=Math.max(maxPen,pen);ok(pen<1e-7,"penetration "+m.kind+" "+base.clip);if(probe){const body={...m,indices:m.indices.slice(0,(m.parts?.[0]?.count??m.indices.length/3)*3)},n=d.deerCrossings(body,skin.positions).length;crossingFrames++;maxCross=Math.max(maxCross,n);ok(n===0,"cross "+m.kind+" "+base.clip);}};
 for(const [species,build,poseFn,clips,slope] of rows)for(const tier of ["near","mid"]){const m=build(tier),init=d.initialFaunaVisual(species,43);for(const height of [(x,z)=>slope*z,(x,z)=>-slope*z,(x,z)=>(species==="deer"?.04:species==="boar"?.025:.014)*Math.sin(4*z)])for(const clip of clips)for(let j=0;j<48;j++){let phase=j/48,c=poseFn(m,clip,0),worldZ=phase*c.speed*c.period,base=poseFn(m,clip,phase,{height,worldZ});for(const input of inputs)verify(m,base,height,d.advanceFaunaVisual(init,input,2+phase),j%4===0);}
 if(species==="deer")for(const [from,to] of [["walk","trot"],["trot","gallop"],["gallop","trot"],["trot","walk"]])for(let i=0;i<=96;i++){const height=(x,z)=>.03*Math.sin(3*z),base=d.deerTransition(m,from,to,-.5+4*i/96,{height});for(const input of inputs)verify(m,base,height,d.advanceFaunaVisual(init,input,2+i/96),i%4===0);}
 }return {checks,samples,crossingFrames,maxCross,maxPen,maxFootDrift};
}
console.log(JSON.stringify(auditReactionTerrain({buildDeer,deerTerrainPose,deerRunConfig,deerTransition,deerSkin,buildBoar,boarPose,buildRaccoon,raccoonPose,deerCrossings,initialFaunaVisual,advanceFaunaVisual,composeFaunaReaction,skinFaunaReaction}),null,2));

import {marine25Prepare,marine25Envelope} from './marine25-envelope.mjs';
import {marineOarPose} from './marine16-oar.mjs';
// Diagnostic only: never silently publish a rejected motion.
export function marine25Review(meshes,{kind,effort=1,bearing=true,samples=241}={}){
 if(!Array.isArray(meshes)||meshes.length!==2||!['rowboat','ferry'].includes(kind)||!Number.isInteger(samples)||samples<2||samples>481)throw Error('review parameters');
 const prepared=meshes.map(m=>marine25Prepare(m));let accepted=0,first=null,clearance=.01;const blocked={};
 for(let j=0;j<samples;j++)for(const side of [-1,1]){
  const pose=marineOarPose({kind,side,effort,phase:j/(samples-1)});
  for(let l=0;l<2;l++){const r=marine25Envelope(prepared[l],pose,{bearing});clearance=Math.min(clearance,r.min);
   if(r.ok)accepted++;else{if(!first)first={lod:meshes[l].lod,side,phase:pose.phase,tags:r.tags,min:r.min};for(const tag of r.tags)blocked[tag]=(blocked[tag]??0)+1;}
  }
 }
 const total=samples*4;return {ok:accepted===total,accepted,total,first,blocked,clearance,artOnly:true};
}

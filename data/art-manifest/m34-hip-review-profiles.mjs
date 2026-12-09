/** Offline candidate profiles. Existing v30/v31 defaults remain unchanged. */
import {bakeHipFace} from './m34-hip-face-bake.mjs';
import {bakeHipRelief} from './m34-hip-relief-bake.mjs';
import {hipMipChain} from './m34-hip-relief-mips.mjs';
export const HIP_REVIEW_PROFILES=Object.freeze({
 strong:Object.freeze({gain:1,gap:.45,gapAO:.82}),
 smooth:Object.freeze({gain:0,gap:1,gapAO:1}),
 mild:Object.freeze({gain:.15,gap:1,gapAO:1}),
 medium:Object.freeze({gain:.35,gap:1,gapAO:1}),
 'soft-gap':Object.freeze({gain:.15,gap:.8,gapAO:.94})
});
export function bakeHipReviewProfile(model,index,size=256,profile='smooth',condition=.5,grade=4){
 if(profile==='old')return {map:bakeHipFace(model,index,size,condition,grade),levels:null,profile};
 if(!Object.hasOwn(HIP_REVIEW_PROFILES,profile))throw Error('unknown review profile');
 const levels=hipMipChain(bakeHipRelief(model,index,size,condition,grade,HIP_REVIEW_PROFILES[profile]));
 return {map:levels[0],levels,profile};
}

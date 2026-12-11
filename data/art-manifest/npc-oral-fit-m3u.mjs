// M3u provisional oral fit study, actual head mesh pose.
export function oralFit(head,parts,fit,rotateJaw,oralPose,oralContacts,transverse,weights=[0,.25,.5,.75,1],tongueLift=0){
 return weights.map(w=>{const h={...head,p:head.p.map((x,i)=>x+w*head.d[2][i])},posed=oralPose(parts,fit,rotateJaw,w,{tongueLift}),z=oralContacts(posed,transverse,h);return {w,internalParts:z.pairs.length,internalPairs:z.pairs.reduce((s,x)=>s+x.count,0),headParts:z.headPairs.length,headPairs:z.headPairs.reduce((s,x)=>s+x.count,0),details:z.headPairs};});
}

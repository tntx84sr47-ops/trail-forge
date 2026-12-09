// M3n second stage: repair adjacent triangles while retaining paired landmark endpoints.
export function restoreLidArea(original,candidate,top,repairFaceMorph,{margin=.12,passes=160}={}){
 const d=candidate.d.map((v,k)=>k<2?repairFaceMorph(original.p,original.ix,v,{margin,passes,locked:top.pairs[k].flatMap(pair=>pair.flatMap(g=>top.groups[g]))}).delta.map(Math.fround):v.slice());
 return {...original,d};
}
export function blendLidStudy(original,base,candidate,amount){
 if(!Number.isFinite(amount)||amount<0||amount>1)throw Error('invalid blend');
 return {...original,d:base.d.map((d,k)=>d.map((x,i)=>Math.fround(x+(candidate.d[k][i]-x)*amount)))};
}

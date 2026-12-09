// M3q: restore projected area while preserving neck seam and selected jaw landmarks.
export function restoreJawArea(original,candidate,top,repairFaceMorph,{margin=.12,passes=200,lockAnchors=false}={}){
 const locked=[...top.boundary,...(lockAnchors?top.anchors.map(a=>a.i):[])].flatMap(i=>top.groups[i]);
 // Keep every vertex in the original eyelid support fixed; the combined
 // certificate independently catches new overlapping channels in adjacent faces.
 for(let i=0;i<original.p.length/3;i++)if(Math.hypot(...candidate.d[0].slice(i*3,i*3+3))+Math.hypot(...candidate.d[1].slice(i*3,i*3+3))>1e-9)locked.push(i);
 const out=repairFaceMorph(original.p,original.ix,candidate.d[2],{margin,passes,locked});
 return {...candidate,d:[candidate.d[0].slice(),candidate.d[1].slice(),out.delta.map(Math.fround)]};
}

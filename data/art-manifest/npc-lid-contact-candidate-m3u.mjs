// Hero-specific experimental contact-seeded correction; not a promoted morph.
export function lidContactCandidate(a,cornerCorrect,repairFaceMorph,{depth=.0008,outward=-.5,rings=2}={}){
 const seeds=[1517,4178,4179,5722,8370,8371].map(headFace=>({headFace}));
 const q=cornerCorrect(a,[{witnesses:seeds}],{depth,rings,outward}).head;
 for(let k=0;k<2;k++){const locked=Array.from({length:a.p.length/3},(_,i)=>i).filter(i=>Math.sign(a.p[i*3])!==(k===0?1:-1)||Math.hypot(...a.d[2].slice(i*3,i*3+3))>0);q.d[k]=repairFaceMorph(a.p,a.ix,q.d[k],{margin:.12,passes:200,locked}).delta;}
 return q;
}

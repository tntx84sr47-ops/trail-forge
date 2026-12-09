// FAUNA-03E first bind-only age/sex proportion candidate; authored, not biological measurements.
export function faunaAgeProfile(kind,stage){
 const rows={deer:{adultFemale:[1,1,1,1,1],adultMale:[1.12,1.14,1.09,1.05,1.06],juvenile:[.57,.91,.91,1.24,1.14]},boar:{adultFemale:[.92,.92,.95,.98,.95],adultMale:[1,1.09,1.02,1.04,1.04],juvenile:[.46,.85,.88,1.20,1.10]},raccoon:{adultFemale:[.95,.96,.97,1,1],adultMale:[1.04,1.06,1.02,1.02,1.01],juvenile:[.62,.90,.90,1.19,1.14]}};const p=rows[kind]?.[stage];if(!p)throw Error("age profile");
 return {kind,stage,scale:p[0],width:p[1],length:p[2],head:p[3],headHeight:p[4],headStart:{deer:.51,boar:.43,raccoon:.205}[kind],headEnd:{deer:.88,boar:.85,raccoon:.405}[kind],coat:stage==="juvenile"?(kind==="deer"?"fawn":kind==="boar"?"juvenile-stripes-pending":"silver"):(kind==="deer"?"summer":kind==="boar"?"dark":"silver")};
}
export function buildAgeAnatomy(mesh,stage){
 const p=faunaAgeProfile(mesh.kind,stage),smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);},map=([x,y,z])=>{const h=smooth((z-p.headStart)/(p.headEnd-p.headStart)),headZ=Math.max(0,z-p.headStart);return [x*p.scale*p.width*(1+(p.head-1)*h),y*p.scale*(1+(p.headHeight-1)*h),p.scale*(z*p.length+headZ*(p.head-1)*.48)];};
 // Separate adult dental components removed for juvenile boar. No antlers are implied by male base.
 let faces=mesh.indices,parts=mesh.parts;if(mesh.kind==="boar"&&stage==="juvenile"){faces=mesh.indices.slice(0,mesh.parts[0].count*3);parts=[{...mesh.parts[0]}];}
 const used=[...new Set(faces)].sort((a,b)=>a-b),index=new Map(used.map((v,i)=>[v,i])),positions=used.flatMap(i=>map(mesh.positions.slice(i*3,i*3+3))),indices=faces.map(i=>index.get(i)),normals=Array(positions.length).fill(0),sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 for(let i=0;i<indices.length;i+=3){const ids=indices.slice(i,i+3),[a,b,c]=ids.map(j=>positions.slice(j*3,j*3+3)),n=cross(sub(b,a),sub(c,a));if(Math.hypot(...n)<1e-12)throw Error("degenerate age geometry");for(const j of ids)for(let k=0;k<3;k++)normals[j*3+k]+=n[k];}
 for(let i=0;i<normals.length;i+=3){const n=Math.hypot(...normals.slice(i,i+3));if(n<1e-12)throw Error("normal");for(let k=0;k<3;k++)normals[i+k]/=n;}
 return {...mesh,stage,ageProfile:p,positions,normals,indices,parts,components:parts?.length??1,colors:used.flatMap(i=>mesh.colors.slice(i*3,i*3+3)),joints:used.flatMap(i=>mesh.joints.slice(i*4,i*4+4)),weights:used.flatMap(i=>mesh.weights.slice(i*4,i*4+4)),bones:mesh.bones.map(b=>({...b,pos:map(b.pos)})),legs:mesh.legs.map(l=>({...l,hip:map(l.hip),knee:map(l.knee),ankle:map(l.ankle)})),ageSourceVertices:used,acceptance:"bind-only candidate; motion, antlers, juvenile coat and eye refit pending"};
}

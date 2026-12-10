// V10.5: isolated export preparation, without modifying V10.3 source or placement.
import {refinedGroundMesh} from "./m35-refined-ground.mjs";
function accumulatedNormals(p,indices){
 const n=new Float64Array(p.length);
 for(let k=0;k<indices.length;k+=3){
  const a=indices[k]*3,b=indices[k+1]*3,c=indices[k+2]*3;
  const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
  const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
  const q=[y*w-z*v,z*u-x*w,x*v-y*u];
  for(const i of [a,b,c])for(let j=0;j<3;j++)n[i+j]+=q[j];
 }
 return n;
}
function normalize(n){
 for(let i=0;i<n.length;i+=3){
  const len=Math.hypot(n[i],n[i+1],n[i+2]);
  if(!Number.isFinite(len)||len<1e-12)throw Error("degenerate vertex normal");
  for(let j=0;j<3;j++)n[i+j]/=len;
 }
 return Array.from(n);
}
export function prepareRefinedGround(kind,seed=42,lod=0){
 const m=refinedGroundMesh(kind,seed,lod);
 const positions=[...m.positions],colors=[...m.colors],uv=[...m.uv];
 const sideIndices=[],capIndices=[],seams=[],capRings=[];
 if(kind==="root_fan"){
  const rings=lod?5:10,sides=lod?5:9,branches=lod?3:5;
  const stride=rings*(sides+1)+2,sideCount=(rings-1)*sides*6,capCount=sides*6;
  if(m.positions.length/3!==branches*stride||m.indices.length!==branches*(sideCount+capCount))throw Error("unexpected root topology");
  for(let b=0;b<branches;b++){
   const start=b*stride,offset=b*(sideCount+capCount);
   sideIndices.push(...m.indices.slice(offset,offset+sideCount));
   for(let i=0;i<rings;i++){
    const a=start+i*(sides+1),z=a+sides;
    if(Math.hypot(...positions.slice(a*3,a*3+3).map((v,j)=>v-positions[z*3+j]))>1e-9)throw Error("root seam mismatch");
    seams.push([a,z]);
   }
   for(let end=0;end<2;end++){
    const center=start+rings*(sides+1)+end,ring=start+(end?rings-1:0)*(sides+1);
    uv[2*center]=.5;uv[2*center+1]=.5;
    const newRing=[];
    // The cap uses a distinct radial UV island and a distinct shading normal.
    // Keep the side seam duplicated for metric repeat; cap closes using unique vertices.
    for(let k=0;k<sides;k++){
     const old=ring+k,i=positions.length/3,a=2*Math.PI*k/sides;
     positions.push(...positions.slice(old*3,old*3+3));
     colors.push(...colors.slice(old*3,old*3+3));
     uv.push(.5+.48*Math.cos(a),.5+.48*Math.sin(a));
     newRing.push(i);
    }
    for(let k=0;k<sides;k++){
     const a=newRing[k],z=newRing[(k+1)%sides];
     capIndices.push(center,end?z:a,end?a:z);
    }
    capRings.push({center,vertices:newRing});
   }
  }
 }else sideIndices.push(...m.indices);
 const indices=[...sideIndices,...capIndices],n=accumulatedNormals(positions,indices);
 // Weld the area-weighted normals, not the UV coordinates or positions.
 for(const [a,b] of seams)for(let j=0;j<3;j++)n[a*3+j]=n[b*3+j]=n[a*3+j]+n[b*3+j];
 return {kind,lod,positions,colors,uv,indices,sideIndices,capIndices,normals:normalize(n),seams,capRings,doubleSided:m.doubleSided};
}
export function rootSeamDiagnostic(seed=42,lod=0){
 const raw=refinedGroundMesh("root_fan",seed,lod),prepared=prepareRefinedGround("root_fan",seed,lod);
 const n=normalize(accumulatedNormals(raw.positions,raw.indices));
 const angle=(a,b,ns)=>{const p=ns.slice(a*3,a*3+3),q=ns.slice(b*3,b*3+3);return Math.atan2(Math.hypot(p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]),p.reduce((s,v,j)=>s+v*q[j],0))*180/Math.PI;};
 const before=prepared.seams.map(([a,b])=>angle(a,b,n)),after=prepared.seams.map(([a,b])=>angle(a,b,prepared.normals));
 return {seams:before.length,meanBefore:before.reduce((a,b)=>a+b,0)/before.length,maxBefore:Math.max(...before),maxAfter:Math.max(...after),verticesBefore:raw.positions.length/3,verticesAfter:prepared.positions.length/3,triangles:prepared.indices.length/3};
}

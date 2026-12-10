// V10.7 matched CPU geometry comparison. Ground is a flat clipping plane, not a terrain fit.
import {refinedTangentMesh,buildRefinedTangents} from "./m35-refined-tangent.mjs";
import {livingGroundMesh} from "./m35-living-ground.mjs";
import {bakeRefinedMaterial} from "./m35-refined-material.mjs";
import {encodeRefinedPng,bytesToBase64} from "./m35-refined-textured-gltf.mjs";
const sat=x=>Math.max(0,Math.min(1,x)),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),unit=a=>{const l=Math.hypot(...a);return l>1e-12?a.map(v=>v/l):[0,1,0];},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055,linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
const mod=(x,n)=>((x%n)+n)%n;
function sample(m,map,u,v){
 const s=m.size,wrap=m.kind==="bark",x=u*s-.5,y=v*s-.5,ix=Math.floor(x),iy=Math.floor(y),a=x-ix,b=y-iy;
 const get=(x,y,c)=>map[4*((wrap?mod(y,s):Math.max(0,Math.min(s-1,y)))*s+(wrap?mod(x,s):Math.max(0,Math.min(s-1,x))))+c]/255;
 return [0,1,2].map(c=>{const f=(x,y)=>map===m.albedo?linear(get(x,y,c)):get(x,y,c);return (1-b)*((1-a)*f(ix,iy)+a*f(ix+1,iy))+b*((1-a)*f(ix,iy+1)+a*f(ix+1,iy+1));});
}
export function renderLivingGroundBoard(size=160,seed=42){
 if(!Number.isInteger(size)||size<64||size>256)throw Error("invalid board size");
 const w=size*2,h=size*2,rgba=new Uint8Array(w*h*4),L=unit([-.58,.68,-.44]),materials=["bark","endgrain","leaf"].map(k=>bakeRefinedMaterial(k,256,seed)),metrics=[];
 const shade=(base,n,ao,rough)=>{const diff=.28+.72*Math.max(0,dot(n,L)),half=unit([L[0],L[1]+1,L[2]]),spec=.04*(1-rough*.6)*Math.max(0,dot(n,half))**(2+24*(1-rough));return base.map(v=>sat(v*diff*ao+spec));};
 for(let row=0;row<2;row++){
  const kind=row?"leaf_litter":"root_fan",span=row?.50:1.05;
  let prior=null;
  for(let col=0;col<2;col++){
   const raw=col?livingGroundMesh(kind,seed,0):null,m=raw?{...raw,...buildRefinedTangents(raw)}:refinedTangentMesh(kind,seed,0);
   const depth=new Float64Array(size*size),rgb=new Uint8Array(size*size*3);
   for(let j=0;j<size*size;j++){const x=j%size,y=Math.floor(j/size),grain=.035+.008*Math.sin(x*1.41+y*.93);rgb.set([grain*1.2,grain,grain*.78].map(v=>Math.round(srgb(v)*255)),j*3);}
   for(let i=0;i<m.indices.length;i+=3){
    const ids=m.indices.slice(i,i+3),p=ids.map(k=>m.positions.slice(3*k,3*k+3));
    const [A,B,C]=p.map(v=>[(v[0]/span+.5)*size,(v[2]/span+.5)*size,v[1]]);
    const den=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1]);if(Math.abs(den)<1e-10)continue;
    for(let y=Math.max(0,Math.floor(Math.min(A[1],B[1],C[1])));y<Math.min(size,Math.ceil(Math.max(A[1],B[1],C[1])));y++)for(let x=Math.max(0,Math.floor(Math.min(A[0],B[0],C[0])));x<Math.min(size,Math.ceil(Math.max(A[0],B[0],C[0])));x++){
     const a=((B[1]-C[1])*(x+.5-C[0])+(C[0]-B[0])*(y+.5-C[1]))/den,b=((C[1]-A[1])*(x+.5-C[0])+(A[0]-C[0])*(y+.5-C[1]))/den,c=1-a-b;
     if(Math.min(a,b,c)<0)continue;
     const j=y*size+x,z=a*A[2]+b*B[2]+c*C[2];if(z<=depth[j])continue;depth[j]=z;
     const interp=(ar,stride,k)=>a*ar[ids[0]*stride+k]+b*ar[ids[1]*stride+k]+c*ar[ids[2]*stride+k];
     let n=unit([0,1,2].map(k=>interp(m.normals,3,k))),base=[0,1,2].map(k=>interp(m.colors,3,k)),ao=1,rough=row?.88:(i<m.sideIndices.length?.86:.9);
     {
      const mat=materials[row?2:(i<m.sideIndices.length||col?0:1)],u=interp(m.uv,2,0),v=interp(m.uv,2,1);
      const t0=[0,1,2].map(k=>interp(m.tangents,4,k)),t=unit(t0.map((x,k)=>x-dot(t0,n)*n[k])),sgn=interp(m.tangents,4,3)<0?-1:1,b=cross(n,t).map(x=>x*sgn);
      const q=unit(sample(mat,mat.normal,u,v).map(x=>2*x-1));
      n=unit(n.map((x,k)=>t[k]*q[0]+b[k]*q[1]+x*q[2]));
      base=sample(mat,mat.albedo,u,v);[ao,rough]=sample(mat,mat.orm,u,v);
     }
     rgb.set(shade(base,n,ao,rough).map(v=>Math.round(srgb(v)*255)),j*3);
    }
   }
   let covered=0,delta=0;for(let j=0;j<size*size;j++){
    if(depth[j]>0){covered++;}
    const x=j%size,y=Math.floor(j/size),o=4*((row*size+y)*w+col*size+x);rgba.set([...rgb.slice(j*3,j*3+3),255],o);
   }
   if(col)for(let j=0;j<rgb.length;j++)delta+=Math.abs(rgb[j]-prior[j]);else prior=rgb;
   metrics.push({family:row?"leaf":"root",variant:col?"living":"v10.6",covered,triangles:m.indices.length/3,meanPanelRgbDelta:col?delta/rgb.length:0});
  }
 }
 return {width:w,height:h,rgba,metrics};
}
export function livingGroundBoardSvg(size=160,seed=42){
 const b=renderLivingGroundBoard(size,seed),png=encodeRefinedPng(b.width,b.height,b.rgba,true),uri="data:image/png;base64,"+bytesToBase64(png),w=b.width+64,h=b.height+90;
 return {svg:`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#23211f"/><g font-family="sans-serif" font-size="12" fill="#f0e9dc"><text x="32" y="18">M3.5 V10.7 | CPU reference, matched light</text><text x="${32+size/2}" y="40" text-anchor="middle">V10.6</text><text x="${32+size*1.5}" y="40" text-anchor="middle">V10.7 living</text><text x="8" y="${52+size/2}" writing-mode="tb">Roots</text><text x="8" y="${52+size*1.5}" writing-mode="tb">Leaves</text><text x="32" y="${h-12}">Flat ground datum; fixed light; not a Godot capture.</text></g><image x="32" y="48" width="${b.width}" height="${b.height}" xlink:href="${uri}"/></svg>\n`,metrics:b.metrics,png};
}

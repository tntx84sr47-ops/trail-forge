// V10.5b matched CPU raster study: UV-ready mesh, albedo-only, full PBR.
// Top-view fixed light, no native importer, texture mips or dynamic shadows.
import {prepareRefinedGround} from "./m35-refined-surface.mjs";
import {detailTangents} from "./m35-textured-detail-gltf.mjs";
import {DETAIL_MATERIALS,bakeDetailMaterial} from "./m35-detail-materials.mjs";
const sat=x=>Math.max(0,Math.min(1,x)),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a);return l>1e-10?a.map(v=>v/l):[0,1,0];};
const lin=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
function read(m,key,u,v){
 const n=m.size,wrap=i=>m.kind==="bark"?(i%n+n)%n:Math.max(0,Math.min(n-1,i)),x=u*n-.5,y=v*n-.5,ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,out=[0,0,0];
 for(let j=0;j<2;j++)for(let i=0;i<2;i++){const o=(wrap(iy+j)*n+wrap(ix+i))*4,w=(i?fx:1-fx)*(j?fy:1-fy);for(let c=0;c<3;c++){let a=m[key][o+c]/255;out[c]+=w*(key==="albedo"?lin(a):a);}}
 return out;
}
export function renderTexturedDetailBoard(size=192,seed=42){
 if(!Number.isInteger(size)||size<64||size>256)throw Error("invalid panel size");
 const maps=DETAIL_MATERIALS.map(k=>bakeDetailMaterial(k,128,seed)),width=size*3,height=size*2,rgb=new Uint8Array(width*height*4),metrics=[];
 const L=unit([-.52,.66,-.48]),V=[0,1,0],H=unit(L.map((x,i)=>x+V[i])),F=.04+.96*(1-sat(dot(V,H)))**5;
 function light(base,N,rough,ao){const nl=sat(dot(N,L)),nv=sat(dot(N,V)),nh=sat(dot(N,H)),a2=Math.max(.045,rough)**4,den=nh*nh*(a2-1)+1,D=a2/(Math.PI*den*den),g=n=>2*n/(n+Math.sqrt(a2+(1-a2)*n*n)+1e-8),spec=D*g(nl)*g(nv)*F/(4*Math.max(1e-6,nl*nv));return base.map(v=>.25*ao*v+2.7*nl*((1-F)*v/Math.PI+spec));}
 for(let row=0;row<2;row++){
  const kind=row?"leaf_litter":"root_fan",span=row?.48:1.05,m=prepareRefinedGround(kind,seed,0),t=detailTangents(m).tangents,depth=new Float64Array(size*size),values=new Array(size*size);
  for(const [indices,mat] of [[m.sideIndices,row?2:0],[m.capIndices,1]])for(let i=0;i<indices.length;i+=3){
   const ids=indices.slice(i,i+3),[A,B,C]=ids.map(j=>[(m.positions[j*3]/span+.5)*size,(m.positions[j*3+2]/span+.5)*size,m.positions[j*3+1]]),den=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1]);if(Math.abs(den)<1e-10)continue;
   for(let y=Math.max(0,Math.floor(Math.min(A[1],B[1],C[1])));y<Math.min(size,Math.ceil(Math.max(A[1],B[1],C[1])));y++)for(let x=Math.max(0,Math.floor(Math.min(A[0],B[0],C[0])));x<Math.min(size,Math.ceil(Math.max(A[0],B[0],C[0])));x++){
    const a=((B[1]-C[1])*(x+.5-C[0])+(C[0]-B[0])*(y+.5-C[1]))/den,b=((C[1]-A[1])*(x+.5-C[0])+(A[0]-C[0])*(y+.5-C[1]))/den,c=1-a-b;if(Math.min(a,b,c)<0)continue;
    const j=y*size+x,h=a*A[2]+b*B[2]+c*C[2];if(h<=depth[j])continue;depth[j]=h;
    const mix=(arr,n,k)=>a*arr[ids[0]*n+k]+b*arr[ids[1]*n+k]+c*arr[ids[2]*n+k];
    let N=unit([0,1,2].map(k=>mix(m.normals,3,k))),T=[0,1,2].map(k=>mix(t,4,k)),d=dot(N,T);T=unit(T.map((v,k)=>v-d*N[k]));
    const handed=mix(t,4,3)<0?-1:1,uv=[mix(m.uv,2,0),mix(m.uv,2,1)],map=maps[mat],base=read(map,"albedo",...uv),orm=read(map,"orm",...uv),q=read(map,"normal",...uv).map(v=>2*v-1);
    const Bn=cross(N,T).map(v=>v*handed),perturbed=unit(N.map((v,k)=>q[0]*T[k]+q[1]*Bn[k]+q[2]*v));
    values[j]=[light([0,1,2].map(k=>mix(m.colors,3,k)),N,[.86,.9,.88][mat],1),light(base,N,[.86,.9,.88][mat],1),light(base,perturbed,orm[1],orm[0])];
   }
  }
  let pixels=0,delta=0;for(let y=0;y<size;y++)for(let x=0;x<size;x++){const j=y*size+x,p=values[j];if(p){pixels++;delta+=p[1].reduce((s,v,k)=>s+Math.abs(v-p[2][k]),0)/3;}
   for(let col=0;col<3;col++){const o=4*((row*size+y)*width+col*size+x),v=p?p[col]:[.075,.065,.048];for(let k=0;k<3;k++)rgb[o+k]=Math.round(255*sat(srgb(sat(v[k]))));rgb[o+3]=255;}
  }
  metrics.push({kind,coveredPixels:pixels,meanLinearDeltaFullVsAlbedo:delta/pixels});
 }
 return {width,height,rgb,metrics};
}

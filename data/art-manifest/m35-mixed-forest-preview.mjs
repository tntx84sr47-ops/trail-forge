// V10.17-ART perspective CPU comparison: flat synthetic terrain and actual meshes.
// Alpha-tested projected shadows on ground only; no native renderer.
import {layeredTree,crownAtlas} from "./m35-layered-crowns.mjs";
import {deadwoodMesh} from "./m35-deadwood.mjs";
import {globalPlant} from "./m35-global-flora.mjs";
import {buildMixedForest,FOREST_CAMERA} from "./m35-mixed-forest.mjs";
import {bakeSpeciesBark} from "./m35-species-bark.mjs";
import {encodeRefinedPng,bytesToBase64} from "./m35-refined-textured-gltf.mjs";
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(v=>v/Math.hypot(...a)),sat=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t,lin=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
function tex(m,arr,u,v,wrap=false){const s=m.size,coord=x=>wrap?((x%s)+s)%s:Math.max(0,Math.min(s-1,x));return arr.subarray(4*(coord(Math.floor(v*s))*s+coord(Math.floor(u*s))),4*(coord(Math.floor(v*s))*s+coord(Math.floor(u*s)))+4);}
export function mixedForestBoard(w=352,h=216,seed=42){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<96||h<64||w>512||h>320)throw Error("invalid dimensions");
 const width=w,height=h*2,rgba=new Uint8Array(width*height*4),metrics=[],eye=FOREST_CAMERA.eye,forward=unit(sub(FOREST_CAMERA.target,eye)),right=unit(cross([0,1,0],forward)),up=cross(forward,right),focal=w*.82,L=unit([-.53,.74,-.41]),fog=[.36,.46,.40];
 const atlases=Object.fromEntries(["oak","birch","spruce"].map(k=>[k,crownAtlas(k,128,seed)])),bark=Object.fromEntries(["oak","birch","spruce","deadwood"].map(k=>[k,bakeSpeciesBark(k,128,seed)]));
 const project=p=>{const q=sub(p,eye),d=dot(q,forward);return [w*.5+focal*dot(q,right)/d,h*.5-focal*dot(q,up)/d,d];};
 function raster(p,fn){const [A,B,C]=p.map(project);if([A,B,C].some(v=>v[2]<=.1))return;const den=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1]);if(Math.abs(den)<1e-9)return;
  for(let y=Math.max(0,Math.floor(Math.min(A[1],B[1],C[1])));y<Math.min(h,Math.ceil(Math.max(A[1],B[1],C[1])));y++)for(let x=Math.max(0,Math.floor(Math.min(A[0],B[0],C[0])));x<Math.min(w,Math.ceil(Math.max(A[0],B[0],C[0])));x++){const a=((B[1]-C[1])*(x+.5-C[0])+(C[0]-B[0])*(y+.5-C[1]))/den,b=((C[1]-A[1])*(x+.5-C[0])+(A[0]-C[0])*(y+.5-C[1]))/den,c=1-a-b;if(Math.min(a,b,c)<0)continue;const v=[a/A[2],b/B[2],c/C[2]],s=v.reduce((p,q)=>p+q,0);fn(y*w+x,1/s,v.map(x=>x/s));}
 }
 for(const [row,mode] of ["uniform","mixed"].entries()){
  const scene=buildMixedForest(seed,mode),depth=new Float64Array(w*h).fill(Infinity),rgb=new Float64Array(w*h*3),ground=new Uint8Array(w*h),shadow=new Uint8Array(w*h),visible=new Uint8Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const j=y*w+x,ray=forward.map((v,k)=>v+right[k]*(x+.5-w*.5)/focal-up[k]*(y+.5-h*.5)/focal),t=-eye[1]/ray[1];
   if(t>0){const p=eye.map((v,k)=>v+t*ray[k]);depth[j]=t;ground[j]=1;const trail=sat((1.8-Math.abs(p[0]-.45*Math.sin(p[2]*.21)))/.9),g=.85+.10*Math.sin(p[0]*7+Math.sin(p[2]*9))+.07*Math.cos(p[2]*5+p[0]*3),f=1-Math.exp(-t*.023);rgb.set([.095,.115,.055].map((v,k)=>mix(mix(v,[.24,.18,.105][k],trail)*g,fog[k],f)),3*j);
   }else{const q=sat((h*.5-y)/(h*.5));rgb.set(fog.map((v,k)=>mix(v,[.49,.65,.70][k],q*.8)),3*j);}
  }
  const meshes=scene.objects.map(o=>{const m=o.family==="tree"?layeredTree(o.kind,o.meshSeed,o.lod):o.family==="deadwood"?deadwoodMesh(o.kind,o.meshSeed,o.lod):globalPlant(o.kind,o.meshSeed,o.lod),p=[],c=Math.cos(o.yaw),s=Math.sin(o.yaw),lift=o.kind==="fallen_log"?-m.bounds.min[1]*o.scale:0;
   for(let i=0;i<m.positions.length;i+=3){const [x,y,z]=m.positions.slice(i,i+3);p.push([o.x+o.scale*(c*x-s*z),y*o.scale+lift,o.z+o.scale*(s*x+c*z)]);}return {o,m,p};});
  const uv=(m,ix,b)=>[0,1].map(k=>ix.reduce((v,i,j)=>v+b[j]*m.uv[i*2+k],0));
  function leafSample(o,m,ix,b){if(o.family!=="tree"||ix[0]<m.woodVertexCount)return null;const a=atlases[o.kind];return tex(a,a.rgba,...uv(m,ix,b));}
  for(const {o,m,p} of meshes)for(let i=0;i<m.indices.length;i+=3){const ix=m.indices.slice(i,i+3),q=ix.map(k=>p[k]);raster(q.map(v=>[v[0]-L[0]*v[1]/L[1],0,v[2]-L[2]*v[1]/L[1]]),(j,d,b)=>{if(!ground[j])return;const a=leafSample(o,m,ix,b);if(!a||a[3]>=128)shadow[j]=1;});}
  for(let j=0;j<shadow.length;j++)if(shadow[j])for(let k=0;k<3;k++)rgb[j*3+k]*=.63;
  for(const {o,m,p} of meshes)for(let i=0;i<m.indices.length;i+=3){
   const ix=m.indices.slice(i,i+3),q=ix.map(k=>p[k]),n=unit(cross(sub(q[1],q[0]),sub(q[2],q[0]))),gain=.35+.75*Math.abs(dot(n,L));
   raster(q,(j,d,b)=>{if(d>=depth[j])return;const a=leafSample(o,m,ix,b);if(a&&a[3]<128)return;depth[j]=d;visible[j]=o.family==="tree"?1:o.family==="deadwood"?2:3;
    let base=[0,1,2].map(k=>ix.reduce((v,id,l)=>v+b[l]*m.colors[id*3+k],0));
    if(a)base=base.map((v,k)=>v*lin(a[k]/255));
    else if(o.family==="tree"||o.family==="deadwood"&&i<m.barkIndices.length){const t=bark[o.family==="tree"?o.kind:"deadwood"],[u,v]=uv(m,ix,b),a=tex(t,t.albedo,u,v*4,true);base=base.map((x,k)=>.15*x+.85*lin(a[k]/255));}
    const f=1-Math.exp(-d*.023);rgb.set(base.map((v,k)=>mix(sat(v*gain),fog[k],f)),3*j);
   });
  }
  const counts=[0,0,0,0];for(let j=0;j<w*h;j++){counts[visible[j]]++;const o=4*(row*w*h+j);for(let k=0;k<3;k++)rgba[o+k]=Math.round(sat(srgb(sat(rgb[j*3+k])))*255);rgba[o+3]=255;}
  metrics.push({mode,objects:scene.objects.length,triangles:scene.triangles,treePixels:counts[1],deadwoodPixels:counts[2],understoryPixels:counts[3],shadowPixels:shadow.reduce((s,v)=>s+v,0)});
 }
 const uri="data:image/png;base64,"+bytesToBase64(encodeRefinedPng(width,height,rgba,true)),W=w+24,H=2*h+94;
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}"><defs><clipPath id="a"><rect x="12" y="42" width="${w}" height="${h}"/></clipPath><clipPath id="b"><rect x="12" y="${h+62}" width="${w}" height="${h}"/></clipPath></defs><rect width="100%" height="100%" fill="#242821"/><g fill="#eee9df" font-family="sans-serif" font-size="11"><text x="12" y="17">M3.5 V10.17-ART | eye-level forest study</text><text x="12" y="35">Uniform tree scale, no understory</text><text x="12" y="${h+55}">Mixed scale, deadwood and understory</text><text x="12" y="${H-10}">Same 1.68m eye, light, terrain. CPU only; not game capture.</text></g><image x="12" y="42" width="${w}" height="${height}" clip-path="url(#a)" xlink:href="${uri}"/><image x="12" y="62" width="${w}" height="${height}" clip-path="url(#b)" xlink:href="${uri}"/></svg>\n`;
 return {svg,metrics};
}

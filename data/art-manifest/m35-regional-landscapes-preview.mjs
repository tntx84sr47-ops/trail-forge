// V10.19-ART actual CPU regional perspective board. No runtime dependencies.
import {REGIONS,REGION_STYLE,buildRegion,regionMesh,regionHeight,regionNormal,regionRay,regionFloor} from "./m35-regional-landscapes.mjs";
import {crownAtlas} from "./m35-layered-crowns.mjs";
import {bakeWorldSurface,WORLD_SURFACES} from "./m35-world-pbr.mjs";
import {makeSurfaceSampler,worldMaterial} from "./m35-world-sampling.mjs";
import {bakeSpeciesBark} from "./m35-species-bark.mjs";
import {encodeRefinedPng,bytesToBase64} from "./m35-refined-textured-gltf.mjs";
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a);return l>1e-12?a.map(v=>v/l):[0,1,0];},sat=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t,lin=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
function tex(m,arr,u,v,wrap=false){const s=m.size,coord=x=>wrap?((x%s)+s)%s:Math.max(0,Math.min(s-1,x)),i=4*(coord(Math.floor(v*s))*s+coord(Math.floor(u*s)));return arr.subarray(i,i+4);}
export function regionalBoard(w=320,h=192,seed=42,layout="standard"){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<96||h<64||w>448||h>280||!["standard","foreground"].includes(layout))throw Error("invalid dimensions");
 const width=w*2,height=h*2,rgba=new Uint8Array(width*height*4),metrics=[],eye=[0,1.68,0],forward=unit([0,.02,1]),right=unit(cross([0,1,0],forward)),up=cross(forward,right),focal=w*.73;
 const soils=Object.fromEntries([...new Set(REGIONS.flatMap(id=>[REGION_STYLE[id].ground,REGION_STYLE[id].trail]))].map(k=>[k,makeSurfaceSampler(bakeWorldSurface(k,128,0,seed),WORLD_SURFACES[k].meters)]));
 const bark=Object.fromEntries(["oak","birch","spruce","acacia","deadwood"].map(k=>[k,bakeSpeciesBark(k,128,seed)]));
 const project=p=>{const q=sub(p,eye),d=dot(q,forward);return [w*.5+focal*dot(q,right)/d,h*.5-focal*dot(q,up)/d,d];};
 function raster(p,fn){const [A,B,C]=p.map(project);if([A,B,C].some(v=>v[2]<=.1))return;const den=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1]);if(Math.abs(den)<1e-9)return;
  for(let y=Math.max(0,Math.floor(Math.min(A[1],B[1],C[1])));y<Math.min(h,Math.ceil(Math.max(A[1],B[1],C[1])));y++)for(let x=Math.max(0,Math.floor(Math.min(A[0],B[0],C[0])));x<Math.min(w,Math.ceil(Math.max(A[0],B[0],C[0])));x++){const a=((B[1]-C[1])*(x+.5-C[0])+(C[0]-B[0])*(y+.5-C[1]))/den,b=((C[1]-A[1])*(x+.5-C[0])+(A[0]-C[0])*(y+.5-C[1]))/den,c=1-a-b;if(Math.min(a,b,c)<0)continue;const v=[a/A[2],b/B[2],c/C[2]],s=v.reduce((p,q)=>p+q,0);fn(y*w+x,1/s,v.map(x=>x/s));}}
 for(const [row,id] of REGIONS.entries()){
  const p=REGION_STYLE[id],L=unit(p.light),scene=buildRegion(id,seed,43000,layout),atlases=Object.fromEntries([...new Set(p.trees)].map(k=>[k,crownAtlas(k,128,seed,p.season)])),depth=new Float64Array(w*h).fill(Infinity),rgb=new Float64Array(w*h*3),ground=new Uint8Array(w*h),shadow=new Uint8Array(w*h),visible=new Uint8Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const j=y*w+x,ray=forward.map((v,k)=>v+right[k]*(x+.5-w*.5)/focal-up[k]*(y+.5-h*.5)/focal),hit=regionRay(id,eye,ray);
   if(hit&&hit.t>0){const {t,p:q}=hit;depth[j]=t;ground[j]=1;const n=regionNormal(id,q[0],q[2]),f=regionFloor(id,q[0],q[2]),foot=Math.max(.008,t/focal),a=worldMaterial(soils[p.ground],q[0],q[2],foot,seed,"multiscale-aa"),b=worldMaterial(soils[p.trail],q[0],q[2],foot,seed,"multiscale-aa"),micro=unit([mix(a.normal[0],b.normal[0],f.trail)+n[0],mix(a.normal[2],b.normal[2],f.trail)*n[1],mix(a.normal[1],b.normal[1],f.trail)+n[2]]),gain=.32*mix(a.ao,b.ao,f.trail)+.94*Math.max(0,dot(micro,L)),fog=1-Math.exp(-t*p.fogRate);
    const fine=.83+.17*Math.sin(q[0]*24+Math.cos(q[2]*19))*Math.sin(q[2]*21),fade=Math.max(0,1-foot*4);rgb.set([0,1,2].map(k=>mix(sat(mix(mix(a.base[k]*p.groundTint[k],b.base[k]*1.2,f.trail),p.cover[k]*(1+(fine-1)*fade),f.cover)*gain),p.fog[k],fog)),3*j);
   }else{const q=sat((h*.5-y)/(h*.5));let c=p.fog.map((v,k)=>mix(v,p.sky[k],.24+.76*q));
    // Authored distant scenic silhouette only: no traversable mesh, collision or shadow contribution.
    if(layout==="foreground"){const a=Math.atan2(ray[0],ray[2]),e=Math.atan2(ray[1],Math.hypot(ray[0],ray[2])),scale=id==="boreal"?.083:id==="savanna"?.045:id==="tropical"?.060:.055,ridge=scale*(1+.40*Math.sin(5*a+1.8)+.22*Math.sin(11*a-.7)+.10*Math.cos(23*a));const back= ridge*1.48+.008,near=ridge*.78+.004;if(e<back)c=c.map((v,k)=>mix(v,p.fog[k]*.85,.60));if(e<near)c=c.map((v,k)=>mix(v,p.fog[k]*.61,.68));}
    rgb.set(c,3*j);}
  }
  const meshes=scene.objects.map(o=>{const m=regionMesh(o),points=[],c=Math.cos(o.yaw),s=Math.sin(o.yaw),lift=o.kind==="fallen_log"?-m.bounds.min[1]*o.scale:0;
   for(let i=0;i<m.positions.length;i+=3){const [x,y,z]=m.positions.slice(i,i+3);points.push([o.x+o.scale*(c*x-s*z),y*o.scale+lift+regionHeight(id,o.x,o.z),o.z+o.scale*(s*x+c*z)]);}
   const projected=points.map(v=>{const g=regionHeight(id,v[0],v[2]);if(v[1]<=g)return [v[0],g,v[2]];return regionRay(id,v,L.map(x=>-x),100)?.p||null;});return {o,m,points,projected};});
  const uv=(m,ix,b)=>[0,1].map(k=>ix.reduce((v,i,j)=>v+b[j]*m.uv[i*2+k],0));
  function leaf(o,m,ix,b){if(o.family!=="tree"||ix[0]<m.woodVertexCount)return null;const a=atlases[o.kind];return tex(a,a.rgba,...uv(m,ix,b));}
  for(const {o,m,projected} of meshes)for(let i=0;i<m.indices.length;i+=3){const ix=m.indices.slice(i,i+3),q=ix.map(k=>projected[k]);if(q.some(v=>!v))continue;raster(q,(j,d,b)=>{if(!ground[j])return;const a=leaf(o,m,ix,b);if(!a||a[3]>=128)shadow[j]=1;});}
  for(let j=0;j<shadow.length;j++)if(ground[j]){let n=0,total=0,x=j%w,y=Math.floor(j/w);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx>=0&&xx<w&&yy>=0&&yy<h){n+=shadow[yy*w+xx];total++;}}for(let k=0;k<3;k++)rgb[j*3+k]*=1-(id==="savanna"?.50:.57)*n/total;}
  const families=["tree","understory","rock","deadwood"];
  for(const {o,m,points} of meshes)for(let i=0;i<m.indices.length;i+=3){const ix=m.indices.slice(i,i+3),q=ix.map(k=>points[k]),n=unit(cross(sub(q[1],q[0]),sub(q[2],q[0]))),gain=.28+.85*Math.abs(dot(n,L));
   raster(q,(j,d,b)=>{if(d>=depth[j])return;const a=leaf(o,m,ix,b);if(a&&a[3]<128)return;depth[j]=d;visible[j]=families.indexOf(o.family)+1;let base=[0,1,2].map(k=>ix.reduce((v,k0,l)=>v+b[l]*m.colors[k0*3+k],0));
    if(a)base=base.map((v,k)=>v*lin(a[k]/255));else if(o.family==="tree"||o.family==="deadwood"&&i<m.barkIndices.length){const t=bark[o.family==="tree"?o.kind:"deadwood"],[u,v]=uv(m,ix,b),a=tex(t,t.albedo,u,v*4,true);base=base.map((x,k)=>.15*x+.85*lin(a[k]/255));}
    if(o.family==="understory"&&id==="savanna")base=base.map((v,k)=>v*[1.36,1.1,.67][k]);
    const fog=1-Math.exp(-d*p.fogRate);rgb.set(base.map((v,k)=>mix(sat(v*gain),p.fog[k],fog)),3*j);
   });
  }
  const counts=[0,0,0,0,0];for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=y*w+x,o=4*((Math.floor(row/2)*h+y)*width+(row%2)*w+x);counts[visible[j]]++;for(let k=0;k<3;k++)rgba[o+k]=Math.round(sat(srgb(sat(rgb[j*3+k])))*255);rgba[o+3]=255;}
  metrics.push({id,objects:scene.objects.length,triangles:scene.triangles,counts:scene.counts,visiblePixels:Object.fromEntries(families.map((k,i)=>[k,counts[i+1]])),groundRays:ground.reduce((s,v)=>s+v,0),shadowPixels:shadow.reduce((s,v)=>s+v,0)});
 }
 const uri="data:image/png;base64,"+bytesToBase64(encodeRefinedPng(width,height,rgba,true)),W=width+24,H=height+94;
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><clipPath id="a"><rect x="12" y="42" width="${width}" height="${h}"/></clipPath><clipPath id="b"><rect x="12" y="${h+62}" width="${width}" height="${h}"/></clipPath></defs><rect width="100%" height="100%" fill="#232821"/><g fill="#eee9df" font-family="sans-serif" font-size="12"><text x="12" y="17">M3.5 V10.19-ART | worldwide landscape studies</text>${["Tropical forest","Boreal forest","Savanna","Temperate autumn"].map((v,i)=>`<text x="${12+(i%2+.5)*w}" y="${Math.floor(i/2)*(h+20)+35}" text-anchor="middle">${v}</text>`).join("")}<text x="12" y="${H-10}" font-size="10">Same eye/lens. ${layout==="foreground"?"Foreground layout + painted distant ridges.":"Standard regional layout."} CPU only.</text></g><image x="12" y="42" width="${width}" height="${height}" clip-path="url(#a)" xlink:href="${uri}"/><image x="12" y="62" width="${width}" height="${height}" clip-path="url(#b)" xlink:href="${uri}"/></svg>\n`;
 return {svg,metrics};
}

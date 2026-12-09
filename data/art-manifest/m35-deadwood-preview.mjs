// V10.17-ART deadwood close-up with actual geometry and bark albedo.
import {DEADWOOD_FORMS,deadwoodMesh} from "./m35-deadwood.mjs";
import {bakeSpeciesBark} from "./m35-species-bark.mjs";
import {encodeRefinedPng,bytesToBase64} from "./m35-refined-textured-gltf.mjs";
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,i)=>v-b[i]),unit=a=>a.map(v=>v/Math.hypot(...a)),sat=x=>Math.max(0,Math.min(1,x)),srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
export function deadwoodBoard(size=224,seed=42){
 if(!Number.isInteger(size)||size<64||size>256)throw Error("invalid flora board");
 const ids=[...DEADWOOD_FORMS.map(k=>k+":near"),...DEADWOOD_FORMS.map(k=>k+":low")],w=size*3,h=size*2,rgba=new Uint8Array(w*h*4),metrics=[];
 for(const [i,id] of ids.entries()){
  const [kind,variant]=id.split(":"),regional=false,scene={palette:[.10,.115,.075],objects:[{kind,meshSeed:seed,lod:variant==="low"?1:0,x:0,z:0,scale:1,yaw:.35}]};
  const span=kind==="hollow_stump"?1.8:6.3,eye=unit([.75,.63,1]),right=unit(cross([0,1,0],eye)),up=cross(eye,right),light=unit([-.55,.8,.28]),center=[0,kind==="snag"?2.25:kind==="hollow_stump"?.28:.42,0];
  const project=p=>{const q=sub(p,center);return [size*.5+dot(q,right)*size/span,size*.50-dot(q,up)*size/span,dot(q,eye)];};
  const depth=new Float64Array(size*size).fill(-Infinity),rgb=new Float64Array(size*size*3),shadow=new Uint8Array(size*size),ground=new Uint8Array(size*size),visible=new Uint8Array(size*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const u=(x+.5-size*.5)*span/size,v=-(y+.5-size*.5)*span/size,p=center.map((c,k)=>c+u*right[k]+v*up[k]),t=-p[1]/eye[1],q=p.map((v,k)=>v+t*eye[k]),j=y*size+x;
   if(regional&&(Math.abs(q[0])>3.1||Math.abs(q[2])>2.4)){rgb.set([.025,.029,.024],j*3);continue;}
   const g=.87+.12*Math.sin(q[0]*1.9+Math.cos(q[2]*1.3))*.5+.09*Math.sin(q[2]*.9);rgb.set(scene.palette.map(v=>v*g),j*3);depth[j]=dot(sub(q,center),eye);ground[j]=1;
  }
  function raster(p,fn){const [a,b,c]=p.map(project),den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<1e-10)return;
   for(let y=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));y<Math.min(size,Math.ceil(Math.max(a[1],b[1],c[1])));y++)for(let x=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));x<Math.min(size,Math.ceil(Math.max(a[0],b[0],c[0])));x++){
    const u=((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/den,v=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/den,t=1-u-v;if(Math.min(u,v,t)<0)continue;fn(y*size+x,a[2]*u+b[2]*v+c[2]*t,[u,v,t]);
   }}
  const meshes=scene.objects.map(o=>{const m=deadwoodMesh(o.kind,o.meshSeed,o.lod),c=Math.cos(o.yaw),s=Math.sin(o.yaw),p=[];
   for(let i=0;i<m.positions.length;i+=3){const [x,y,z]=m.positions.slice(i,i+3);p.push([o.x+o.scale*(c*x-s*z),y*o.scale+(o.kind==="fallen_log"?-m.bounds.min[1]:0),o.z+o.scale*(s*x+c*z)]);}return {m,p};});
  for(const {m,p} of meshes)for(let k=0;k<m.indices.length;k+=3){const q=m.indices.slice(k,k+3).map(i=>p[i]);raster(q.map(v=>[v[0]-light[0]*v[1]/light[1],0,v[2]-light[2]*v[1]/light[1]]),j=>shadow[j]=1);}
  for(let j=0;j<shadow.length;j++)if(shadow[j]&&ground[j])for(let k=0;k<3;k++)rgb[j*3+k]*=.60;
  const bark=bakeSpeciesBark("deadwood",128,seed),lin=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
  for(const {m,p} of meshes)for(let k=0;k<m.indices.length;k+=3){const ix=m.indices.slice(k,k+3),q=ix.map(i=>p[i]),n=unit(cross(sub(q[1],q[0]),sub(q[2],q[0]))),nl=Math.abs(dot(n,light)),gain=.38+.72*nl;
   raster(q,(j,d,b)=>{if(d<=depth[j])return;depth[j]=d;visible[j]=1;const u=ix.reduce((s,id,l)=>s+b[l]*m.uv[id*2],0),v=ix.reduce((s,id,l)=>s+b[l]*m.uv[id*2+1],0),x=((Math.floor(u*128)%128)+128)%128,y=((Math.floor(v*384)%128)+128)%128,t=4*(y*128+x);for(let c=0;c<3;c++){let base=ix.reduce((v,k,l)=>v+b[l]*m.colors[k*3+c],0);if(k<m.barkIndices.length)base=lin(bark.albedo[t+c]/255);rgb[j*3+c]=sat(base*gain);}});}
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){const j=y*size+x,o=4*((Math.floor(i/3)*size+y)*w+(i%3)*size+x);for(let k=0;k<3;k++)rgba[o+k]=Math.round(sat(srgb(rgb[j*3+k]))*255);rgba[o+3]=255;}
  metrics.push({id,objects:meshes.length,triangles:meshes.reduce((s,x)=>s+x.m.indices.length/3,0),visiblePixels:visible.reduce((s,v)=>s+v,0)});
 }
 const uri="data:image/png;base64,"+bytesToBase64(encodeRefinedPng(w,h,rgba,true)),width=w+24,height=h+94;
 const labels=ids.map((v,i)=>`<text x="${12+(i%3+.5)*size}" y="${Math.floor(i/3)*size+35}" text-anchor="middle">${v.replaceAll("_"," ")}</text>`).join("");
 // Separate rows in the final image via two clipped copies, so headings never cover models.
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><clipPath id="a"><rect x="12" y="42" width="${w}" height="${size}"/></clipPath><clipPath id="b"><rect x="12" y="${size+62}" width="${w}" height="${size}"/></clipPath></defs><rect width="100%" height="100%" fill="#222821"/><g fill="#eee9df" font-family="sans-serif" font-size="12"><text x="12" y="17" font-size="14">M3.5 V10.17-ART | deadwood near and low</text>${labels.replaceAll('y="'+(size+35)+'"','y="'+(size+55)+'"')}<text x="12" y="${height-10}">Matched camera within each form, bark albedo, CPU only.</text></g><image x="12" y="42" width="${w}" height="${h}" clip-path="url(#a)" xlink:href="${uri}"/><image x="12" y="62" width="${w}" height="${h}" clip-path="url(#b)" xlink:href="${uri}"/></svg>\n`;
 return {svg,metrics};
}

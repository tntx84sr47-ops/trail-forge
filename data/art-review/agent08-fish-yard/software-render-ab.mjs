import fs from 'node:fs';
function decode(s){const abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";const a=[];for(let i=0;i<s.length;i+=4){const n=(abc.indexOf(s[i])<<18)|(abc.indexOf(s[i+1])<<12)|((abc.indexOf(s[i+2])&63)<<6)|(abc.indexOf(s[i+3])&63);a.push((n>>16)&255);if(s[i+2]!=="=")a.push((n>>8)&255);if(s[i+3]!=="=")a.push(n&255);}return Uint8Array.from(a);}
function b64(raw){const abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";let out="";for(let i=0;i<raw.length;i+=3){const a=raw[i],b=raw[i+1]??0,c=raw[i+2]??0,n=(a<<16)|(b<<8)|c;out+=abc[(n>>18)&63]+abc[(n>>12)&63]+(i+1<raw.length?abc[(n>>6)&63]:"=")+(i+2<raw.length?abc[n&63]:"=");}return out;}
function png(w,h,pix){
 const be=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];
 function chunk(name,bytes){const p=[...name].map(c=>c.charCodeAt(0)).concat(Array.from(bytes));let crc=0xffffffff;for(const b of p){crc^=b;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return [...be(bytes.length),...p,...be((crc^0xffffffff)>>>0)];}
 let scan=[];for(let y=0;y<h;y++)scan.push(0,...pix.slice(y*w*3,(y+1)*w*3));let a=1,b=0;for(const x of scan){a=(a+x)%65521;b=(b+a)%65521;}let z=[0x78,0x01];for(let off=0;off<scan.length;off+=32000){const n=Math.min(32000,scan.length-off);z.push(off+n===scan.length?1:0,n&255,n>>>8,(~n)&255,((~n)>>>8)&255,...scan.slice(off,off+n));}z.push(...be((b<<16)|a));return Uint8Array.from([137,80,78,71,13,10,26,10,...chunk("IHDR",[...be(w),...be(h),8,2,0,0,0]),...chunk("IDAT",z),...chunk("IEND",[])]);
}
function load(g){
 const buf=decode(g.buffers[0].uri.split(",")[1]),dv=new DataView(buf.buffer);
 const read=(id,i)=>{const a=g.accessors[id],v=g.bufferViews[a.bufferView],n={SCALAR:1,VEC2:2,VEC3:3}[a.type],b=a.componentType===5123?2:4,off=(v.byteOffset??0)+(a.byteOffset??0)+i*n*b;return Array.from({length:n},(_,j)=>b===2?dv.getUint16(off+j*b,true):dv.getFloat32(off+j*b,true));};
 const imgs=(g.images??[]).map(im=>{const d=decode(im.uri.split(",")[1]),v=new DataView(d.buffer),w=v.getUint32(16),h=v.getUint32(20);let p=8,idat=[];while(p<d.length){const n=v.getUint32(p),tag=String.fromCharCode(...d.slice(p+4,p+8));if(tag==="IDAT")idat.push(...d.slice(p+8,p+8+n));p+=12+n;}if(idat[2]!==1)throw Error("unsupported PNG");const len=idat[3]+256*idat[4],raw=idat.slice(7,7+len);if(len!==h*(w*3+1))throw Error("PNG size");return {w,h,raw};});
 const tex=(id,u,v)=>{if(id===undefined)return [1,1,1];const im=imgs[g.textures[id].source],x=Math.floor((u-Math.floor(u))*im.w),y=Math.floor((v-Math.floor(v))*im.h),i=y*(im.w*3+1)+1+x*3;return im.raw.slice(i,i+3).map(x=>x/255);};
 const tris=[];for(const m of g.meshes)for(const p of m.primitives){const mat=g.materials[p.material].pbrMetallicRoughness,pos=p.attributes.POSITION,norm=p.attributes.NORMAL,uv=p.attributes.TEXCOORD_0,idx=p.indices,count=g.accessors[idx??pos].count;for(let i=0;i<count;i+=3){const verts=[];for(let k=0;k<3;k++){const j=idx===undefined?i+k:read(idx,i+k)[0];verts.push({p:read(pos,j),n:read(norm,j),uv:uv===undefined?[0,0]:read(uv,j)});}tris.push({verts,mat,id:m.name});}}
 return {tris,tex};
}
function render(asset,view,w=480,h=300){
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.hypot(...a)),mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
 const eye=view.eye,F=unit(sub(view.target,eye)),R=unit(cross(F,[0,1,0])),U=cross(R,F),sun=unit([-0.6,.85,-.45]),near=.12,f=h/2/Math.tan(55*Math.PI/360);
 const zbuf=new Float64Array(w*h).fill(Infinity),pix=new Uint8Array(w*h*3),obj=new Uint8Array(w*h),ids=[...new Set(asset.tris.map(t=>t.id))],idMap=new Map(ids.map((x,i)=>[x,i+1]));
 const clamp=x=>Math.min(1,Math.max(0,x)),srgb=x=>Math.round(255*clamp(x)**(1/2.2));
 // Fixed background and flat art-review ground, not world terrain.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const ray=add(F,add(mul(R,(x+.5-w/2)/f),mul(U,(h/2-y-.5)/f)));const i=y*w+x;let c;if(ray[1]<-1e-6){const t=-eye[1]/ray[1];zbuf[i]=t;const p=add(eye,mul(ray,t)),s=.5+.5*Math.sin(p[0]*2.3)*Math.sin(p[2]*1.7);c=[.43+s*.035,.36+s*.027,.25+s*.023];}else{const t=clamp(ray[1]*2.5);c=mix([.65,.72,.77],[.31,.49,.67],t);}for(let j=0;j<3;j++)pix[i*3+j]=srgb(c[j]);}
 // Directional shadow depth map from the actual asset triangles.
 const SW=512,SD=new Float64Array(SW*SW).fill(-Infinity),SX=unit(cross([0,1,0],sun)),SY=cross(sun,SX),extent=31;
 const light=p=>[(dot(p,SX)/extent+.5)*SW,(dot(p,SY)/extent+.5)*SW,dot(p,sun)];
 function raster(a,b,c,W,H,fn){const den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<1e-10)return;const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],c[0]))),y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],c[1])));for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const xx=x+.5,yy=y+.5,l=((b[1]-c[1])*(xx-c[0])+(c[0]-b[0])*(yy-c[1]))/den,m=((c[1]-a[1])*(xx-c[0])+(a[0]-c[0])*(yy-c[1]))/den,n=1-l-m;if(l>=-1e-9&&m>=-1e-9&&n>=-1e-9)fn(y*W+x,l,m,n);}}
 for(const t of asset.tris){const [a,b,c]=t.verts.map(v=>light(v.p));raster(a,b,c,SW,SW,(i,l,m,n)=>{const d=l*a[2]+m*b[2]+n*c[2];if(d>SD[i])SD[i]=d;});}
 function shadow(p){const [x,y,z]=light(p),ix=Math.floor(x),iy=Math.floor(y);if(ix<1||iy<1||ix>=SW-1||iy>=SW-1)return 1;let s=0;for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)s+=SD[(iy+j)*SW+ix+k]>z+.095?0:1;return .30+.70*s/9;}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!Number.isFinite(zbuf[i]))continue;const ray=add(F,add(mul(R,(x+.5-w/2)/f),mul(U,(h/2-y-.5)/f))),s=shadow(add(eye,mul(ray,zbuf[i])));for(let j=0;j<3;j++)pix[i*3+j]=Math.round(pix[i*3+j]*(.72+.28*s));}
 function camera(v){const p=sub(v.p,eye);return {...v,c:[dot(p,R),dot(p,U),dot(p,F)]};}
 function clip(poly){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],ia=a.c[2]>=near,ib=b.c[2]>=near;if(ia)out.push(a);if(ia!==ib){const t=(near-a.c[2])/(b.c[2]-a.c[2]);out.push({p:mix(a.p,b.p,t),n:mix(a.n,b.n,t),uv:mix(a.uv,b.uv,t),c:mix(a.c,b.c,t)});}}return out;}
 let submitted=0,clipped=0;
 for(const t of asset.tris){const vs=t.verts,n0=vs[0].n;if(dot(n0,sub(eye,vs[0].p))<=0)continue;const poly=clip(vs.map(camera));if(poly.length<3)continue;if(poly.length!==3)clipped++;
 for(let k=1;k<poly.length-1;k++){const V=[poly[0],poly[k],poly[k+1]],P=V.map(v=>[w/2+f*v.c[0]/v.c[2],h/2-f*v.c[1]/v.c[2],v.c[2]]);submitted++;raster(...P,w,h,(i,l,m,n)=>{const weights=[l,m,n].map((v,j)=>v/P[j][2]),inv=weights.reduce((s,v)=>s+v,0),d=1/inv;if(d>=zbuf[i])return;const interp=key=>V[0][key].map((_,j)=>weights.reduce((s,v,k)=>s+v*V[k][key][j],0)*d);const p=interp("p"),N=unit(interp("n")),uv=interp("uv"),base=t.mat.baseColorFactor??[1,1,1,1],tx=asset.tex(t.mat.baseColorTexture?.index,...uv),mr=asset.tex(t.mat.metallicRoughnessTexture?.index,...uv),rough=(t.mat.roughnessFactor??1)*mr[1],s=shadow(p),diff=Math.max(0,dot(N,sun)),H=unit(add(sun,unit(sub(eye,p)))),spec=.06*(1-rough)*Math.max(0,dot(N,H))**(4+40*(1-rough))*s,light=.36+.60*diff*s+.10*Math.max(0,N[1]);for(let j=0;j<3;j++)pix[i*3+j]=srgb(base[j]*tx[j]**2.2*light+spec);zbuf[i]=d;obj[i]=idMap.get(t.id);});}}
 const counts={};let covered=0;for(const x of obj)if(x){covered++;const id=ids[x-1];counts[id]=(counts[id]??0)+1;}return {pix,stats:{inputTriangles:asset.tris.length,submitted,clipped,covered,coverage:covered/(w*h),objectPixels:counts}};
}
const read=x=>JSON.parse(fs.readFileSync(new URL(x,import.meta.url),'utf8'));
const scene=read('./scene.json');
for(const [label,name] of [['a','fish-yard-review.gltf'],['b','fish-yard-review-b.gltf']]){const asset=load(read('./'+name));for(const view of scene.views){const r=render(asset,view);fs.writeFileSync(new URL('./'+view.id+'-'+label+'.png',import.meta.url),png(480,300,r.pix));console.log(label,view.id,r.stats);}}

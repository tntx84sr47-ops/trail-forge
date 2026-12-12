// H04 source-space tangent preview only. Not MikkTSpace or posed Blender bake.
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
function build(obj,raw,N=1024){
 const source=JSON.parse(raw),P=source.positions;
 if(source.recipeCommit!=="c627aa4e1985f0dc46a69ebfc733bb2e22e24491"||source.base!=="d26635e9326e3cca30778fd7b9c00062b03cce09"||P.length!==19158||!P.every(v=>v.length===3&&v.every(Number.isFinite)))throw Error("wrong source");
 const uv=[],faces=[];let group="";
 for(const l of obj.split("\n")){if(l.startsWith("g "))group=l.slice(2).trim();else if(l.startsWith("vt "))uv.push(l.slice(3).trim().split(/\s+/).map(Number));else if(group==="body"&&l.startsWith("f ")){const f=l.slice(2).trim().split(/\s+/).map(s=>s.split("/").slice(0,2).map(x=>Number(x)-1));if(f.length!==4||f.some(v=>v[0]<0||v[0]>=13380||v[1]<0||!uv[v[1]]))throw Error("wrong body face");faces.push([f[0],f[1],f[2]],[f[0],f[2],f[3]])}}
 if(faces.length!==26756)throw Error("wrong triangle count");
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,gauss=(x,s)=>Math.exp(-.5*(x/s)**2);
 function hash(x,y,z){let h=(Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,2147483647))>>>0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295}
 function noise(x,y,z){let i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),a=x-i,b=y-j,c=z-k;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);return mix(mix(mix(hash(i,j,k),hash(i+1,j,k),a),mix(hash(i,j+1,k),hash(i+1,j+1,k),a),b),mix(mix(hash(i,j,k+1),hash(i+1,j,k+1),a),mix(hash(i,j+1,k+1),hash(i+1,j+1,k+1),a),b),c)*2-1}
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),add=(a,b)=>a.map((v,i)=>v+b[i]),unit=a=>{const l=Math.hypot(...a);if(!(l>1e-20))throw Error("zero vector");return mul(a,1/l)};
 const normals=Array.from({length:13380},()=>[0,0,0]),tan=new Map(),tri=[];
 for(const f of faces){const p=f.map(v=>P[v[0]]),u=f.map(v=>uv[v[1]]),a=sub(p[1],p[0]),b=sub(p[2],p[0]),s=u[1][0]-u[0][0],t=u[1][1]-u[0][1],q=u[2][0]-u[0][0],w=u[2][1]-u[0][1],det=s*w-t*q;
 if(Math.abs(det)<1e-14)throw Error("UV determinant");
 const n=cross(a,b),area=Math.hypot(...n),T=unit(mul(sub(mul(a,w),mul(b,t)),1/det)),B=unit(mul(sub(mul(b,s),mul(a,q)),1/det)),sign=dot(cross(unit(n),T),B)<0?-1:1;
 const keys=f.map(v=>v.join("/")+"/"+sign);for(let i=0;i<3;i++){const id=f[i][0];normals[id]=add(normals[id],n);const k=keys[i];tan.set(k,add(tan.get(k)||[0,0,0],mul(T,area)))}tri.push({keys,sign});}
 const frames=tri.map((tr,i)=>faces[i].map((v,j)=>{const n=unit(normals[v[0]]),t=tan.get(tr.keys[j]),T=unit(sub(t,mul(n,dot(t,n))));return {n,T}}));
 const planeT=unit([1,0,0]),planeB=cross([0,0,1],planeT);if(dot([1,0,0],planeT)!==1||dot([0,1,0],planeB)!==1)throw Error("plane orientation");

 const palette=[];for(let y=120;y<=135;y++)for(let x=120;x<=135;x++){const nx=x/127.5-1,ny=y/127.5-1;palette.push([x,y,Math.round((Math.sqrt(1-nx*nx-ny*ny)+1)*127.5)])}
 const F=[new Uint8Array(N*N).fill(136)],palettes=[palette],mask=new Uint8Array(N*N);let covered=0,overlap=0,deg=0,clipped=0,maxTilt=0,sumTilt=0,nonflat=0,maxQuantError=0;
 const height=(x,y,z)=>.00016/127*(12*noise(x*65,y*65,z*65)+22*noise(x*210,y*210,z*210)+7*noise(x*480,y*480,z*480));
 const grad=p=>{const eps=.00001;return p.map((_,i)=>{let a=p.slice(),b=p.slice();a[i]+=eps;b[i]-=eps;return (height(...a)-height(...b))/(2*eps)})};
 let fi=-1;
 for(const f of faces){fi++;const [A,B,C]=f.map(v=>[uv[v[1]][0]*N,(1-uv[v[1]][1])*N]),pp=f.map(v=>P[v[0]]),den=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1]);if(Math.abs(den)<1e-12){deg++;continue}
 const xx=[A[0],B[0],C[0]],yy=[A[1],B[1],C[1]];
 for(let y=clamp(Math.ceil(Math.min(...yy)-.5),0,N-1);y<=clamp(Math.floor(Math.max(...yy)-.5),0,N-1);y++)for(let x=clamp(Math.ceil(Math.min(...xx)-.5),0,N-1);x<=clamp(Math.floor(Math.max(...xx)-.5),0,N-1);x++){
 const a=((B[1]-C[1])*(x+.5-C[0])+(C[0]-B[0])*(y+.5-C[1]))/den,b=((C[1]-A[1])*(x+.5-C[0])+(A[0]-C[0])*(y+.5-C[1]))/den,c=1-a-b;if(Math.min(a,b,c)<-1e-9)continue;
 const k=y*N+x;if(mask[k]){if(Math.min(a,b,c)>1e-9)overlap++;continue}
 const pos=pp[0].map((v,i)=>(a*v+b*pp[1][i]+c*pp[2][i])*.1),g=grad(pos),fr=frames[fi],inter=key=>fr[0][key].map((v,i)=>a*v+b*fr[1][key][i]+c*fr[2][key][i]),n=unit(inter("n")),t=inter("T"),tangent=unit(sub(t,mul(n,dot(t,n)))),bitangent=mul(cross(n,tangent),tri[fi].sign);
 const detail=unit([-dot(g,tangent),-dot(g,bitangent),1]),tilt=Math.acos(detail[2])*180/Math.PI;maxTilt=Math.max(maxTilt,tilt);sumTilt+=tilt;
 const rx=Math.round((detail[0]+1)*127.5),ry=Math.round((detail[1]+1)*127.5);if(rx<120||rx>135||ry<120||ry>135)clipped++;
 const ix=clamp(rx,120,135)-120,iy=clamp(ry,120,135)-120,code=iy*16+ix;
 F[0][k]=code;if(code!==136)nonflat++;
 const dec=unit(palette[code].map(v=>v/127.5-1));maxQuantError=Math.max(maxQuantError,Math.acos(clamp(dot(dec,detail),-1,1))*180/Math.PI);
 mask[k]=1;covered++;
 }}
 if(deg||overlap)throw Error("UV degeneracy/overlap "+deg+"/"+overlap);
 let frontier=[];for(let k=0;k<mask.length;k++)if(mask[k]){const x=k%N,y=k/N|0;if((x>0&&!mask[k-1])||(x+1<N&&!mask[k+1])||(y>0&&!mask[k-N])||(y+1<N&&!mask[k+N]))frontier.push(k)}
 let padded=0;for(let r=0;r<16;r++){let next=[];for(const k of frontier){let x=k%N,y=k/N|0;for(const j of [x>0?k-1:-1,x+1<N?k+1:-1,y>0?k-N:-1,y+1<N?k+N:-1])if(j>=0&&!mask[j]){for(const f of F)f[j]=f[k];mask[j]=2;next.push(j);padded++}}frontier=next}
 const stats=F.map((f,i)=>{const h=new Uint32Array(256);for(let k=0;k<f.length;k++)if(mask[k]===1)h[f[k]]++;const used=Array.from(h).map((v,j)=>v?j:-1).filter(j=>j>=0);return {used:used.length,min:used[0],max:used.at(-1)}});
 return {F,palettes,stats,covered,padded,deg,overlap,N,clipped,maxTilt,meanTilt:sumTilt/covered,nonflat,maxQuantError};
}
function png(field,palette,N){const be=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];const crcTable=Array.from({length:256},(_,x)=>{for(let k=0;k<8;k++)x=x&1?(x>>>1)^0xedb88320:x>>>1;return x>>>0});function chunk(name,data){const type=Array.from(name,x=>x.charCodeAt(0));let c=0xffffffff;for(const v of type)c=(c>>>8)^crcTable[(c^v)&255];for(const v of data)c=(c>>>8)^crcTable[(c^v)&255];return [...be(data.length),...type,...data,...be((c^0xffffffff)>>>0)]}
 // Fixed-Huffman DEFLATE, with exact repeated-byte runs at distance 1.
 let raw=new Uint8Array(N*(N+1));for(let y=0;y<N;y++)raw.set(field.subarray(y*N,(y+1)*N),y*(N+1)+1);
 let z=[0x78,0x01],bits=0,nb=0;function put(v,k){bits|=v<<nb;nb+=k;while(nb>=8){z.push(bits&255);bits>>>=8;nb-=8}}function rev(v,k){let t=0;for(let i=0;i<k;i++)t=(t<<1)|((v>>i)&1);return t}function sym(v){if(v<144)put(rev(48+v,8),8);else if(v<256)put(rev(400+v-144,9),9);else if(v<280)put(rev(v-256,7),7);else put(rev(192+v-280,8),8)}
 const lb=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],le=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
 put(1,1);put(1,2);for(let i=0;i<raw.length;){let run=0;if(i&&raw[i]===raw[i-1])while(run<258&&i+run<raw.length&&raw[i+run]===raw[i-1])run++;if(run>=3){let q=lb.length-1;while(lb[q]>run)q--;sym(257+q);put(run-lb[q],le[q]);put(0,5);i+=run}else{sym(raw[i]);i++}}sym(256);if(nb)z.push(bits&255);let a=1,b=0;for(const v of raw){a=(a+v)%65521;b=(b+a)%65521}z.push(...be((b<<16)|a));
 const out=[137,80,78,71,13,10,26,10];out.push(...chunk("IHDR",[...be(N),...be(N),8,3,0,0,0]));out.push(...chunk("PLTE",palette.flat()));for(let i=0;i<z.length;i+=32000)out.push(...chunk("IDAT",z.slice(i,i+32000)));out.push(...chunk("IEND",[]));return Uint8Array.from(out)
}
const [base,coords,out]=process.argv.slice(2);if(!base||!coords||!out)throw Error('usage: node build-normal-preview.mjs base.obj replay.json NEW_OUTPUT');
const pin=(p,sha)=>{const b=fs.readFileSync(p);if(crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')!==sha)throw Error('wrong input pin');return b.toString('utf8')};
const g=build(pin(base,'d26635e9326e3cca30778fd7b9c00062b03cce09'),pin(coords,'2b578282e8cc616a4884a297d392d73d4f90669b'));if(g.clipped||g.covered!==654441||g.padded!==128764)throw Error('calibration failed');fs.mkdirSync(out,{recursive:false});fs.writeFileSync(path.join(out,'normal-preview.png'),png(g.F[0],g.palettes[0],g.N));

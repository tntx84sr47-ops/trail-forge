import fs from 'node:fs';
import assert from 'node:assert/strict';
function build(scene){
 const mats={lime:[.64,.55,.40,1],stone:[.36,.32,.25,1],stoneLight:[.48,.43,.34,1],mortar:[.47,.24,.15,1],ochre:[.64,.40,.20,1],tile:[.43,.17,.09,1],tileLight:[.55,.24,.13,1],wood:[.22,.13,.075,1],woodLight:[.34,.22,.12,1],shade:[.47,.39,.23,1],clay:[.53,.25,.12,1],clayDark:[.32,.13,.07,1],wet:[.18,.20,.16,1]};
 const parts=[];let part, solids=[];const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function tri(a,b,c,mat){const n=cross(sub(b,a),sub(c,a)),l=Math.hypot(...n);if(!(l>1e-8))throw Error("degenerate");const g=part.groups[mat]??=( {p:[],n:[]} );for(const v of [a,b,c]){g.p.push(...v);g.n.push(...n.map(x=>x/l));}}
 function quad(a,b,c,d,m){tri(a,b,c,m);tri(a,c,d,m)}
 function box(x,y,z,X,Y,Z,m,solid=true){if(!(X>x&&Y>y&&Z>z))throw Error("invalid box");const a=[x,y,z],b=[X,y,z],c=[X,Y,z],d=[x,Y,z],e=[x,y,Z],f=[X,y,Z],g=[X,Y,Z],h=[x,Y,Z];quad(a,d,c,b,m);quad(e,f,g,h,m);quad(a,e,h,d,m);quad(b,c,g,f,m);quad(a,b,f,e,m);quad(d,h,g,c,m);if(solid)solids.push({part:part.id,b:[x,y,z,X,Y,Z]});}
 function roof(x,z,X,Z,eave,ridge){const mid=(x+X)/2; const a=[x,eave,z],b=[mid,ridge,z],c=[X,eave,z],d=[x,eave,Z],e=[mid,ridge,Z],f=[X,eave,Z];quad(a,d,e,b,"tile");quad(b,e,f,c,"tile");tri(a,b,c,"lime");tri(d,f,e,"lime");quad(a,c,f,d,"wood");
 for(let side=0;side<2;side++){
 const left=side?mid:x,right=side?X:mid;
 const height=t=>side?ridge-(ridge-eave)*t:eave+(ridge-eave)*t;
 for(let k=0;k<Math.floor((Z-z)/.72);k++){
 const cz=z+.36+k*.72,hw=.065,u=left+.018,v=right-.018;
 const yu=height(.018/(right-left)),yv=height(1-.018/(right-left));
 const A=[u,yu-.008,cz-hw],B=[u,yu+.045,cz],C=[u,yu-.008,cz+hw],D=[v,yv-.008,cz-hw],E=[v,yv+.045,cz],F=[v,yv-.008,cz+hw];
 const mat=k%4===0?"tileLight":"tile";tri(A,C,B,mat);tri(D,E,F,mat);quad(A,B,E,D,mat);quad(B,C,F,E,mat);quad(C,A,D,F,mat);
 }}}
 function wall(x,y,z,X,Y,Z,m){
 const p=scene.parts.find(a=>a.id===part.id),[px,pz,pX,pZ]=p.rect,depth=.045;
 const longX=(X-x)>(Z-z),L=longX?X-x:Z-z;
 const faces=longX?[(Math.abs(z-pz)<1e-7)?-1:0,(Math.abs(Z-pZ)<1e-7)?1:0]:[(Math.abs(x-px)<1e-7)?-1:0,(Math.abs(X-pX)<1e-7)?1:0];
 const neg=faces[0]!==0,pos=faces[1]!==0;
 box(x+(!longX&&neg?depth:0),y,z+(longX&&neg?depth:0),X-(!longX&&pos?depth:0),Y,Z-(longX&&pos?depth:0),m);
 for(const sign of faces.filter(Boolean))for(let row=0;row<3;row++){
 const yy=y+.07+row*.23;if(yy+.16>Y)continue;
 for(let i=0;i<Math.ceil(L/.72);i++){
 const u=(longX?x:z)+i*.72+.07+(row%2)*.19;
 const v=Math.min(u+.57-((i+row)%3)*.035,(longX?X:Z)-.045);if(v-u<.16)continue;
 if((m==="lime"||m==="ochre")&&(i+2*row)%4===1)continue;
 const relief=.018+((i*7+row*3)%5)*.005;
 const mat=(i+row)%4?"stone":"stoneLight";
 if(longX){const f=sign<0?z+depth:Z-depth;box(u,yy,sign<0?f-relief:f-.004,v,yy+.16,sign<0?f+.004:f+relief,mat,false);}
 else{const f=sign<0?x+depth:X-depth;box(sign<0?f-relief:f-.004,yy,u,sign<0?f+.004:f+relief,yy+.16,v,mat,false);}
 }}}
 function building(p){
 const [x,z,X,Z]=p.rect,dx=p.door[0],w=1.65,dh=2.22,t=.42,eave=p.h-1.0,m=p.id==="east-store"?"ochre":"lime",store=p.id==="east-store";
 const openings=[];
 function face(axis,start,end,normal,holes){
  let cursor=start;const cut=(a,y,b,Y)=>{if(b-a<1e-7||Y-y<1e-7)return;if(axis==="x")wall(a,y,normal,b,Y,normal+t,m);else wall(normal,y,a,normal+t,Y,b,m);};
  const trim=(a,y,b,Y,mat)=>{if(axis==="x")box(a,y,normal+.006,b,Y,normal+.11,mat);else box(normal+t-.11,y,a,normal+t-.006,Y,b,mat);};
  for(const o of holes.sort((a,b)=>a.c-b.c)){
   const a=o.c-o.w/2,b=o.c+o.w/2;
   if(a<cursor||b>end||o.h>eave)throw Error("overlapping aperture");
   cut(cursor,0,a,eave);cut(a,0,b,o.s);cut(a,o.h,b,eave);
   const frame=o.s===0?"stoneLight":"wood";
   trim(a-.09,o.s,a,o.h,frame);trim(b,o.s,b+.09,o.h,frame);trim(a-.09,o.h,b+.09,Math.min(eave,o.h+.12),frame);
   if(o.s>0)trim(a-.09,o.s-.10,b+.09,o.s,"stoneLight");
   openings.push({part:p.id,axis,normal,a,b,s:o.s,h:o.h,id:o.id});cursor=b;
  }cut(cursor,0,end,eave);
 }
 const front=store?[{id:"store-west-vent",c:x+1.55,w:1.05,s:1.40,h:2.26},{id:"store-entry",c:dx,w,s:0,h:dh},{id:"store-east-vent",c:X-2.35,w:1.15,s:1.40,h:2.26}]:[{id:"workshop-west-window",c:x+1.8,w:1.10,s:1.0,h:2.05},{id:"workshop-entry",c:dx,w,s:0,h:dh}];
 face("x",x,X,z,front);
 wall(x,0,Z-t,X,eave,Z,m);wall(x,0,z+t,x+t,eave,Z-t,m);
 if(store)wall(X-t,0,z+t,X,eave,Z-t,m);
 else face("z",z+t,Z-t,X-t,[{id:"workshop-yard-window-a",c:z+3.10,w:1.16,s:1.12,h:2.10},{id:"workshop-yard-window-b",c:Z-2.40,w:1.02,s:1.12,h:2.10}]);
 roof(x,z,X,Z,eave,p.h-.06);
 // visible roof edge / fascia; kept inside the previous footprint.
 box(x,eave-.19,z,x+.18,eave,Z,"wood");box(X-.18,eave-.19,z,X,eave,Z,"wood");
 // restrained corner and doorway trim, not a decorative modern facade.
 for(const xx of [x+.065,X-.185])box(xx,.73,z+.004,xx+.12,eave-.24,z+.047,"stoneLight",false);
 for(let i=1;i<4;i++){let zz=z+(Z-z)*i/4;box(x+t,eave-.22,zz-.09,X-t,eave-.05,zz+.09,"wood");}
 box(x+.6,.78,Z-1.0,X-.6,.88,Z-.55,"woodLight");for(const xx of [x+.75,X-.95])box(xx,0,Z-.95,xx+.15,.78,Z-.7,"wood");
 part.openings=openings;
}
 function vat(p){const [x,z,X,Z]=p.rect,t=.25,h=p.h;box(x,0,z,X,.13,Z,"mortar");box(x,.13,z,X,h,z+t,"mortar");box(x,.13,Z-t,X,h,Z,"mortar");box(x,.13,z+t,x+t,h,Z-t,"mortar");box(X-t,.13,z+t,X,h,Z-t,"mortar");box(x+t,.13,z+t,X-t,.15,Z-t,"wet",false);}
 function vessel(cx,cz,r,h){const rings=[[.62,0],[.78,.12],[1,.45],[.83,.69],[.39,.85],[.36,.96],[.45,1],[.29,1],[.29,.88]];let N=12;const v=(j,i)=>[cx+r*rings[j][0]*Math.cos(i*2*Math.PI/N),h*rings[j][1],cz+r*rings[j][0]*Math.sin(i*2*Math.PI/N)];for(let j=0;j<rings.length-1;j++)for(let i=0;i<N;i++)quad(v(j,i),v(j+1,i),v(j+1,i+1),v(j,i+1),j>=6?"clayDark":"clay");for(let i=0;i<N;i++){tri([cx,0,cz],v(0,i),v(0,i+1),"clay");tri([cx,h*.88,cz],v(8,i+1),v(8,i),"clayDark");}}
 for(const p of scene.parts){part={id:p.id,groups:{}};parts.push(part);const [x,z,X,Z]=p.rect,h=p.h;
 if(p.kind==="roofed masonry")building(p);else if(p.kind==="vat")vat(p);else if(p.kind==="boundary"||p.kind==="gate pier"){wall(x,0,z,X,h-.12,Z,"stone");box(x,h-.12,z,X,h,Z,"stoneLight");}
 else if(p.kind==="open shade canopy"){for(const xx of [x+.08,X-.22])for(const zz of [z+.08,Z-.22])box(xx,0,zz,xx+.14,h-.12,zz+.14,"wood");box(x,h-.12,z,X,h,Z,"shade");}
 else if(p.kind==="storage props"){for(let i=0;i<3;i++)for(let j=0;j<2;j++)vessel(x+.5+i*.85,z+.5+j*.85,.34,.95+.15*((i+j)%3));}
 else if(p.id==="sorting-bench"){box(x,.78,z,X,.9,Z,"woodLight");for(const xx of [x+.12,X-.27])for(const zz of [z+.12,Z-.27])box(xx,0,zz,xx+.15,.78,zz+.15,"wood");}
 else if(p.id==="unloading-crates"){for(let i=0;i<3;i++){const xx=x+.12+i*.88;box(xx,0,z+.15,xx+.72,.65,z+.9,"wood");for(let j=0;j<3;j++)box(xx+.03,.65,z+.18+j*.21,xx+.69,.70,z+.31+j*.21,"woodLight");}}
 else throw Error(p.id);
 }
 return {parts,mats,solids};
}

function b64(raw){const abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";let out="";for(let i=0;i<raw.length;i+=3){const a=raw[i],b=raw[i+1]??0,c=raw[i+2]??0,n=(a<<16)|(b<<8)|c;out+=abc[(n>>18)&63]+abc[(n>>12)&63]+(i+1<raw.length?abc[(n>>6)&63]:"=")+(i+2<raw.length?abc[n&63]:"=");}return out;}
function png(w,h,pixels){
 const be=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];
 function chunk(name,bytes){const payload=[...name].map(c=>c.charCodeAt(0)).concat(bytes);let crc=0xffffffff;for(const b of payload){crc^=b;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return [...be(bytes.length),...payload,...be((crc^0xffffffff)>>>0)];}
 let scan=[];for(let y=0;y<h;y++){scan.push(0,...pixels.slice(y*w*3,(y+1)*w*3));}
 let a=1,b=0;for(const x of scan){a=(a+x)%65521;b=(b+a)%65521;}
 const n=scan.length,z=[0x78,0x01,1,n&255,n>>>8,(~n)&255,((~n)>>>8)&255,...scan,...be((b<<16)|a)];
 return [137,80,78,71,13,10,26,10,...chunk("IHDR",[...be(w),...be(h),8,2,0,0,0]),...chunk("IDAT",z),...chunk("IEND",[])];
}
function encode(mesh){
 const names=Object.keys(mesh.mats),raw=[],views=[],accessors=[],meshes=[],nodes=[],images=[],textures=[];
 const families=["plaster","stone","clay","wood","woven","wet"],sizes={plaster:1.35,stone:1.44,clay:.72,wood:1.2,woven:.55,wet:.8};
 const family=name=>["lime","ochre"].includes(name)?"plaster":name.startsWith("stone")?"stone":name.startsWith("wood")?"wood":name==="shade"?"woven":name==="wet"?"wet":"clay";
 const texBy={};const clamp=x=>Math.max(0,Math.min(255,Math.round(x)));
 for(const fam of families){const color=[],rough=[];const N=32,tau=2*Math.PI;for(let y=0;y<N;y++)for(let x=0;x<N;x++){
 const u=(x+.5)/N,v=(y+.5)/N;
 const grain=Math.sin(tau*(u*7+v*5))*Math.cos(tau*(v*9-u*4)),low=Math.sin(tau*(u*2+v))*Math.cos(tau*(v*2-u));let c=231+9*grain+9*low,r=225+12*grain;
 if(fam==="stone"){const row=Math.floor(v*4),a=(u*3+(row%2)*.5)%1,b=(v*4)%1;const joint=Math.min(a,1-a)<.055||Math.min(b,1-b)<.065;c=joint?145:222+grain*13+low*13;r=joint?240:218+10*grain;}
 if(fam==="clay"){const groove=(v*4)%1<.07;c=groove?153:224+9*grain+11*low;r=215+9*grain;}
 if(fam==="wood"){c=220+19*Math.sin(tau*(u*11+.07*Math.sin(tau*v*2)))+8*low;r=210+9*grain;}
 if(fam==="woven"){c=210+18*Math.sin(tau*u*12)*Math.sin(tau*v*12);r=237+6*grain;}
 if(fam==="wet"){c=214+15*low+5*grain;r=110+30*low;}
 color.push(clamp(c),clamp(c),clamp(c));rough.push(255,clamp(r),0);
 }const ids=[];for(const [suffix,pixels] of [["base",color],["mr",rough]]){const index=images.push({name:fam+"-"+suffix,uri:"data:image/png;base64,"+b64(png(N,N,pixels))})-1;ids.push(textures.push({source:index,sampler:0})-1);}texBy[fam]=ids;}
 const materials=Object.entries(mesh.mats).map(([name,baseColorFactor])=>({name,pbrMetallicRoughness:{baseColorFactor,baseColorTexture:{index:texBy[family(name)][0]},metallicRoughnessTexture:{index:texBy[family(name)][1]},metallicFactor:0,roughnessFactor:1}}));
 function acc(a,components,type,indices=false){while(raw.length%4)raw.push(0);const arr=indices?new Uint16Array(a):new Float32Array(a),bytes=new Uint8Array(arr.buffer),offset=raw.length;for(const b of bytes)raw.push(b);const view=views.push({buffer:0,byteOffset:offset,byteLength:bytes.length,target:indices?34963:34962})-1;const min=Array(components).fill(Infinity),max=Array(components).fill(-Infinity);for(let i=0;i<arr.length;i++){const c=i%components;min[c]=Math.min(min[c],arr[i]);max[c]=Math.max(max[c],arr[i]);}return accessors.push({bufferView:view,componentType:indices?5123:5126,count:a.length/components,type,min,max})-1;}
 for(const p of mesh.parts){const primitives=[];for(const [m,g] of Object.entries(p.groups)){const map=new Map(),pos=[],norm=[],uv=[],idx=[];const scale=sizes[family(m)];
 for(let i=0;i<g.p.length;i+=3){const v=g.p.slice(i,i+3),n=g.n.slice(i,i+3),abs=n.map(Math.abs),axis=abs.indexOf(Math.max(...abs));const t=axis===0?[v[2]*(n[0]>0?-1:1),v[1]]:axis===1?[v[0],v[2]*(n[1]>0?-1:1)]:[v[0]*(n[2]>0?1:-1),v[1]];const u=t.map(x=>x/scale);const k=[...v,...n,...u].map(Math.fround).join(",");let j=map.get(k);if(j===undefined){j=pos.length/3;if(j>=65535)throw Error("index");map.set(k,j);pos.push(...v);norm.push(...n);uv.push(...u);}idx.push(j);}
 primitives.push({attributes:{POSITION:acc(pos,3,"VEC3"),NORMAL:acc(norm,3,"VEC3"),TEXCOORD_0:acc(uv,2,"VEC2")},indices:acc(idx,1,"SCALAR",true),material:names.indexOf(m),mode:4});}const mi=meshes.push({name:p.id,primitives})-1;nodes.push({name:p.id,mesh:mi});}
 return {asset:{version:"2.0",generator:"Trail Frontier agent08 textured architectural review B"},scene:0,scenes:[{nodes:nodes.map((_,i)=>i)}],nodes,meshes,materials,images,textures,samplers:[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497}],accessors,bufferViews:views,buffers:[{byteLength:raw.length,uri:"data:application/octet-stream;base64,"+b64(raw)}]};
}
function decode(s){const abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";const a=[];for(let i=0;i<s.length;i+=4){const n=(abc.indexOf(s[i])<<18)|(abc.indexOf(s[i+1])<<12)|((abc.indexOf(s[i+2])&63)<<6)|(abc.indexOf(s[i+3])&63);a.push((n>>16)&255);if(s[i+2]!=="=")a.push((n>>8)&255);if(s[i+3]!=="=")a.push(n&255);}return Uint8Array.from(a);}
function audit(scene,mesh,gltf){
 const errors=[];let tri=0,vertices=0,primitives=0,minUV=Infinity,normalError=0;const bytes=decode(gltf.buffers[0].uri.split(",")[1]),dv=new DataView(bytes.buffer);
 if(bytes.length!==gltf.buffers[0].byteLength)errors.push("length");
 for(const m of gltf.meshes){const spec=scene.parts.find(s=>s.id===m.name),[x,z,X,Z]=spec.rect;for(const p of m.primitives){primitives++;const A=gltf.accessors[p.attributes.POSITION],N=gltf.accessors[p.attributes.NORMAL],T=gltf.accessors[p.attributes.TEXCOORD_0],I=gltf.accessors[p.indices];vertices+=A.count;
 const read=(a,i,n)=>Array.from({length:n},(_,j)=>dv.getFloat32(gltf.bufferViews[a.bufferView].byteOffset+(i*n+j)*4,true));
 const index=i=>dv.getUint16(gltf.bufferViews[I.bufferView].byteOffset+i*2,true);
 if(A.count!==N.count||A.count!==T.count||I.count%3)errors.push("count");
 for(let i=0;i<A.count;i++){const [a,b,c]=read(A,i,3),n=read(N,i,3),uv=read(T,i,2);normalError=Math.max(normalError,Math.abs(Math.hypot(...n)-1));if(![a,b,c,...n,...uv].every(Number.isFinite)||a<x-1e-5||a>X+1e-5||c<z-1e-5||c>Z+1e-5||b< -1e-6||b>spec.h+1e-5)errors.push("bounds:"+m.name);}
 for(let i=0;i<I.count;i+=3){const ids=[index(i),index(i+1),index(i+2)];if(ids.some(j=>j>=A.count)){errors.push("index");continue;}const [a,b,c]=ids.map(j=>read(A,j,3)),u=b.map((v,j)=>v-a[j]),v=c.map((v,j)=>v-a[j]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);if(l<1e-8||ids.some(j=>read(N,j,3).reduce((s,t,k)=>s+t*n[k]/l,0)<.999))errors.push("normal:"+m.name);const [P,Q,R]=ids.map(j=>read(T,j,2)),uv=Math.abs((Q[0]-P[0])*(R[1]-P[1])-(Q[1]-P[1])*(R[0]-P[0]));minUV=Math.min(minUV,uv);if(uv<1e-9)errors.push("uv:"+m.name);tri++;}
 }}
 const doors=[];for(const p of scene.parts.filter(s=>s.door)){let hits=0,checks=0;for(let z=p.rect[1]-.75;z<=p.rect[1]+1.75;z+=.05)for(let y=.05;y<=1.95;y+=.1)for(let dx=-.6;dx<=.6;dx+=.1){checks++;const x=p.door[0]+dx;if(mesh.solids.some(s=>{const b=s.b;return x>b[0]&&x<b[3]&&y>b[1]&&y<b[4]&&z>b[2]&&z<b[5]}))hits++;}if(hits)errors.push("door:"+p.id);doors.push({id:p.id,checks,hits});}
 if(normalError>1e-6)errors.push("unit-normal");
 for(const view of gltf.bufferViews)if(view.byteOffset%4||view.byteOffset+view.byteLength>bytes.length)errors.push("view");
 for(const img of gltf.images){const b=decode(img.uri.split(",")[1]);if(b[0]!==137||b[1]!==80||b[19]!==32||b[23]!==32)errors.push("png:"+img.name);}
 return {triangles:tri,vertices,primitives,nodes:gltf.nodes.length,textureImages:gltf.images.length,bufferBytes:bytes.length,minUV,normalError,doors,errors};
}
const scene=JSON.parse(fs.readFileSync(new URL('./scene.json',import.meta.url),'utf8'));
const mesh=build(scene),gltf=encode(mesh),report=audit(scene,mesh,gltf);
assert.deepEqual(report.errors,[]);
fs.writeFileSync(new URL('./fish-yard-review-c.gltf',import.meta.url),JSON.stringify(gltf));
console.log(JSON.stringify(report,null,2));

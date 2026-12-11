import fs from 'node:fs';
import assert from 'node:assert/strict';
function build(scene){
 const mats={lime:[.64,.55,.40,1],stone:[.36,.32,.25,1],stoneLight:[.48,.43,.34,1],mortar:[.47,.24,.15,1],ochre:[.64,.40,.20,1],tile:[.43,.17,.09,1],tileLight:[.55,.24,.13,1],wood:[.22,.13,.075,1],woodLight:[.34,.22,.12,1],shade:[.47,.39,.23,1],clay:[.53,.25,.12,1],clayDark:[.32,.13,.07,1],wet:[.18,.20,.16,1]};
 const parts=[];let part, solids=[];const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function tri(a,b,c,mat){const n=cross(sub(b,a),sub(c,a)),l=Math.hypot(...n);if(!(l>1e-8))throw Error("degenerate");const g=part.groups[mat]??=( {p:[],n:[]} );for(const v of [a,b,c]){g.p.push(...v);g.n.push(...n.map(x=>x/l));}}
 function quad(a,b,c,d,m){tri(a,b,c,m);tri(a,c,d,m)}
 function box(x,y,z,X,Y,Z,m,solid=true){if(!(X>x&&Y>y&&Z>z))throw Error("invalid box");const a=[x,y,z],b=[X,y,z],c=[X,Y,z],d=[x,Y,z],e=[x,y,Z],f=[X,y,Z],g=[X,Y,Z],h=[x,Y,Z];quad(a,d,c,b,m);quad(e,f,g,h,m);quad(a,e,h,d,m);quad(b,c,g,f,m);quad(a,b,f,e,m);quad(d,h,g,c,m);if(solid)solids.push({part:part.id,b:[x,y,z,X,Y,Z]});}
 function roof(x,z,X,Z,eave,ridge){const mid=(x+X)/2; const a=[x,eave,z],b=[mid,ridge,z],c=[X,eave,z],d=[x,eave,Z],e=[mid,ridge,Z],f=[X,eave,Z];quad(a,d,e,b,"tile");quad(b,e,f,c,"tile");tri(a,b,c,"lime");tri(d,f,e,"lime");quad(a,c,f,d,"wood"); // lower ceiling, gables fill roof profile
 // Raised tile courses: roof strips with a closed rectangular cross-section aligned to slope.
 for(let side=0;side<2;side++){const start=side?mid:x,end=side?X:mid;const sy=t=>side?ridge-(ridge-eave)*t:eave+(ridge-eave)*t;for(let i=0;i<7;i++){const t0=(i+.72)/7,t1=(i+.88)/7;const u=start+(end-start)*t0,v=start+(end-start)*t1;const p=[u,sy(t0)+.025,z],q=[v,sy(t1)+.025,z],r=[v,sy(t1)+.025,Z],s=[u,sy(t0)+.025,Z];quad(p,s,r,q,i%2?"tileLight":"tile");}}
 }
 function wall(x,y,z,X,Y,Z,m){box(x,y,z,X,Y,Z,m);const longX=(X-x)>(Z-z),L=longX?X-x:Z-z;for(let row=0;row<2;row++){const yy=y+.08+row*.25;if(yy+.16>Y)continue;for(let i=0;i<Math.floor(L/.67);i++){const u=(longX?x:z)+i*.67+.045+(row%2)*.09;const v=Math.min(u+.5,(longX?X:Z)-.025);if(v-u<.1)continue; if(longX)box(u,yy,z+.006,v,yy+.16,z+.035,(i+row)%3?"stone":"stoneLight",false);else box(x+.006,yy,u,x+.035,yy+.16,v,(i+row)%3?"stone":"stoneLight",false);}}}
 function building(p){const [x,z,X,Z]=p.rect,dx=p.door[0],w=1.65,dh=2.22,t=.42,eave=p.h-1.0,m=p.id==="east-store"?"ochre":"lime";wall(x,0,z,dx-w/2,eave,z+t,m);wall(dx+w/2,0,z,X,eave,z+t,m);box(dx-w/2,dh,z,dx+w/2,eave,z+t,m);wall(x,0,Z-t,X,eave,Z,m);wall(x,0,z+t,x+t,eave,Z-t,m);wall(X-t,0,z+t,X,eave,Z-t,m);
 box(dx-w/2-.1,0,z,dx-w/2,dh,z+.13,"stoneLight");box(dx+w/2,0,z,dx+w/2+.1,dh,z+.13,"stoneLight");box(dx-w/2-.1,dh,z,dx+w/2+.1,dh+.15,z+.18,"stoneLight");roof(x,z,X,Z,eave,p.h-.06);
 for(let i=1;i<4;i++){let zz=z+(Z-z)*i/4;box(x+t,eave-.22,zz-.09,X-t,eave-.05,zz+.09,"wood");}
 // interior work shelf along rear wall, leaving entry corridor clear
 box(x+.6,.78,Z-1.0,X-.6,.88,Z-.55,"woodLight");for(const xx of [x+.75,X-.95])box(xx,0,Z-.95,xx+.15,.78,Z-.7,"wood");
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
function encode(mesh){
 const materials=Object.entries(mesh.mats).map(([name,baseColorFactor])=>({name,pbrMetallicRoughness:{baseColorFactor,metallicFactor:0,roughnessFactor:name==="wet"?.53:.89}}));
 const names=Object.keys(mesh.mats),raw=[],views=[],accessors=[],meshes=[],nodes=[];
 function float(a){const f=new Float32Array(a), bytes=new Uint8Array(f.buffer);const offset=raw.length;for(const b of bytes)raw.push(b);const view=views.push({buffer:0,byteOffset:offset,byteLength:bytes.length,target:34962})-1;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<f.length;i++){let c=i%3;min[c]=Math.min(min[c],f[i]);max[c]=Math.max(max[c],f[i]);}return accessors.push({bufferView:view,componentType:5126,count:a.length/3,type:"VEC3",min,max})-1;}
 for(const p of mesh.parts){const primitives=[];for(const [m,g] of Object.entries(p.groups))primitives.push({attributes:{POSITION:float(g.p),NORMAL:float(g.n)},material:names.indexOf(m),mode:4});const mi=meshes.push({name:p.id,primitives})-1;nodes.push({name:p.id,mesh:mi});}
 const abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";let b64="";for(let i=0;i<raw.length;i+=3){const a=raw[i],b=raw[i+1]??0,c=raw[i+2]??0,n=(a<<16)|(b<<8)|c;b64+=abc[(n>>18)&63]+abc[(n>>12)&63]+(i+1<raw.length?abc[(n>>6)&63]:"=")+(i+2<raw.length?abc[n&63]:"=");}
 return {asset:{version:"2.0",generator:"Trail Frontier agent08 review generator"},scene:0,scenes:[{nodes:nodes.map((_,i)=>i)}],nodes,meshes,materials,accessors,bufferViews:views,buffers:[{byteLength:raw.length,uri:"data:application/octet-stream;base64,"+b64}]};
}
function audit(scene,mesh,gltf){
 let triangles=0,vertices=0,errors=[],primitives=0;for(const p of mesh.parts){const spec=scene.parts.find(s=>s.id===p.id),[x,z,X,Z]=spec.rect;for(const g of Object.values(p.groups)){primitives++;if(g.p.length!==g.n.length||g.p.length%9)errors.push("length:"+p.id);triangles+=g.p.length/9;vertices+=g.p.length/3;for(let i=0;i<g.p.length;i+=3){const [a,b,c]=g.p.slice(i,i+3),n=g.n.slice(i,i+3);if(![a,b,c,...n].every(Number.isFinite)||a<x-1e-6||a>X+1e-6||c<z-1e-6||c>Z+1e-6||b<0||b>spec.h+1e-6||Math.abs(Math.hypot(...n)-1)>1e-6){errors.push("vertex:"+p.id);break;}}}}
 // Entry clearance through actual solid boxes, not only AABB whole-building layout.
 const doors=[];for(const p of scene.parts.filter(s=>s.door)){let hits=0,checks=0;for(let z=p.rect[1]-.75;z<=p.rect[1]+1.75;z+=.05)for(let y=.05;y<=1.95;y+=.1)for(let dx=-.6;dx<=.6;dx+=.1){checks++;const x=p.door[0]+dx;if(mesh.solids.some(s=>{const b=s.b;return x>b[0]&&x<b[3]&&y>b[1]&&y<b[4]&&z>b[2]&&z<b[5]}))hits++;}if(hits)errors.push("door:"+p.id);doors.push({id:p.id,checks,hits});}
 if(gltf.nodes.length!==scene.parts.length||gltf.buffers[0].byteLength!==vertices*24)errors.push("buffer");return {triangles,vertices,primitives,nodes:gltf.nodes.length,bufferBytes:gltf.buffers[0].byteLength,doors,errors};
}
const scene=JSON.parse(fs.readFileSync(new URL('./scene.json',import.meta.url),'utf8'));
const mesh=build(scene),gltf=encode(mesh),report=audit(scene,mesh,gltf);
assert.deepEqual(report.errors,[]);
fs.writeFileSync(new URL('./fish-yard-review.gltf',import.meta.url),JSON.stringify(gltf));
console.log(JSON.stringify(report,null,2));

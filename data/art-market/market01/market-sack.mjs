// Original MARKET-01 sack geometry. Run node market-sack.mjs.
import {sackclothTexture} from "./sackcloth-texture.mjs";
function buildSack(fill="full",lod=0){
 if(!["full","half"].includes(fill)||![0,1].includes(lod))throw Error("variant");
 const p=[],n=[],c=[],uv=[],ix=[],fabric=[],tau=2*Math.PI,full=fill==="full",H=full?.63:.43;
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{let d=Math.hypot(...a);if(d<1e-12)throw Error("zero normal");return mul(a,1/d)},cl=x=>Math.max(0,Math.min(1,x)),gauss=x=>Math.exp(-x*x);
 const cloth=k=>[.43,.29,.15].map(x=>cl(x*k)),cord=k=>[.25,.15,.073].map(x=>cl(x*k));
 function vert(q,N,C,tex=[0,0]){let i=p.length/3;p.push(...q);n.push(...N);c.push(...C);uv.push(...tex);return i}
 function tri(a,b,d){let v=i=>p.slice(i*3,i*3+3),nn=i=>n.slice(i*3,i*3+3);if(dot(cross(sub(v(b),v(a)),sub(v(d),v(a))),add(add(nn(a),nn(b)),nn(d)))<0)[b,d]=[d,b];ix.push(a,b,d)}
 function quad(a,b,d,e){tri(a,b,d);tri(a,d,e)}
 const prof=[[0,.145,.105],[.035,.199,.147],[.11,.225,.172],[.24,.239,.18],[.40,.226,.173],[.56,.201,.151],[.68,.156,.114],[.78,.092,.069],[.85,.055,.045],[.90,.058,.047],[.96,.078,.059],[1,.065,.053]];
 function surface(t,a){let j=0;while(j<prof.length-2&&t>prof[j+1][0])j++;let A=prof[j],B=prof[j+1],u=cl((t-A[0])/(B[0]-A[0]));u=u*u*(3-2*u);let rx=A[1]+(B[1]-A[1])*u,rz=A[2]+(B[2]-A[2])*u,belly=Math.sin(Math.PI*t),fold=(full?.011:.024)*belly*(.57*Math.sin(5*a+3*t)+.33*Math.sin(9*a-5*t)+.10*Math.cos(13*a+t))+.011*gauss((t-.84)/.17)*Math.cos(9*a+.7)+.006*gauss((t-.13)/.12)*Math.cos(4*a+5*t);
 return [(full?.019:.064)*t*t-.008*belly+(rx+(full?0:.021*belly)+fold)*Math.cos(a),H*t+(full?.012:.026)*Math.sin(2*a+3*t)*belly*belly,(full?.008:-.027)*t+(rz+(full?0:.025*belly)+fold)*Math.sin(a)]}
 function normal(t,a){return unit(cross(sub(surface(cl(t+.0002),a),surface(cl(t-.0002),a)),sub(surface(t,a+.0002),surface(t,a-.0002))))}
 const steps=lod===0?32:16,ts=lod===0?[0,.035,.075,.11,.17,.24,.32,.40,.48,.56,.62,.68,.73,.78,.82,.85,.88,.90,.93,.96,1]:[0,.035,.11,.24,.4,.56,.68,.78,.85,.90,.96,1],rows=[];
 for(let t of ts){rows.push(Array.from({length:steps+1},(_,i)=>{let a=tau*(i===steps?0:i)/steps;
 const dirt=.23*gauss(t/.18)*(.75+.25*Math.cos(3*a+.7)),dust=.19*gauss((t-.44)/.19)*gauss(Math.sin((a-1.1)/2)/.29);
 const color=cloth(1+.08*Math.cos(5*a+4*t)+.04*Math.sin(11*a-7*t)-dirt).map((v,k)=>v*(1-dust)+dust*[.68,.59,.46][k]);
 return vert(surface(t,a),normal(t,a),color,[i/steps*6,t*H*7])}))}
 for(let j=0;j<rows.length-1;j++)for(let i=0;i<steps;i++)quad(rows[j][i],rows[j][i+1],rows[j+1][i+1],rows[j+1][i]);
 fabric.push(...ix.splice(0));
 // Both caps use the same fabric material. Top closure is slightly recessed, with gathered radial folds.
 for(let t of [0,1]){
  const center=[t===0?0:(full?.019:.064),H*t,t===0?0:(full?.008:-.027)],N=[0,t===0?-1:1,0],capUV=q=>[(q[0]-center[0])*7,(q[2]-center[2])*7],midPos=[center[0],center[1]-(t===1?.008:0),center[2]];
  const mid=vert(midPos,N,cloth(t===0?.68:.79),capUV(midPos)),ring=Array.from({length:steps},(_,i)=>{let a=tau*i/steps,q=surface(t,a);return vert(q,N,cloth(t===0?.73:.90+.04*Math.cos(a*5)),capUV(q))});
  for(let i=0;i<steps;i++)tri(mid,ring[i],ring[(i+1)%steps]);
 }
 fabric.push(...ix.splice(0));
 function tube(path,r,sides,closed,col,frame){let rings=[];for(let j=0;j<path.length;j++){let prev=path[closed?(j+path.length-1)%path.length:Math.max(0,j-1)],next=path[closed?(j+1)%path.length:Math.min(path.length-1,j+1)],T=unit(sub(next,prev)),A=unit(cross(T,frame(j))),B=unit(cross(T,A));rings.push(Array.from({length:sides},(_,k)=>{let a=tau*k/sides,N=add(mul(A,Math.cos(a)),mul(B,Math.sin(a)));return vert(add(path[j],mul(N,r)),N,col(j,k))}))}
 for(let j=0;j<(closed?path.length:path.length-1);j++)for(let k=0;k<sides;k++)quad(rings[j][k],rings[j][(k+1)%sides],rings[(j+1)%path.length][(k+1)%sides],rings[(j+1)%path.length][k]);
 if(!closed)for(let j of [0,path.length-1]){let N=unit(j===0?sub(path[0],path[1]):sub(path.at(-1),path.at(-2))),mid=vert(path[j],N,col(j,0)),ring=rings[j].map((i,k)=>vert(p.slice(i*3,i*3+3),N,col(j,k)));for(let k=0;k<sides;k++)tri(mid,ring[k],ring[(k+1)%sides])}}
 const off=(t,a,d)=>add(surface(t,a),mul(normal(t,a),d)),seam=.25,st=lod===0?17:9;
 tube(Array.from({length:st},(_,i)=>off(.055+.70*i/(st-1),seam,.0018)),.0027,lod===0?5:3,false,()=>cloth(.78),j=>normal(.055+.70*j/(st-1),seam));
 if(lod===0)for(let j=0;j<12;j++){let t=.08+j*.055;tube([off(t-.007,seam-.018,.003),off(t,seam,.005),off(t+.007,seam+.018,.003)],.00125,3,false,()=>cloth(1.25),()=>normal(t,seam))}
 for(let j=0;j<(lod===0?2:1);j++){let t=.865+j*.013;tube(Array.from({length:steps},(_,i)=>off(t,tau*i/steps,.0038)),.0038,lod===0?5:4,true,(i,k)=>cord(.91+.12*Math.sin(i+k)),()=>[0,1,0])}
 let knot=off(.87,0,.009);
 for(let side of [-1,1]){let seg=lod===0?7:4;tube(Array.from({length:seg+1},(_,i)=>{let t=i/seg;return add(knot,[.017*Math.sin(Math.PI*t)+.008*t,-.066*t,side*(.013*t+.008*Math.sin(Math.PI*t))])}),.0032,lod===0?5:3,false,()=>cord(1.08),()=>[1,0,0])}
 const vertices=p.length/3,bounds=[[Infinity,Infinity,Infinity],[-Infinity,-Infinity,-Infinity]];let minTriangleArea=Infinity;
 for(let i=0;i<vertices;i++){let v=p.slice(i*3,i*3+3).map(Math.fround),N=n.slice(i*3,i*3+3).map(Math.fround);if(!v.every(Number.isFinite)||Math.abs(Math.hypot(...N)-1)>1e-6)throw Error("vertex");for(let k=0;k<3;k++){bounds[0][k]=Math.min(bounds[0][k],v[k]);bounds[1][k]=Math.max(bounds[1][k],v[k])}}
 const all=ix.concat(fabric);let minUVArea=Infinity;for(let i=0;i<all.length;i+=3){let [a,b,d]=all.slice(i,i+3);if(Math.min(a,b,d)<0||Math.max(a,b,d)>=vertices)throw Error("index");let v=j=>p.slice(j*3,j*3+3).map(Math.fround),N=j=>n.slice(j*3,j*3+3).map(Math.fround),f=cross(sub(v(b),v(a)),sub(v(d),v(a))),area=Math.hypot(...f)/2;minTriangleArea=Math.min(minTriangleArea,area);if(area<1e-11||dot(f,add(add(N(a),N(b)),N(d)))<=0)throw Error("face")}
 for(let i=0;i<fabric.length;i+=3){let [a,b,d]=fabric.slice(i,i+3).map(k=>uv.slice(k*2,k*2+2).map(Math.fround));let area=Math.abs((b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]))/2;if(area<1e-9)throw Error("UV area");minUVArea=Math.min(minUVArea,area)}
 const triangles=all.length/3;if(Math.abs(bounds[0][1])>1e-6||bounds[1][1]>H+.001||triangles>(lod===0?2600:680)||vertices>=65536)throw Error("bounds/budget "+triangles);
 const bytes=[],views=[],accessors=[];
 function pack(arr,type,width,target){while(bytes.length%4)bytes.push(0);let offset=bytes.length,size=type===5126?4:2,ab=new ArrayBuffer(arr.length*size),dv=new DataView(ab);arr.forEach((x,i)=>type===5126?dv.setFloat32(i*4,x,true):dv.setUint16(i*2,x,true));for(let x of new Uint8Array(ab))bytes.push(x);let bufferView=views.length;views.push({buffer:0,byteOffset:offset,byteLength:ab.byteLength,target});let a={bufferView,componentType:type,count:arr.length/width,type:width===3?"VEC3":width===2?"VEC2":"SCALAR"};if(accessors.length===0){a.min=bounds[0];a.max=bounds[1]}accessors.push(a);return accessors.length-1}
 const attributes={POSITION:pack(p,5126,3,34962),NORMAL:pack(n,5126,3,34962),COLOR_0:pack(c,5126,3,34962)},indices=pack(ix,5123,1,34963),alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";const fabricAttributes={...attributes,TEXCOORD_0:pack(uv,5126,2,34962)},fabricIndex=pack(fabric,5123,1,34963),tex=sackclothTexture();let encoded="";
 for(let i=0;i<bytes.length;i+=3){let v=bytes[i]<<16|(bytes[i+1]||0)<<8|(bytes[i+2]||0);encoded+=alphabet[v>>18&63]+alphabet[v>>12&63]+(i+1<bytes.length?alphabet[v>>6&63]:"=")+(i+2<bytes.length?alphabet[v&63]:"=")}
 return {report:{fill,lod,triangles,vertices,meshBytes:bytes.length,boundsMeters:bounds,minTriangleArea,materialPrimitives:2,texturedTriangles:fabric.length/3,minUVArea,texture:{width:tex.width,height:tex.height,maps:tex.stats},stitches:lod===0?12:0},gltf:{asset:{version:"2.0",generator:"Trail Frontier MARKET-01 sack study"},scene:0,scenes:[{nodes:[0]}],nodes:[{name:"GrainSack_"+fill+"_LOD"+lod,mesh:0}],meshes:[{primitives:[{attributes,indices,material:0,mode:4},{attributes:fabricAttributes,indices:fabricIndex,material:1,mode:4}]}],materials:[{name:"Sack trim and cord",pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:.94}},{name:"Woven sackcloth",pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:1,metallicRoughnessTexture:{index:2}},normalTexture:{index:1,scale:.52}}],images:tex.images,textures:tex.images.map((_,source)=>({source,sampler:0})),samplers:[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497}],buffers:[{byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+encoded}],bufferViews:views,accessors,extras:{study:true,source:"market-sack.mjs",fill,lod,units:"meters",provenance:"original procedural geometry",visualOnly:true}}}
}
export {buildSack};
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
if(process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]){for(const f of ['full','half'])for(const lod of [0,1]){let r=buildSack(f,lod);writeFileSync(new URL('grain-sack-'+f+'-lod'+lod+'.gltf',import.meta.url),JSON.stringify(r.gltf));console.log(JSON.stringify(r.report));}}

// Original MARKET-01 wicker study. Run node market-basket.mjs.
import {wickerTexture} from './wicker-texture.mjs';
function buildBasket(lod=0){
  if(lod!==0&&lod!==1)throw Error("LOD");
  const p=[],n=[],c=[],ix=[],uv=[],wallIndices=[],tau=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{let l=Math.hypot(...a);if(l<1e-10)throw Error("zero vector");return mul(a,1/l)},cl=x=>Math.max(0,Math.min(1,x));
  const shade=(k)=>[.41,.245,.112].map(v=>cl(v*k));
  function vert(pos,norm,color,tex=[0,0]){let i=p.length/3;p.push(...pos);n.push(...norm);c.push(...color);uv.push(...tex);return i}
  function tri(a,b,d){let v=i=>p.slice(3*i,3*i+3),nv=i=>n.slice(3*i,3*i+3);let normal=cross(sub(v(b),v(a)),sub(v(d),v(a)));if(Math.hypot(...normal)<1e-10)throw Error("degenerate");if(dot(normal,add(add(nv(a),nv(b)),nv(d)))<0)[b,d]=[d,b];ix.push(a,b,d)}
  function quad(a,b,d,e){tri(a,b,d);tri(a,d,e)}
  function rad(y){const t=Math.max(0,Math.min(1,y/.255));return [.185+.065*t+.009*Math.sin(Math.PI*t),.145+.055*t+.007*Math.sin(Math.PI*t)]}
  function center(y,a,offset=0){let [x,z]=rad(y);return [(x+offset)*Math.cos(a),y,(z+offset)*Math.sin(a)]}
  function tube(path,radA,radB,sides,closed,col,frame){
    let rings=[];
    for(let j=0;j<path.length;j++){
      let prev=path[closed?(j+path.length-1)%path.length:Math.max(0,j-1)],next=path[closed?(j+1)%path.length:Math.min(path.length-1,j+1)];
      let T=unit(sub(next,prev)),A=unit(cross(T,frame(path[j],j))),B=unit(cross(T,A)),ring=[];
      for(let k=0;k<sides;k++){let a=tau*(k+.5)/sides,ca=Math.cos(a),sa=Math.sin(a),off=add(mul(A,radA*ca),mul(B,radB*sa)),normal=unit(add(mul(A,ca/radA),mul(B,sa/radB)));ring.push(vert(add(path[j],off),normal,col(j,k)))}
      rings.push(ring);
    }
    for(let j=0;j<(closed?path.length:path.length-1);j++){let next=(j+1)%path.length;for(let k=0;k<sides;k++){let l=(k+1)%sides;quad(rings[j][k],rings[j][l],rings[next][l],rings[next][k])}}
    if(!closed)for(let end of [0,path.length-1]){
      let normal=unit(end===0?sub(path[0],path[1]):sub(path.at(-1),path.at(-2))),mid=vert(path[end],normal,col(end,0)),ring=rings[end].map((i,k)=>vert(p.slice(i*3,i*3+3),normal,col(end,k)));
      for(let k=0;k<sides;k++)tri(mid,ring[k],ring[(k+1)%sides]);
    }
  }
  const steps=lod===0?40:24;
  function disk(y,rx,rz,up){let norm=[0,up,0],mid=vert([0,y,0],norm,shade(.76)),ring=[];for(let i=0;i<steps;i++){let a=tau*i/steps;ring.push(vert([rx*Math.cos(a),y,rz*Math.sin(a)],norm,shade(.80+.08*Math.sin(a*5))))}for(let i=0;i<steps;i++)tri(mid,ring[i],ring[(i+1)%steps])}
  disk(.013,.188,.148,1);disk(0,.188,.148,-1);
  // Closed shallow base edge, no planar hole.
  let base=[];
  for(let j=0;j<2;j++){let row=[];for(let i=0;i<steps;i++){let a=tau*i/steps;row.push(vert([.188*Math.cos(a),j*.013,.148*Math.sin(a)],unit([Math.cos(a)/.188,0,Math.sin(a)/.148]),shade(.77)))}base.push(row)}
  for(let i=0;i<steps;i++)quad(base[0][i],base[0][(i+1)%steps],base[1][(i+1)%steps],base[1][i]);
  if(lod===0){
    const stakes=20,rows=12;
    for(let i=0;i<stakes;i++){let a=tau*i/stakes,path=Array.from({length:7},(_,j)=>center(.014+.237*j/6,a,0));tube(path,.0046,.0044,4,false,(j,k)=>shade(.91+.10*Math.sin(i*2.2+j*.3+k*.6)),()=>[0,0,0].map((_,k)=>k===0?Math.cos(a):k===2?Math.sin(a):0))}
    for(let j=0;j<rows;j++){let y=.022+j*.0195,path=Array.from({length:steps},(_,i)=>{let a=tau*i/steps,offset=.0095*Math.cos(a*stakes/2+Math.PI*j);return center(y+.0008*Math.sin(3*a+j),a,offset)});
      tube(path,.0042,.0084,4,true,(i,k)=>shade(.98+.12*Math.sin(j*2.41)+.085*Math.cos(i*1.7+j+k*.7)),()=>[0,1,0]);
    }
    // Alternation audit: at each stake, adjacent rows switch radial side.
    let clearance=Infinity;
    for(let j=0;j<rows;j++)for(let i=0;i<stakes;i++){let a=tau*i/stakes,d=.0095*Math.cos(a*stakes/2+Math.PI*j);if(Math.sign(d)!==((i+j)%2===0?1:-1))throw Error("weave phase");clearance=Math.min(clearance,Math.abs(d)-(.0042+.0046))}
    if(clearance<=0)throw Error("nominal crossing clearance");
  }else{
    // Thick shell, colored weave bands; deliberately not transparent at distant LOD.
    const bands=6;let surfaces=[],wallStart=ix.length;
    for(let side of [1,-1]){let rings=[];for(let j=0;j<=bands;j++){let y=.013+.239*j/bands,row=[];for(let i=0;i<=steps;i++){let a=tau*(i===steps?0:i)/steps,offset=side*.007,normal=unit([side*Math.cos(a),-side*.24,side*Math.sin(a)]),f=1+.05*Math.sin(a*3+j*.4);row.push(vert(center(y,a,offset),normal,shade(side===1?f:f*.81),[side===1?i/steps:1-i/steps,(y-.022)/(12*.0195)]))}rings.push(row)}surfaces.push(rings);for(let j=0;j<bands;j++)for(let i=0;i<steps;i++)quad(rings[j][i],rings[j][i+1],rings[j+1][i+1],rings[j+1][i])}
    wallIndices.push(...ix.splice(wallStart));
    // Dedicated horizontal normals for wall top and bottom bridges.
    for(let end of [0,bands]){let y=.013+.239*end/bands,normal=[0,end===0?-1:1,0],rings=[];for(let side of [1,-1])rings.push(Array.from({length:steps},(_,i)=>vert(center(y,tau*i/steps,side*.007),normal,shade(.88))));for(let i=0;i<steps;i++)quad(rings[0][i],rings[0][(i+1)%steps],rings[1][(i+1)%steps],rings[1][i])}
  }
  // Rounded bound rim, two strands near; one strand distant. Same overall silhouette.
  for(let j=0;j<(lod===0?2:1);j++){let y=lod===0?.252+j*.006:.255;let path=Array.from({length:steps},(_,i)=>center(y,tau*i/steps,.001));tube(path,lod===0?.006:.009,lod===0?.006:.009,lod===0?6:4,true,(i,k)=>shade(1.10+.10*Math.sin(i*1.43+j+k*.5)),()=>[0,1,0])}
  // Two opposing raised oval grip loops follow the rim; actual open holes.
  for(let side of [-1,1]){
    let segments=lod===0?12:6,path=Array.from({length:segments+1},(_,i)=>{let a=Math.PI*i/segments;return [.057*Math.cos(a),.247+.049*Math.sin(a),side*(.197+.008*Math.sin(a))]});
    tube(path,.007,.006,lod===0?6:4,false,(i,k)=>shade(1.04+.08*Math.cos(i+k)),()=>[0,0,side]);
  }
  const count=p.length/3,bounds=[[Infinity,Infinity,Infinity],[-Infinity,-Infinity,-Infinity]];let minArea=Infinity;
  for(let i=0;i<count;i++){let v=p.slice(i*3,i*3+3).map(Math.fround),nn=n.slice(i*3,i*3+3).map(Math.fround);if(!v.every(Number.isFinite)||Math.abs(Math.hypot(...nn)-1)>1e-6)throw Error("vertex audit");for(let k=0;k<3;k++){bounds[0][k]=Math.min(bounds[0][k],v[k]);bounds[1][k]=Math.max(bounds[1][k],v[k])}}
  const allIndices=ix.concat(wallIndices);let minUVArea=Infinity;for(let i=0;i<allIndices.length;i+=3){let [a,b,d]=allIndices.slice(i,i+3);if(Math.max(a,b,d)>=count||Math.min(a,b,d)<0)throw Error("index");let v=i=>p.slice(i*3,i*3+3).map(Math.fround),nn=i=>n.slice(i*3,i*3+3).map(Math.fround),face=cross(sub(v(b),v(a)),sub(v(d),v(a))),area=Math.hypot(...face)/2;if(area<1e-10||dot(face,add(add(nn(a),nn(b)),nn(d)))<=0)throw Error("face winding");minArea=Math.min(minArea,area)}
  for(let i=0;i<wallIndices.length;i+=3){let [a,b,d]=wallIndices.slice(i,i+3).map(k=>uv.slice(k*2,k*2+2).map(Math.fround));let area=Math.abs((b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]))/2;if(area<1e-10)throw Error("UV area");minUVArea=Math.min(minUVArea,area)}
  if(bounds[0][1]<-1e-6||bounds[0][1]>1e-6||bounds[1][1]>.31||allIndices.length/3>(lod===0?6500:1200)||count>=65536)throw Error("budget");
  const bytes=[],views=[],acc=[];
  function pack(arr,type,width,target){while(bytes.length%4)bytes.push(0);let offset=bytes.length,size=type===5126?4:2,buf=new ArrayBuffer(arr.length*size),dv=new DataView(buf);arr.forEach((x,i)=>type===5126?dv.setFloat32(i*4,x,true):dv.setUint16(i*2,x,true));for(const x of new Uint8Array(buf))bytes.push(x);let bufferView=views.length;views.push({buffer:0,byteOffset:offset,byteLength:buf.byteLength,target});let a={bufferView,componentType:type,count:arr.length/width,type:width===3?"VEC3":width===2?"VEC2":"SCALAR"};if(target===34962&&acc.length===0){a.min=bounds[0];a.max=bounds[1]}acc.push(a);return acc.length-1}
  let attributes={POSITION:pack(p,5126,3,34962),NORMAL:pack(n,5126,3,34962),COLOR_0:pack(c,5126,3,34962)},indices=pack(ix,5123,1,34963),alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",encoded="";
  let primitives=[{attributes,indices,material:0,mode:4}],texture=null;
  if(lod===1){let wallAttributes={...attributes,TEXCOORD_0:pack(uv,5126,2,34962)};primitives.push({attributes:wallAttributes,indices:pack(wallIndices,5123,1,34963),material:1,mode:4});texture=wickerTexture()}
  for(let i=0;i<bytes.length;i+=3){let x=bytes[i]<<16|(bytes[i+1]||0)<<8|(bytes[i+2]||0);encoded+=alphabet[x>>18&63]+alphabet[x>>12&63]+(i+1<bytes.length?alphabet[x>>6&63]:"=")+(i+2<bytes.length?alphabet[x&63]:"=")}
  const report={lod,triangles:allIndices.length/3,vertices:count,rawBytes:bytes.length,materialPrimitives:primitives.length,texturedTriangles:wallIndices.length/3,minUVArea:lod===1?minUVArea:null,texture: texture?{width:texture.width,height:texture.height,maps:texture.stats}:null,boundsMeters:bounds,minTriangleArea:minArea,stakes:lod===0?20:0,rows:lod===0?12:6,nominalWeaveCrossings:lod===0?240:0};
  const gltf={asset:{version:"2.0",generator:"Trail Frontier MARKET-01 wicker study"},scene:0,scenes:[{nodes:[0]}],nodes:[{name:"WickerBasket_LOD"+lod,mesh:0}],meshes:[{primitives}],materials:[{name:"Dry willow wicker",pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:.89}}],buffers:[{byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+encoded}],bufferViews:views,accessors:acc,extras:{study:true,source:"market-basket.mjs",provenance:"original procedural geometry",units:"meters",lod}};
  if(texture){gltf.materials.push({name:"Wicker relief shell",pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:1,metallicRoughnessTexture:{index:2}},normalTexture:{index:1,scale:.8}});gltf.images=texture.images;gltf.textures=texture.images.map((_,source)=>({source,sampler:0}));gltf.samplers=[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497}]}
  return {gltf,report,geometry:{p,n,c,ix:allIndices}};
}
export {buildBasket};
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
if(process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]){let reports=[];for(let lod of [0,1]){let {gltf,report}=buildBasket(lod);writeFileSync(new URL('wicker-basket-lod'+lod+'.gltf',import.meta.url),JSON.stringify(gltf));reports.push(report)}console.log(JSON.stringify(reports,null,2));}

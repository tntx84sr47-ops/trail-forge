// V11d.7 matched synthetic 60cm litter patch. Asset adapters supply published glTF buffers, plus organic leaf primitive. Offline only.
export function buildDensityLitterKit(assets,seed=42){
 const doc={asset:{version:"2.0",generator:"Trail Frontier M3.5 V11d.8 clustered litter"},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],buffers:[],bufferViews:[],accessors:[],materials:[],images:[],textures:[],samplers:[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497},{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}]},chunks=[[]],checks={vertices:0,indices:0},metrics=[],span=.60;
 const materialDefs=[
 ["loam_moss","../m35-litter-close-kit/loam-moss",0,false],["dry_leaf","../m35-textured-detail/m35-detail-dry_leaf",1,true],["decay_rim","../m35-litter-close-kit/decay-rim",1,true],["bark","../m35-textured-detail/m35-detail-bark",0,false],["weathered_bark","../m35-collared-twig-kit/weathered-bark",0,false],["endgrain","../m35-textured-detail/m35-detail-endgrain",1,false],["limestone_dry","../m35-market-limestone-kit/m35-limestone-dry",0,false],["needle","../m35-market-full-kit/m35-needle",0,true]];
 for(const [name,path,sampler,doubleSided] of materialDefs){const tex={};for(const role of ["albedo","normal","orm"]){const source=doc.images.push({uri:path+"-"+role+".png"})-1;tex[role]=doc.textures.push({source,sampler})-1}doc.materials.push({name,doubleSided,pbrMetallicRoughness:{baseColorTexture:{index:tex.albedo},metallicRoughnessTexture:{index:tex.orm},metallicFactor:1,roughnessFactor:1},normalTexture:{index:tex.normal},occlusionTexture:{index:tex.orm}})}
 function acc(values,n,type,target,bounds=false){
 const b=new Uint8Array(values.length*(type===5126?4:2)),d=new DataView(b.buffer);let bytes=chunks.at(-1),pad=(4-bytes.length%4)%4;
 if(b.length>100000)throw Error("view exceeds chunk cap");if(bytes.length+pad+b.length>100000){chunks.push([]);bytes=chunks.at(-1);pad=0}while(pad--)bytes.push(0);const offset=bytes.length;
 values.forEach((v,i)=>{if(!Number.isFinite(v))throw Error("nonfinite");if(type===5123&&(!Number.isInteger(v)||v<0||v>65535))throw Error("index range");type===5126?d.setFloat32(i*4,v,true):d.setUint16(i*2,v,true)});for(const x of b)bytes.push(x);
 const view=doc.bufferViews.push({buffer:chunks.length-1,byteOffset:offset,byteLength:b.length,target})-1,a={bufferView:view,componentType:type,count:values.length/n,type:n===1?"SCALAR":"VEC"+n};if(bounds){a.min=Array(n).fill(Infinity);a.max=Array(n).fill(-Infinity);values.forEach((v,i)=>{v=Math.fround(v);const j=i%n;a.min[j]=Math.min(a.min[j],v);a.max[j]=Math.max(a.max[j],v)})}return doc.accessors.push(a)-1}
 function extract(asset,index){
 const {doc:d,buffers}=asset,read=id=>{const a=d.accessors[id],v=d.bufferViews[a.bufferView],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],s=a.componentType===5126?4:2,b=buffers[v.buffer],dv=new DataView(b.buffer,b.byteOffset+(v.byteOffset??0)+(a.byteOffset??0),a.count*n*s);return Array.from({length:a.count*n},(_,i)=>s===4?dv.getFloat32(i*4,true):dv.getUint16(i*2,true))};
 return d.meshes[index].primitives.map(q=>({name:d.materials[q.material].name,positions:read(q.attributes.POSITION),normals:read(q.attributes.NORMAL),uv:read(q.attributes.TEXCOORD_0),tangents:read(q.attributes.TANGENT),indices:read(q.indices)}))
 }
 const rng=(()=>{let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}})(),placements=[];
 // Identical object identities, positions, orientations and scales in both variants.
 // Four pockets of litter, with a deliberately less cluttered central corridor.
 const pockets=[[-.12,-.12],[.12,-.12],[-.12,.12],[.12,.12]];
 function scatter(i,r){const [cx,cz]=pockets[i%pockets.length],a=rng()*Math.PI*2,d=Math.sqrt(rng())*r;return [cx+Math.cos(a)*d,cz+Math.sin(a)*d]}
 for(let i=0;i<36;i++){let [x,z]=scatter(i,0.105);let bestDistance=-1,bestX=x,bestZ=z;for(let j=0;j<28;j++){const [px,pz]=scatter(i,0.105),d=Math.min(1,...placements.filter(p=>p.kind==="leaf").map(p=>Math.hypot(px-p.x,pz-p.z)));if(d>bestDistance){bestDistance=d;bestX=px;bestZ=pz}if(d>=0.07)break}x=bestX;z=bestZ;placements.push({kind:"leaf",x,z,yaw:rng()*Math.PI*2,scale:0.8064+rng()*0.35840000000000005,style:i%3,lod:i<3?0:i<14?1:2,layer:i%3*.001})}
 for(let i=0;i<5;i++)placements.push({kind:"stone",x:(i%2?1:-1)*(.10+rng()*.095),z:(rng()-.5)*.36,yaw:rng()*6.283,scale:.55+rng()*.3,style:i%3,lod:i===2?0:1,layer:0});
 for(let i=0;i<3;i++)placements.push({kind:"twig",x:(rng()-.5)*.25,z:(rng()-.5)*.25,yaw:rng()*6.283,scale:.66+rng()*.2,lod:i===1?0:1,layer:.002});
 for(let i=0;i<68;i++){const [x,z]=scatter(i,.095);placements.push({kind:"needle",x,z,yaw:rng()*6.283,scale:.32+rng()*.22,lod:0,layer:.001})}
 for(let i=0;i<48;i++){const [x,z]=scatter(i,.10);placements.push({kind:"fragment",x,z,yaw:rng()*6.283,scale:.19+rng()*.25,lod:2,layer:.001})}
 const height=(x,z)=>.018*x+.012*z;
 const materialIndex=n=>{const i=materialDefs.findIndex(q=>q[0]===n);if(i<0)throw Error("unknown material "+n);return i};
 function ground(){const p=[],n=[],uv=[],t=[],idx=[],N=[-.018,1,-.012],nl=Math.hypot(...N),T=[1,.018,0],tl=Math.hypot(...T);for(let j=0;j<=8;j++)for(let i=0;i<=8;i++){const x=(i/8-.5)*span,z=(j/8-.5)*span;p.push(x,height(x,z),z);n.push(...N.map(v=>v/nl));t.push(...T.map(v=>v/tl),-1);uv.push(i/8*3,j/8*3)}for(let j=0;j<8;j++)for(let i=0;i<8;i++){const a=j*9+i,b=a+1,c=a+9,d=c+1;idx.push(a,c,b,b,c,d)}return {name:"loam_moss",positions:p,normals:n,uv,tangents:t,indices:idx}}
 function needleMesh(){const p=[],n=[],uv=[],t=[],idx=[];for(let k=0;k<5;k++){const a=k*2.399,dx=Math.cos(a),dz=Math.sin(a),w=.0009,len=.060+.009*k,base=p.length/3;p.push(-dz*w,.002,dx*w,dz*w,.002,-dx*w,dx*len,.006+k*.001,dz*len);uv.push(0,.42,0,.58,len/.06,.5);const slope=(.004+k*.001)/len,N=[-dx*slope,1,-dz*slope],T=[dx,slope,dz],nl=Math.hypot(...N),tl=Math.hypot(...T);for(let j=0;j<3;j++){n.push(...N.map(v=>v/nl));t.push(...T.map(v=>v/tl),1)}idx.push(base,base+2,base+1)}return {name:"needle",positions:p,normals:n,uv,tangents:t,indices:idx}}
 const needles=needleMesh();
 function groupsFor(p,enhanced){
 if(p.kind==="needle")return [needles];
 if(p.kind==="fragment")return extract(assets.leaf,6);
 if(p.kind==="leaf"){if(!enhanced)return extract(assets.leaf,0);if(p.style===2&&p.lod===0)return [assets.organic];return extract(assets.leaf,1+p.style*3+p.lod)}
 if(p.kind==="stone")return enhanced?extract(assets.sculpt,p.style*3+p.lod):extract(assets.stone,0);
 return enhanced?extract(assets.collared,1+p.lod):extract(assets.twig,0);
 }
 for(const enhanced of [false,true]){
 const groups=new Map(),stats={objects:placements.length,triangles:0,vertexSamples:0,maxContactError:0,byKind:{},boundsOutside:0};
 function append(q){const mat=materialIndex(q.name);if(!groups.has(mat))groups.set(mat,{positions:[],normals:[],uv:[],tangents:[],indices:[]});const g=groups.get(mat),base=g.positions.length/3;for(const k of ["positions","normals","uv","tangents"])g[k].push(...q[k]);for(const i of q.indices){if(i<0||i>=q.positions.length/3)throw Error("bad mesh index");g.indices.push(base+i);checks.indices++}stats.triangles+=q.indices.length/3}
 append(ground());stats.byKind.ground=128;
 for(const p of placements){const source=groupsFor(p,enhanced),c=Math.cos(p.yaw),s=Math.sin(p.yaw),rot=([x,y,z])=>[c*x-s*z,y,s*x+c*z],parts=source.map(q=>({...q,positions:Array.from({length:q.positions.length/3},(_,i)=>rot(q.positions.slice(i*3,i*3+3)).map((v,j)=>v*p.scale+[p.x,0,p.z][j])).flat(),normals:Array.from({length:q.normals.length/3},(_,i)=>rot(q.normals.slice(i*3,i*3+3))).flat(),tangents:Array.from({length:q.tangents.length/4},(_,i)=>[...rot(q.tangents.slice(i*4,i*4+3)),q.tangents[i*4+3]]).flat()}));
 const gaps=parts.flatMap(q=>Array.from({length:q.positions.length/3},(_,i)=>{const [x,y,z]=q.positions.slice(i*3,i*3+3);return y-height(x,z)})),lift=-Math.min(...gaps)+p.layer;
 for(const q of parts){for(let i=0;i<q.positions.length;i+=3){q.positions[i+1]+=lift;const [x,y,z]=q.positions.slice(i,i+3);if(Math.abs(x)>span/2||Math.abs(z)>span/2)stats.boundsOutside++;if(y-height(x,z)<p.layer-1e-9)throw Error("ground contact");stats.vertexSamples++;checks.vertices++}append(q);stats.byKind[p.kind]=(stats.byKind[p.kind]??0)+q.indices.length/3}
 stats.maxContactError=Math.max(stats.maxContactError,Math.abs(Math.min(...gaps)+lift-p.layer));
 }
 if(stats.triangles>6000||stats.boundsOutside>0)throw Error("close patch budget or bounds "+JSON.stringify(stats));
 const primitives=[];for(const [material,g] of groups){const attrs={POSITION:acc(g.positions,3,5126,34962,true),NORMAL:acc(g.normals,3,5126,34962),TEXCOORD_0:acc(g.uv,2,5126,34962),TANGENT:acc(g.tangents,4,5126,34962)};primitives.push({attributes:attrs,indices:acc(g.indices,1,5123,34963),material,mode:4})}
 const name=enhanced?"enhanced-density":"legacy-density",mesh=doc.meshes.push({name,primitives})-1;doc.scenes[0].nodes.push(doc.nodes.push({name,mesh,translation:[enhanced?.75:0,0,0]})-1);metrics.push({name,...stats,primitiveSubmissions:primitives.length});
 }
 const files=Object.fromEntries(chunks.map((b,i)=>["geometry-"+i+".bin",Uint8Array.from(b)]));doc.buffers=Object.entries(files).map(([uri,b])=>({uri,byteLength:b.length}));return {doc,files,placements,metrics,checks};
}

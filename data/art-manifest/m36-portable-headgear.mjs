// M3.6 portable headgear. Original procedural geometry; fits pinned adult head/hair data.
import {heroGltfBuilder,weldedNormals} from './hero-portable-export.mjs';
function helmetSamples(head,near,mid){
 const abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 function reader(d){const raw=d.buffers[0].uri.split(",")[1],bytes=[];for(let i=0;i<raw.length;i+=4){const [a,b,c,e]=raw.slice(i,i+4).split("").map(v=>abc.indexOf(v)),v=(a<<18)|(b<<12)|(Math.max(c,0)<<6)|Math.max(e,0);bytes.push(v>>16&255);if(c>=0)bytes.push(v>>8&255);if(e>=0)bytes.push(v&255);}if(bytes.length!==d.buffers[0].byteLength)throw Error("input bytes");const dv=new DataView(Uint8Array.from(bytes).buffer);return id=>{const a=d.accessors[id],b=d.bufferViews[a.bufferView];if(a.type!=="VEC3"||a.componentType!==5126||b.byteStride)throw Error("expected float vec3");const o=(b.byteOffset||0)+(a.byteOffset||0);return Array.from({length:a.count},(_,i)=>[0,1,2].map(j=>dv.getFloat32(o+(i*3+j)*4,true)));};}
 const p=head.meshes[0].primitives[0],read=reader(head),vertices=read(p.attributes.POSITION),targets=(p.targets||[]).map(t=>read(t.POSITION)),samples=[];
 if(targets.length>8)throw Error("morph budget");
 for(let m=0;m<2**targets.length;m++)for(let i=0;i<vertices.length;i++)samples.push({source:"head",p:vertices[i].map((v,j)=>v+targets.reduce((s,t,k)=>s+((m>>k)&1?t[i][j]:0),0))});
 for(const [name,d] of [["hairNear",near],["hairMid",mid]]){const read=reader(d);for(const mesh of d.meshes)for(const p of mesh.primitives)for(const v of read(p.attributes.POSITION))samples.push({source:name,p:v});}
 return samples;
}
export function buildHeadgear(head,near,mid,family="iron",lod="near"){
 if(!["cloth","iron","conical"].includes(family)||!["near","mid"].includes(lod))throw Error("headgear variant");
 const samples=helmetSamples(head,near,mid),center=[0,.069,.039],axis=[.115,.112,.135],high=lod==="near",segments=high?48:24,rings=high?14:8;
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a);if(l<1e-12)throw Error("zero vector");return a.map(x=>x/l);};
 const cutoff=phi=>{const c=Math.cos(phi);return family==="cloth"?1.66-.12*c:family==="iron"?1.75-.31*c:1.79-.29*c;};
 const spherical=p=>{const a=p.map((v,i)=>(v-center[i])/axis[i]),r=Math.hypot(...a);return {r,theta:r?Math.acos(Math.max(-1,Math.min(1,a[1]/r))):0,phi:Math.atan2(a[0],a[2])};};
 const crown=(theta)=>family==="conical"?1+.25*Math.max(0,Math.cos(theta))**3:1;
 let factor=1,counts={head:0,hairNear:0,hairMid:0};
 for(const s of samples){const a=spherical(s.p);if(a.theta<=cutoff(a.phi)+.095){factor=Math.max(factor,a.r/crown(a.theta));counts[s.source]++;}}
 factor+=.11; // initial allowance including tessellation sag and lining
 const thickness=family==="cloth"?.004:.0026,inner=(theta,phi)=>center.map((v,i)=>v+axis[i]*factor*crown(theta)*[Math.sin(theta)*Math.sin(phi),Math.cos(theta),Math.sin(theta)*Math.cos(phi)][i]);
 const outer=(theta,phi)=>{const q=inner(theta,phi),n=unit(q.map((v,i)=>(v-center[i])/(axis[i]*axis[i])));return q.map((v,i)=>v+n[i]*thickness);};
 const surfaces=new Map(),newSurface=name=>{const s={p:[],uv:[],ix:[],color:[]};surfaces.set(name,s);return s;};
 const shell=newSurface("shell"),lining=newSurface("lining"),edge=newSurface("rim");
 const colors={shell:family==="cloth"?[.19,.135,.08]:family==="iron"?[.32,.35,.37]:[.29,.32,.32],lining:[.12,.072,.037],rim:family==="cloth"?[.115,.075,.042]:[.24,.27,.28]};
 function vertex(s,p,u,v,color,shade=1){const i=s.p.length/3;s.p.push(...p);s.uv.push(u,v);s.color.push(...color.map(c=>c*shade));return i;}
 function ringSurface(s,fn,reverse=false){const pole=vertex(s,fn(0,0),.5,0,colors[s===shell?"shell":"lining"]);for(let r=1;r<=rings;r++)for(let j=0;j<=segments;j++){const phi=2*Math.PI*(j%segments)/segments,theta=cutoff(phi)*r/rings;vertex(s,fn(theta,phi),j/segments,r/rings,colors[s===shell?"shell":"lining"],s===shell?.92+.08*Math.cos(phi*4)**2:1);}
  function tri(a,b,c){if(reverse)s.ix.push(a,c,b);else s.ix.push(a,b,c);}
  for(let j=0;j<segments;j++)tri(pole,1+j,2+j);
  for(let r=0;r<rings-1;r++)for(let j=0;j<segments;j++){const a=1+r*(segments+1)+j,b=a+1,c=a+segments+1,d=c+1;tri(a,c,b);tri(b,c,d);}
  // Orient using the first nondegenerate top triangle; winding may vary with axis convention.
  const [a,b,c]=s.ix.slice(0,3).map(i=>s.p.slice(i*3,i*3+3)),orientation=dot(cross(sub(b,a),sub(c,a)),sub(a,center));
  if((orientation>0)===reverse)for(let k=0;k<s.ix.length;k+=3)[s.ix[k+1],s.ix[k+2]]=[s.ix[k+2],s.ix[k+1]];
 }
 ringSurface(shell,outer);ringSurface(lining,inner,true);
 for(let j=0;j<=segments;j++){const phi=2*Math.PI*(j%segments)/segments,t=cutoff(phi);vertex(edge,outer(t,phi),j/segments,0,colors.rim);vertex(edge,inner(t,phi),j/segments,1,colors.rim);}
 for(let j=0;j<segments;j++){let a=j*2,b=a+2;edge.ix.push(a,b,a+1,b,b+1,a+1);}
 // Orient rim to oppose outer shell boundary (geometric weld is audited below).
 const key=p=>p.map(x=>Math.round(x*1e7)).join(","),at=(s,i)=>s.p.slice(i*3,i*3+3);
 const start=1+(rings-1)*(segments+1),A=key(at(shell,start)),B=key(at(shell,start+1));
 const directed=(s,a,b)=>{for(let k=0;k<s.ix.length;k+=3)for(let j=0;j<3;j++)if(key(at(s,s.ix[k+j]))===a&&key(at(s,s.ix[k+(j+1)%3]))===b)return true;return false;};
 if(directed(shell,A,B)===directed(edge,A,B))for(let k=0;k<edge.ix.length;k+=3)[edge.ix[k+1],edge.ix[k+2]]=[edge.ix[k+2],edge.ix[k+1]];
 const edges=new Map();let triangles=0;
 for(const s of surfaces.values())for(let k=0;k<s.ix.length;k+=3){const ids=s.ix.slice(k,k+3),pts=ids.map(i=>at(s,i));if(Math.hypot(...cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])))<1e-10)throw Error("degenerate helmet");triangles++;for(let j=0;j<3;j++){const a=key(pts[j]),b=key(pts[(j+1)%3]),k=a<b?a+"|"+b:b+"|"+a,e=edges.get(k)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(k,e);}}
 for(const [count,orientation] of edges.values())if(count!==2||orientation!==0)throw Error("helmet manifold");
 // True ray/triangle inner-surface test for actual head and hair vertices in covered directions.
 const innerTris=[];for(let k=0;k<lining.ix.length;k+=3){const [a,b,c]=lining.ix.slice(k,k+3).map(i=>at(lining,i));innerTris.push({a:sub(a,center),e:sub(b,a),f:sub(c,a)});}
 function hit(dir){let best=Infinity;for(const tr of innerTris){const h=cross(dir,tr.f),det=dot(tr.e,h);if(Math.abs(det)<1e-11)continue;const s=tr.a.map(x=>-x),u=dot(s,h)/det;if(u< -1e-7||u>1+1e-7)continue;const q=cross(s,tr.e),v=dot(dir,q)/det;if(v< -1e-7||u+v>1+1e-7)continue;const t=dot(tr.f,q)/det;if(t>0)best=Math.min(best,t);}return best;}
 const coverage={head:{tested:0,minGapM:Infinity,uncovered:0},hairNear:{tested:0,minGapM:Infinity,uncovered:0},hairMid:{tested:0,minGapM:Infinity,uncovered:0}};
 for(const s of samples){const dir=sub(s.p,center),dist=Math.hypot(...dir),r=coverage[s.source];if(dist<1e-8)continue;const t=hit(dir.map(x=>x/dist));if(!Number.isFinite(t)){r.uncovered++;continue;}r.tested++;r.minGapM=Math.min(r.minGapM,t-dist);}
 for(const r of Object.values(coverage))if(!r.tested||r.minGapM<.001)throw Error("headgear clearance "+JSON.stringify(coverage));
 // Standalone glTF, head-local coordinates. No extra skin or duplicated head.
 const {doc,accessor,finish}=heroGltfBuilder();let vertices=0;
 for(const [name,s] of surfaces){const ids=[];for(let i=0;i<s.p.length;i+=3)ids.push(key(s.p.slice(i,i+3)));const normals=weldedNormals(s.p,s.ix,ids);vertices+=s.p.length/3;
 const mat=doc.materials.push({name:family+" "+name,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:name!=="lining"&&family!=="cloth"?.78:0,roughnessFactor:name==="lining"?.92:family==="cloth"?.85:.52},doubleSided:false})-1;
 const mesh=doc.meshes.push({name,primitives:[{attributes:{POSITION:accessor(s.p,"VEC3",5126,34962,true),NORMAL:accessor(normals,"VEC3",5126,34962),TEXCOORD_0:accessor(s.uv,"VEC2",5126,34962),COLOR_0:accessor(s.color,"VEC3",5126,34962)},indices:accessor(s.ix,"SCALAR",5123,34963),material:mat}]})-1;
 doc.scenes[0].nodes.push(doc.nodes.push({name:"M36_"+family+"_"+name,mesh})-1);}
 const audit={family,lod,vertices,triangles,manifoldEdges:edges.size,thicknessM:thickness,coverage,sampleCount:samples.length,factor};
 doc.asset.extras={m36Headgear:audit,attachment:"HeadAttachment",origin:[0,0,0],hairPolicy:"keep the tested short crop; other hairstyles require separate fit; do not hide whole head"};
 return {doc:finish(),audit};
}

// Closed decorative shoulder fasteners, anchored to existing shell faces.
export function buildShoulderRivets(base){
 const d=JSON.parse(JSON.stringify(base)),abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",raw=d.buffers[0].uri.split(",")[1],bytes=[];
 for(let i=0;i<raw.length;i+=4){const [a,b,c,e]=raw.slice(i,i+4).split("").map(v=>abc.indexOf(v)),v=a<<18|b<<12|Math.max(c,0)<<6|Math.max(e,0);bytes.push(v>>16&255);if(c>=0)bytes.push(v>>8&255);if(e>=0)bytes.push(v&255);}
 const dv=new DataView(Uint8Array.from(bytes).buffer),dims={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
 function read(id){const a=d.accessors[id],v=d.bufferViews[a.bufferView],n=dims[a.type],s=a.componentType===5126?4:2,o=(v.byteOffset||0)+(a.byteOffset||0);if(v.byteStride||![5123,5126].includes(a.componentType))throw Error("input format");return Array.from({length:a.count*n},(_,i)=>s===4?dv.getFloat32(o+i*s,true):dv.getUint16(o+i*s,true));}
 const at=(a,i,n=3)=>a.slice(i*n,i*n+n),add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.hypot(...a));
 const s={p:[],n:[],uv:[],j:[],w:[],ix:[]},anchors=[];
 // Select by actual nearest centroid in mirrored local coordinates, only outer faces.
 const plan=[["shoulders",53,[[.337,1.488,-.007],[.349,1.455,.038]]],["shoulderLames",30,[[.314,1.391,-.089],[.352,1.409,.065]]],["shoulderTrim",12,[[.365,1.346,-.054],[.375,1.329,.023]]]];
 for(const [slot,count,targets] of plan){const node=d.nodes.find(n=>n.name==="M36_Limb_"+slot);if(!node||node.skin!==0)throw Error("missing parent "+slot);
 for(const [side,p] of d.meshes[node.mesh].primitives.entries()){
 const P=read(p.attributes.POSITION),J=read(p.attributes.JOINTS_0),W=read(p.attributes.WEIGHTS_0),I=read(p.indices),sign=side===0?1:-1;
 for(const t of targets){const target=[sign*t[0],t[1],t[2]];let best=null;
 for(let f=0;f<count;f++){const ids=I.slice(f*3,f*3+3),[a,b,c]=ids.map(i=>at(P,i)),center=mul(add(add(a,b),c),1/3),dist=Math.hypot(...sub(center,target));if(!best||dist<best.dist)best={f,ids,a,b,c,center,dist};}
 const {f,ids,a,b,c,center,dist}=best;if(dist>.008)throw Error("anchor mismatch "+slot+" "+dist);
 const n=unit(cross(sub(b,a),sub(c,a))),u=unit(sub(b,a)),v=cross(n,u),radius=.0032;
 const weight=new Map();for(const i of ids)for(let k=0;k<4;k++){const j=J[i*4+k],w=W[i*4+k]/3;weight.set(j,(weight.get(j)||0)+w);}
 const weights=[...weight].filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,4);while(weights.length<4)weights.push([0,0]);const sum=weights.reduce((a,x)=>a+x[1],0);
 const start=s.p.length/3,segments=8;
 function vertex(x,y,z,normal,uv){s.p.push(...add(center,add(add(mul(u,x),mul(v,y)),mul(n,z))));s.n.push(...normal);s.uv.push(...uv);s.j.push(...weights.map(x=>x[0]));s.w.push(...weights.map(x=>x[1]/sum));return s.p.length/3-1;}
 // Closed cap: underside sits 0.7mm below its host face, dome rises 2.2mm.
 const bottom=vertex(0,0,-.0007,mul(n,-1),[.5,.5]),top=vertex(0,0,.0022,n,[.5,.5]);
 for(let layer=0;layer<2;layer++)for(let k=0;k<segments;k++){const angle=2*Math.PI*k/segments,radial=add(mul(u,Math.cos(angle)),mul(v,Math.sin(angle))),r=layer?radius*.68:radius,z=layer?.0014:-.0007;vertex(r*Math.cos(angle),r*Math.sin(angle),z,unit(add(radial,mul(n,layer?.7:-.35))),[.5+.5*Math.cos(angle),.5+.5*Math.sin(angle)]);}
 const lo=start+2,hi=lo+segments;
 for(let k=0;k<segments;k++){const next=(k+1)%segments;s.ix.push(bottom,lo+next,lo+k,lo+k,lo+next,hi+k,lo+next,hi+next,hi+k,top,hi+k,hi+next);}
 anchors.push({slot,side,face:f,center,radiusM:radius,firstTriangle:s.ix.length/3-32,triangleCount:32});
 }}
 }
 const edges=new Map();for(let k=0;k<s.ix.length;k+=3)for(let j=0;j<3;j++){const a=s.ix[k+j],b=s.ix[k+(j+1)%3],key=Math.min(a,b)+":"+Math.max(a,b),r=edges.get(key)||[0,0];r[0]++;r[1]+=a<b?1:-1;edges.set(key,r);}for(const [n,orient] of edges.values())if(n!==2||orient!==0)throw Error("rivet topology");
 function write(a,type,component=5126,target=34962,range=false){const n=dims[type],size=component===5126?4:2;while(bytes.length%4)bytes.push(0);const off=bytes.length,b=new Uint8Array(a.length*size),v=new DataView(b.buffer);a.forEach((x,i)=>{if(size===4)v.setFloat32(i*4,x,true);else v.setUint16(i*2,x,true);});for(const x of b)bytes.push(x);const bufferView=d.bufferViews.push({buffer:0,byteOffset:off,byteLength:b.length,target})-1,out={bufferView,componentType:component,count:a.length/n,type};if(range){out.min=Array(n).fill(Infinity);out.max=Array(n).fill(-Infinity);a.forEach((x,i)=>{const k=i%n,x32=Math.fround(x);out.min[k]=Math.min(out.min[k],x32);out.max[k]=Math.max(out.max[k],x32);});}return d.accessors.push(out)-1;}
 const material=d.materials.push({name:"M36 shoulder rivets",pbrMetallicRoughness:{baseColorFactor:[.31,.25,.15,1],metallicFactor:.86,roughnessFactor:.44}})-1;
 const mesh=d.meshes.push({name:"M36 shoulder rivets",primitives:[{attributes:{POSITION:write(s.p,"VEC3",5126,34962,true),NORMAL:write(s.n,"VEC3"),TEXCOORD_0:write(s.uv,"VEC2"),JOINTS_0:write(s.j,"VEC4",5123),WEIGHTS_0:write(s.w,"VEC4")},indices:write(s.ix,"SCALAR",5123,34963),material}]})-1;
 const node=d.nodes.push({name:"M36_Limb_shoulderRivets",mesh,skin:0})-1;d.scenes[d.scene||0].nodes.push(node);
 while(bytes.length%4)bytes.push(0);let enc="";for(let i=0;i<bytes.length;i+=3){const a=bytes[i],b=bytes[i+1]||0,c=bytes[i+2]||0,v=a<<16|b<<8|c;enc+=abc[v>>18&63]+abc[v>>12&63]+(i+1<bytes.length?abc[v>>6&63]:"=")+(i+2<bytes.length?abc[v&63]:"=");}d.buffers[0]={byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+enc};
 const audit={slot:"shoulderRivets",vertices:s.p.length/3,triangles:s.ix.length/3,primitives:1,rivets:anchors.length,solidEdges:edges.size,anchors};d.asset.extras={...d.asset.extras,m36Rivets:audit};return {doc:d,audit,sourceMap:[]};
}

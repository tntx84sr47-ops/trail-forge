// Closed buckle frames and tongues attached to leather tabs.
export function buildShoulderBuckles(base){
 const d=JSON.parse(JSON.stringify(base)),abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",raw=d.buffers[0].uri.split(",")[1],bytes=[];
 for(let i=0;i<raw.length;i+=4){const [a,b,c,e]=raw.slice(i,i+4).split("").map(v=>abc.indexOf(v)),v=a<<18|b<<12|Math.max(c,0)<<6|Math.max(e,0);bytes.push(v>>16&255);if(c>=0)bytes.push(v>>8&255);if(e>=0)bytes.push(v&255);}
 const dv=new DataView(Uint8Array.from(bytes).buffer),dims={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
 function read(id){const a=d.accessors[id],v=d.bufferViews[a.bufferView],n=dims[a.type],s=a.componentType===5126?4:2,o=(v.byteOffset||0)+(a.byteOffset||0);if(v.byteStride||![5123,5126].includes(a.componentType))throw Error("input format");return Array.from({length:a.count*n},(_,i)=>s===4?dv.getFloat32(o+i*s,true):dv.getUint16(o+i*s,true));}
 const at=(a,i,n=3)=>a.slice(i*n,i*n+n),add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.hypot(...a));
 const s={p:[],n:[],uv:[],j:[],w:[],ix:[]},anchors=[];
 const links=d.asset.extras?.m36Links?.anchors,hostNode=d.nodes.find(n=>n.name==="M36_Limb_shoulderLinks");if(!hostNode||links?.length!==4)throw Error("missing links");
 const p=d.meshes[hostNode.mesh].primitives[0],P=read(p.attributes.POSITION),J=read(p.attributes.JOINTS_0),W=read(p.attributes.WEIGHTS_0),I=read(p.indices);
 for(const [index,link] of links.entries()){
 const f=link.firstTriangle+4*8+4,ids=I.slice(f*3,f*3+6),a=at(P,ids[0]),b=at(P,ids[1]),c=at(P,ids[2]),q=at(P,ids[4]);
 const center=mul(add(add(a,b),add(c,q)),.25),u=unit(sub(b,a)),t=unit(sub(c,a)),n=unit(cross(u,t)),axis=unit(cross(n,u)),weight=new Map();
 for(const i of [ids[0],ids[1],ids[2],ids[4]])for(let k=0;k<4;k++)weight.set(J[i*4+k],(weight.get(J[i*4+k])||0)+W[i*4+k]/4);
 const ws=[...weight].filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,4);while(ws.length<4)ws.push([0,0]);const total=ws.reduce((s,x)=>s+x[1],0);
 const first=s.ix.length/3,start=s.p.length/3;
 function vertex(x,y,z,normal){s.p.push(...add(center,add(add(mul(u,x),mul(axis,y)),mul(n,z))));s.n.push(...normal);s.uv.push(x/.014+.5,y/.012+.5);s.j.push(...ws.map(x=>x[0]));s.w.push(...ws.map(x=>x[1]/total));}
 const corners=(x,y)=>[[-x,-y],[x,-y],[x,y],[-x,y]];
 for(const z of [-.00045,.00155])for(const inner of [false,true])for(const [x,y] of corners(inner?.0037:.0065,inner?.0037:.006))vertex(x,y,z,mul(n,z>0?1:-1));
 for(let k=0;k<4;k++){const j=(k+1)%4,O=start+k,Q=start+j,H=start+4+k,K=start+4+j,T=O+8,U=Q+8,V=H+8,X=K+8;
 s.ix.push(T,U,V,U,X,V,O,H,Q,Q,H,K,O,Q,T,Q,U,T,H,V,K,K,V,X);}
 const frameCount=s.ix.length/3-first,tipStart=s.p.length/3;
 for(const z of [.0007,.0018])for(const [x,y] of [[-.00075,-.0043],[.00075,-.0043],[.00065,.0028],[-.00065,.0028]])vertex(x,y,z,mul(n,z>.001?1:-1));
 const B=tipStart;for(const i of [0,2,1,0,3,2,4,5,6,4,6,7,0,1,4,1,5,4,1,2,5,2,6,5,2,3,6,3,7,6,3,0,7,0,4,7])s.ix.push(B+i);
 anchors.push({index,firstTriangle:first,triangleCount:s.ix.length/3-first,frameCount,linkFirstTriangle:link.firstTriangle,linkTriangleCount:link.triangleCount,center});
 }
 // Check positive signed volume of each closed component before splitting face normals.
 const volumes=[];for(const a of anchors){for(const [first,count] of [[a.firstTriangle,a.frameCount],[a.firstTriangle+a.frameCount,a.triangleCount-a.frameCount]]){let volume=0;for(let k=first*3;k<(first+count)*3;k+=3){const [p,q,r]=s.ix.slice(k,k+3).map(i=>sub(at(s.p,i),a.center));volume+=p.reduce((t,x,j)=>t+x*cross(q,r)[j],0)/6;}if(!(volume>0))throw Error("buckle winding");volumes.push(volume);}}
 const old={...s};for(const k of ["p","n","uv","j","w","ix"])s[k]=[];
 for(let k=0;k<old.ix.length;k+=3){const ids=old.ix.slice(k,k+3),[a,b,c]=ids.map(i=>at(old.p,i)),u=unit(sub(b,a)),n=unit(cross(sub(b,a),sub(c,a))),v=cross(n,u);for(const i of ids){const q=at(old.p,i),p=sub(q,a);s.ix.push(s.p.length/3);s.p.push(...q);s.n.push(...n);s.uv.push(p.reduce((t,x,j)=>t+x*u[j],0)/.01,p.reduce((t,x,j)=>t+x*v[j],0)/.01);s.j.push(...at(old.j,i,4));s.w.push(...at(old.w,i,4));}}
 const edges=new Map();for(let k=0;k<s.ix.length;k+=3)for(let j=0;j<3;j++){const a=s.ix[k+j],b=s.ix[k+(j+1)%3],ka=at(s.p,a).map(x=>Math.round(x*1e7)).join(","),kb=at(s.p,b).map(x=>Math.round(x*1e7)).join(","),key=ka<kb?ka+"|"+kb:kb+"|"+ka,r=edges.get(key)||[0,0];r[0]++;r[1]+=ka<kb?1:-1;edges.set(key,r);}for(const [n,orient] of edges.values())if(n!==2||orient!==0)throw Error("buckle topology");
 function write(a,type,component=5126,target=34962,range=false){const n=dims[type],size=component===5126?4:2;while(bytes.length%4)bytes.push(0);const off=bytes.length,b=new Uint8Array(a.length*size),v=new DataView(b.buffer);a.forEach((x,i)=>{if(size===4)v.setFloat32(i*4,x,true);else v.setUint16(i*2,x,true);});for(const x of b)bytes.push(x);const bufferView=d.bufferViews.push({buffer:0,byteOffset:off,byteLength:b.length,target})-1,out={bufferView,componentType:component,count:a.length/n,type};if(range){out.min=Array(n).fill(Infinity);out.max=Array(n).fill(-Infinity);a.forEach((x,i)=>{const k=i%n,x32=Math.fround(x);out.min[k]=Math.min(out.min[k],x32);out.max[k]=Math.max(out.max[k],x32);});}return d.accessors.push(out)-1;}
 const material=d.materials.push({name:"M36 shoulder buckles",pbrMetallicRoughness:{baseColorFactor:[.31,.25,.15,1],metallicFactor:.86,roughnessFactor:.44}})-1;
 const mesh=d.meshes.push({name:"M36 shoulder buckles",primitives:[{attributes:{POSITION:write(s.p,"VEC3",5126,34962,true),NORMAL:write(s.n,"VEC3"),TEXCOORD_0:write(s.uv,"VEC2"),JOINTS_0:write(s.j,"VEC4",5123),WEIGHTS_0:write(s.w,"VEC4")},indices:write(s.ix,"SCALAR",5123,34963),material}]})-1;
 const node=d.nodes.push({name:"M36_Limb_shoulderBuckles",mesh,skin:0})-1;d.scenes[d.scene||0].nodes.push(node);
 while(bytes.length%4)bytes.push(0);let enc="";for(let i=0;i<bytes.length;i+=3){const a=bytes[i],b=bytes[i+1]||0,c=bytes[i+2]||0,v=a<<16|b<<8|c;enc+=abc[v>>18&63]+abc[v>>12&63]+(i+1<bytes.length?abc[v>>6&63]:"=")+(i+2<bytes.length?abc[v&63]:"=");}d.buffers[0]={byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+enc};
 const audit={slot:"shoulderBuckles",vertices:s.p.length/3,triangles:s.ix.length/3,primitives:1,buckles:anchors.length,volumes,solidEdges:edges.size,anchors};d.asset.extras={...d.asset.extras,m36Buckles:audit};return {doc:d,audit,sourceMap:[]};
}

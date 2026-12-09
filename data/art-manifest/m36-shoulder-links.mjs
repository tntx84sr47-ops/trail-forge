// Closed skinned leather connector tabs between actual host triangles.
export function buildShoulderLinks(base,arch=.018){
 const d=JSON.parse(JSON.stringify(base)),abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",raw=d.buffers[0].uri.split(",")[1],bytes=[];
 for(let i=0;i<raw.length;i+=4){const [a,b,c,e]=raw.slice(i,i+4).split("").map(v=>abc.indexOf(v)),v=a<<18|b<<12|Math.max(c,0)<<6|Math.max(e,0);bytes.push(v>>16&255);if(c>=0)bytes.push(v>>8&255);if(e>=0)bytes.push(v&255);}
 const dv=new DataView(Uint8Array.from(bytes).buffer),dims={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
 function read(id){const a=d.accessors[id],v=d.bufferViews[a.bufferView],n=dims[a.type],s=a.componentType===5126?4:2,o=(v.byteOffset||0)+(a.byteOffset||0);if(v.byteStride||![5123,5126].includes(a.componentType))throw Error("input format");return Array.from({length:a.count*n},(_,i)=>s===4?dv.getFloat32(o+i*s,true):dv.getUint16(o+i*s,true));}
 const at=(a,i,n=3)=>a.slice(i*n,i*n+n),add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.hypot(...a));
 const s={p:[],n:[],uv:[],j:[],w:[],ix:[]},anchors=[];
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),mix=(a,b,t)=>add(mul(a,1-t),mul(b,t));
 function host(slot,side,target){const node=d.nodes.find(n=>n.name==="M36_Limb_"+slot),p=d.meshes[node.mesh].primitives[side],P=read(p.attributes.POSITION),J=read(p.attributes.JOINTS_0),W=read(p.attributes.WEIGHTS_0),I=read(p.indices);let best;
 for(let f=0;f<12;f++){const ids=I.slice(f*3,f*3+3),[a,b,c]=ids.map(i=>at(P,i)),center=mul(add(add(a,b),c),1/3),dist=Math.hypot(...sub(center,target));if(!best||dist<best.dist){const n=unit(cross(sub(b,a),sub(c,a))),weights=new Map();for(const i of ids)for(let k=0;k<4;k++){const j=J[i*4+k];weights.set(j,(weights.get(j)||0)+W[i*4+k]/3);}best={slot,side,face:f,center,n,weights,dist};}}if(best.dist>.009)throw Error("host drift");return best;}
 function weights(a,b,t){const m=new Map();for(const [j,w] of a.weights)m.set(j,w*(1-t));for(const [j,w] of b.weights)m.set(j,(m.get(j)||0)+w*t);const r=[...m].filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,4);while(r.length<4)r.push([0,0]);const sum=r.reduce((s,x)=>s+x[1],0);return r.map(([j,w])=>[j,w/sum]);}
 for(const side of [0,1]){const sign=side?-1:1;
 for(const [lo,hi] of [[[.352,1.283,-.037],[.379,1.338,-.018]],[[.336,1.281,.049],[.351,1.332,.064]]]){
 const a=host("shoulderStraps",side,[sign*lo[0],lo[1],lo[2]]),b=host("shoulderTrim",side,[sign*hi[0],hi[1],hi[2]]);
 const start=s.p.length/3,first=s.ix.length/3,steps=8;
 const center=t=>add(mix(a.center,b.center,t),mul(unit(mix(a.n,b.n,t)),arch*Math.sin(Math.PI*t)-.00045));
 for(let k=0;k<=steps;k++){const t=k/steps,c=center(t),n=unit(mix(a.n,b.n,t)),tangent=unit(sub(center(Math.min(1,t+.001)),center(Math.max(0,t-.001)))),u=unit(cross(n,tangent)),out=unit(cross(tangent,u)),ws=weights(a,b,t);
 for(const [x,y] of [[-.0045,-.0009],[.0045,-.0009],[.0045,.0009],[-.0045,.0009]]){s.p.push(...add(c,add(mul(u,x),mul(out,y))));s.n.push(...unit(add(mul(u,Math.sign(x)),mul(out,Math.sign(y)))));s.uv.push(x/.009+.5,t);s.j.push(...ws.map(x=>x[0]));s.w.push(...ws.map(x=>x[1]));}}
 for(let k=0;k<steps;k++)for(let j=0;j<4;j++){const a=start+k*4+j,b=start+k*4+(j+1)%4,c=a+4,e=b+4;s.ix.push(a,b,c,b,e,c);}
 s.ix.push(start,start+2,start+1,start,start+3,start+2);const end=start+steps*4;s.ix.push(end,end+1,end+2,end,end+2,end+3);
 let volume=0;for(let k=first*3;k<s.ix.length;k+=3){const [p,q,r]=s.ix.slice(k,k+3).map(i=>sub(at(s.p,i),a.center));volume+=dot(p,cross(q,r))/6;}if(!(volume>0))throw Error("link winding");
 anchors.push({side,firstTriangle:first,triangleCount:s.ix.length/3-first,volumeM3:volume,hosts:[a,b].map(({slot,side,face,center})=>({slot,side,face,center}))});
 }}
 // Split UV seams by surface; keep triangle order for exact attachment provenance.
 const old={...s},remap=new Map();for(const k of ['p','n','uv','j','w','ix'])s[k]=[];
 for(let k=0;k<old.ix.length;k+=3){const local=(k/3)%68,wall=local<64?Math.floor((local%8)/2):local<66?4:5;for(const i of old.ix.slice(k,k+3)){const id=i+':'+wall;let n=remap.get(id);if(n===undefined){n=s.p.length/3;remap.set(id,n);for(const [key,dim] of [['p',3],['n',3],['j',4],['w',4]])s[key].push(...at(old[key],i,dim));const corner=i%4,t=Math.floor((i%36)/4)/8;const uv=wall<4?[corner===wall?0:1,t]:[[0,0],[1,0],[1,1],[0,1]][corner];s.uv.push(...uv);}s.ix.push(n);}}
 let degenerateUVFaces=0;for(let k=0;k<s.ix.length;k+=3){const [a,b,c]=s.ix.slice(k,k+3).map(i=>at(s.uv,i,2));if(Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))<1e-10)degenerateUVFaces++;}if(degenerateUVFaces)throw Error('link UV');
 const edges=new Map();for(let k=0;k<s.ix.length;k+=3)for(let j=0;j<3;j++){const a=s.ix[k+j],b=s.ix[k+(j+1)%3],ka=at(s.p,a).map(x=>Math.round(x*1e7)).join(","),kb=at(s.p,b).map(x=>Math.round(x*1e7)).join(","),key=ka<kb?ka+"|"+kb:kb+"|"+ka,r=edges.get(key)||[0,0];r[0]++;r[1]+=ka<kb?1:-1;edges.set(key,r);}for(const [n,orient] of edges.values())if(n!==2||orient!==0)throw Error("link topology");
 function write(a,type,component=5126,target=34962,range=false){const n=dims[type],size=component===5126?4:2;while(bytes.length%4)bytes.push(0);const off=bytes.length,b=new Uint8Array(a.length*size),v=new DataView(b.buffer);a.forEach((x,i)=>{if(size===4)v.setFloat32(i*4,x,true);else v.setUint16(i*2,x,true);});for(const x of b)bytes.push(x);const bufferView=d.bufferViews.push({buffer:0,byteOffset:off,byteLength:b.length,target})-1,out={bufferView,componentType:component,count:a.length/n,type};if(range){out.min=Array(n).fill(Infinity);out.max=Array(n).fill(-Infinity);a.forEach((x,i)=>{const k=i%n,x32=Math.fround(x);out.min[k]=Math.min(out.min[k],x32);out.max[k]=Math.max(out.max[k],x32);});}return d.accessors.push(out)-1;}
 const material=d.materials.push({name:"M36 shoulderLinks",pbrMetallicRoughness:{baseColorFactor:[.105,.049,.019,1],metallicFactor:0,roughnessFactor:.83}})-1;
 const mesh=d.meshes.push({name:"M36 shoulderLinks",primitives:[{attributes:{POSITION:write(s.p,"VEC3",5126,34962,true),NORMAL:write(s.n,"VEC3"),TEXCOORD_0:write(s.uv,"VEC2"),JOINTS_0:write(s.j,"VEC4",5123),WEIGHTS_0:write(s.w,"VEC4")},indices:write(s.ix,"SCALAR",5123,34963),material}]})-1;
 const node=d.nodes.push({name:"M36_Limb_shoulderLinks",mesh,skin:0})-1;d.scenes[d.scene||0].nodes.push(node);
 while(bytes.length%4)bytes.push(0);let enc="";for(let i=0;i<bytes.length;i+=3){const a=bytes[i],b=bytes[i+1]||0,c=bytes[i+2]||0,v=a<<16|b<<8|c;enc+=abc[v>>18&63]+abc[v>>12&63]+(i+1<bytes.length?abc[v>>6&63]:"=")+(i+2<bytes.length?abc[v&63]:"=");}d.buffers[0]={byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+enc};
 const audit={slot:"shoulderLinks",archM:arch,vertices:s.p.length/3,triangles:s.ix.length/3,primitives:1,links:anchors.length,degenerateUVFaces,solidEdges:edges.size,anchors};d.asset.extras={...d.asset.extras,m36Links:audit};return {doc:d,audit,sourceMap:[]};
}

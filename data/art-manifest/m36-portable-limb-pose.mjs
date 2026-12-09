// CPU skinning comparison against exact source vertices and source face orientations.
export function auditLimbPoses(base,result){
 const d=result.doc,abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",str=d.buffers[0].uri.split(",")[1],bytes=new Uint8Array(d.buffers[0].byteLength);let pos=0;
 for(let i=0;i<str.length;i+=4){const a=abc.indexOf(str[i]),b=abc.indexOf(str[i+1]),c=abc.indexOf(str[i+2]),e=abc.indexOf(str[i+3]),v=(a<<18)|(b<<12)|(Math.max(c,0)<<6)|Math.max(e,0);bytes[pos++]=v>>16&255;if(c>=0)bytes[pos++]=v>>8&255;if(e>=0)bytes[pos++]=v&255;}if(pos!==bytes.length)throw Error("buffer");
 const dv=new DataView(bytes.buffer),cache=new Map(),dims={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
 function read(id){if(cache.has(id))return cache.get(id);const a=d.accessors[id],b=d.bufferViews[a.bufferView],n=dims[a.type],s=a.componentType===5126?4:2,off=(b.byteOffset||0)+(a.byteOffset||0);if(b.byteStride||![5123,5126].includes(a.componentType))throw Error("accessor format");const v=Array.from({length:a.count*n},(_,i)=>s===4?dv.getFloat32(off+i*s,true):dv.getUint16(off+i*s,true));cache.set(id,v);return v;}
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
 const rot=(q,p)=>{const t=mul(cross(q.slice(0,3),p),2);return add(add(p,mul(t,q[3])),cross(q.slice(0,3),t));};
 const qnorm=q=>mul(q,1/Math.hypot(...q));
 function slerp(a,b,t){let v=dot(a,b);if(v<0){v=-v;b=mul(b,-1);}if(v>.9995)return qnorm(add(mul(a,1-t),mul(b,t)));const w=Math.acos(Math.max(-1,Math.min(1,v))),s=Math.sin(w);return add(mul(a,Math.sin((1-t)*w)/s),mul(b,Math.sin(t*w)/s));}
 const skin=d.skins[0],parents=new Map();d.nodes.forEach((n,i)=>(n.children||[]).forEach(k=>parents.set(k,i)));
 const ib=read(skin.inverseBindMatrices);for(let j=0;j<skin.joints.length;j++){const a=ib.slice(j*16,j*16+16);if([0,5,10,15].some(k=>Math.abs(a[k]-1)>1e-6)||[1,2,3,4,6,7,8,9,11].some(k=>Math.abs(a[k])>1e-6))throw Error("nontranslation bind");}

 function vertexData(p){const a=read(p.attributes.POSITION),j=read(p.attributes.JOINTS_0),w=read(p.attributes.WEIGHTS_0),n=read(p.attributes.NORMAL);return Array.from({length:a.length/3},(_,i)=>({p:a.slice(i*3,i*3+3),j:j.slice(i*4,i*4+4),w:w.slice(i*4,i*4+4),n:n.slice(i*3,i*3+3)}));}
 const mesh=d.meshes[d.meshes.length-1],parts=mesh.primitives.map((p,i)=>{
  const m=result.sourceMap[i],body=vertexData(d.meshes[0].primitives[m.sourcePrimitive]),armor=vertexData(p),indices=read(p.indices),source=m.vertexIds.map(j=>body[j]);
  if(armor.length!==source.length)throw Error("source count");
  for(let i=0;i<armor.length;i++)if(armor[i].j.some((x,j)=>x!==source[i].j[j])||armor[i].w.some((x,j)=>x!==source[i].w[j]))throw Error("source skin weights changed");
  return {armor,source,indices};
 });
 function transforms(clip,time){const locals=d.nodes.map(n=>({t:n.translation||[0,0,0],q:n.rotation||[0,0,0,1]}));for(const c of clip.channels){const s=clip.samplers[c.sampler],times=read(s.input),v=read(s.output),n=c.target.path==="rotation"?4:3;let i=0;while(i+1<times.length-1&&times[i+1]<time)i++;const j=Math.min(i+1,times.length-1),f=j===i?0:Math.max(0,Math.min(1,(time-times[i])/(times[j]-times[i]))),a=v.slice(i*n,i*n+n),b=v.slice(j*n,j*n+n);if(n===4)locals[c.target.node].q=slerp(a,b,f);else locals[c.target.node].t=add(mul(a,1-f),mul(b,f));}
 const worlds=new Map();function world(i){if(worlds.has(i))return worlds.get(i);const x=locals[i],p=parents.get(i);const w=p===undefined?x:{q:qmul(world(p).q,x.q),t:add(world(p).t,rot(world(p).q,x.t))};worlds.set(i,w);return w;}
 return skin.joints.map((i,j)=>{const w=world(i);return {q:w.q,t:add(w.t,rot(w.q,ib.slice(j*16+12,j*16+15)))};});}
 function deform(v,T){let p=[0,0,0];for(let j=0;j<4;j++)if(v.w[j]>0){const a=T[v.j[j]];p=add(p,mul(add(rot(a.q,v.p),a.t),v.w[j]));}return p;}

 const reports=[];
 for(const clip of d.animations){
  const times=read(clip.samplers[0].input),duration=times[times.length-1],frames=17;
  let minProjectedGapM=Infinity,minDistanceM=Infinity,maxDistanceM=0,minFaceCos=1,negative=0,reversed=0,vertexComparisons=0,faceComparisons=0,degenerateFaces=0;
  for(let f=0;f<frames;f++){
   const T=transforms(clip,duration*f/(frames-1));
   for(const {armor,source,indices} of parts){
    const A=armor.map(v=>deform(v,T)),B=source.map(v=>deform(v,T));
    for(let i=0;i<A.length;i++){
     const s=source[i];let normal=[0,0,0];for(let j=0;j<4;j++)if(s.w[j]>0)normal=add(normal,mul(rot(T[s.j[j]].q,s.n),s.w[j]));
     const delta=sub(A[i],B[i]),len=Math.hypot(...delta),nl=Math.hypot(...normal);if(nl<1e-8)throw Error("collapsed normal");
     const gap=dot(delta,normal)/nl;minProjectedGapM=Math.min(minProjectedGapM,gap);minDistanceM=Math.min(minDistanceM,len);maxDistanceM=Math.max(maxDistanceM,len);if(gap<=0)negative++;vertexComparisons++;
    }
    for(let k=0;k<indices.length;k+=3){const [a,b,c]=indices.slice(k,k+3),u=cross(sub(B[b],B[a]),sub(B[c],B[a])),v=cross(sub(A[b],A[a]),sub(A[c],A[a])),lu=Math.hypot(...u),lv=Math.hypot(...v);if(lu<1e-10||lv<1e-10){degenerateFaces++;continue;}const cos=dot(u,v)/(lu*lv);minFaceCos=Math.min(minFaceCos,cos);if(cos<=0)reversed++;faceComparisons++;}
   }
  }
  reports.push({clip:clip.name,frames,vertexComparisons,faceComparisons,minProjectedGapM,minDistanceM,maxDistanceM,minFaceCos,negativeProjectedGapCount:negative,reversedFaceCount:reversed,degenerateFaces});
 }
 return {slot:result.audit.slot,reports,method:"exact corresponding source vertices and animated source-face normals; not full collision detection or visual acceptance"};
}

// M3.6: portable source-fitted limb overlays; no external dependencies.
export function buildLimbEquipment(base,slot,profile='original'){
 if(!['original','short-cuff','seam-fit'].includes(profile))throw Error('unknown limb profile');
 const specs={
 shoulderStraps:{source:0,offset:.012,metal:false,select:p=>Math.abs(p[0])>.28&&p[1]>1.24&&p[1]<1.31,color:[.12,.064,.028]},
 shoulderLames:{source:0,offset:.022,metal:true,select:p=>Math.abs(p[0])>.28&&p[1]>1.31&&p[1]<1.43,color:[.34,.36,.37]},
 shoulderTrim:{source:0,offset:.029,metal:true,select:p=>Math.abs(p[0])>.28&&p[1]>1.31&&p[1]<1.375,color:[.31,.27,.18]},
 shoulders:{source:0,offset:.015,metal:true,select:p=>Math.abs(p[0])>.28&&p[1]>1.31&&p[1]<1.54,color:[.30,.32,.33]},
  gloves:{source:1,offset:.0016,metal:false,select:p=>Math.abs(p[0])>.25&&p[1]<(profile==='seam-fit'?.86:profile==='short-cuff'?.89:.92),color:[.115,.072,.038]},
  bracers:{source:0,offset:.006,metal:true,select:p=>Math.abs(p[0])>.25&&p[1]>.91&&p[1]<1.115&&p[2]<.012,color:[.29,.31,.32]},
  greaves:{source:0,offset:.008,metal:true,select:p=>Math.abs(p[0])>.023&&p[1]>(profile==='seam-fit'?.22:.195)&&p[1]<.48&&p[2]>-.025,color:[.31,.33,.34]},
  boots:{source:2,offset:.0028,metal:false,select:p=>p[1]>.037&&p[1]<(profile==='seam-fit'?.13:profile==='short-cuff'?.165:.1951),color:[.105,.065,.033]}
 };
 const spec=specs[slot];if(!spec)throw Error("unknown slot");
 const d=JSON.parse(JSON.stringify(base)),skin=d.skins[0],p0=d.meshes[0].primitives[spec.source];
 if(skin.joints.length!==44||d.nodes[0].name!=="HeroBody")throw Error("rig mismatch");
 const abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",raw=d.buffers[0].uri.split(",")[1],bytes=[];
 for(let i=0;i<raw.length;i+=4){const [a,b,c,e]=raw.slice(i,i+4).split("").map(v=>abc.indexOf(v)),v=(a<<18)|(b<<12)|(Math.max(c,0)<<6)|Math.max(e,0);bytes.push(v>>16&255);if(c>=0)bytes.push(v>>8&255);if(e>=0)bytes.push(v&255);}
 if(bytes.length!==d.buffers[0].byteLength)throw Error("base buffer");
 const dv=new DataView(Uint8Array.from(bytes).buffer),dims={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
 function read(id){const a=d.accessors[id],v=d.bufferViews[a.bufferView],n=dims[a.type],s=a.componentType===5126?4:2,o=(v.byteOffset||0)+(a.byteOffset||0);if(v.byteStride||![5123,5126].includes(a.componentType))throw Error("format");return Array.from({length:a.count*n},(_,i)=>s===4?dv.getFloat32(o+i*s,true):dv.getUint16(o+i*s,true));}
 const p=read(p0.attributes.POSITION),n=read(p0.attributes.NORMAL),uv=read(p0.attributes.TEXCOORD_0),j=read(p0.attributes.JOINTS_0),w=read(p0.attributes.WEIGHTS_0),ix=read(p0.indices),at=(a,i,s=3)=>a.slice(i*s,i*s+s);
 const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a);
 const surfaces=[],sourceMap=[],sideCounts={L:0,R:0};let minGap=Infinity,maxGap=0,minFaceCos=1,skipped=0,solidEdges=0,wornVertices=0,wallFaces=0,degenerateUVFaces=0;
 // The source carries UV seams and disconnected hand digits. Keep exact per-vertex weights;
 // no welding across anatomical components and no assumption that the source is a manifold.
 for(const sign of [1,-1]){
  const ids=[],index=[],faceIds=[],map=new Map();
  for(let k=0;k<ix.length;k+=3){const face=ix.slice(k,k+3);if(!face.every(i=>at(p,i)[0]*sign>0&&spec.select(at(p,i))))continue;faceIds.push(k/3);for(const i of face){if(!map.has(i)){map.set(i,ids.length);ids.push(i);}index.push(map.get(i));}}
  if(!index.length)throw Error("empty slot");
  const side=sign>0?"L":"R",s={p:[],n:[],uv:[],j:[],w:[],c:[],ix:index};
  for(const i of ids){const v=at(p,i),normal=at(n,i),l=len(normal);if(l<.99||l>1.01)throw Error("source normal");
   // Different material thickness along finger pads and over the shin; no arbitrary scaling of joints.
   const offset=spec.offset*(slot==="gloves"?(v[1]<.80?.85:1):slot==="greaves"?(v[1]<.24?.8:1):1);
   const q=v.map((x,k)=>x+normal[k]*offset/l),delta=dot(sub(q,v),normal)/l;
   minGap=Math.min(minGap,delta);maxGap=Math.max(maxGap,delta);
   s.p.push(...q);s.n.push(...normal.map(x=>x/l));s.uv.push(...at(uv,i,2));s.j.push(...at(j,i,4));s.w.push(...at(w,i,4));
   const shade=slot==="boots"?.84+.16*Math.cos(v[1]*80)**2:slot==="gloves"?.82+.18*Math.cos(v[1]*110)**2:.9+.1*Math.cos(v[1]*65)**2;
   s.c.push(...spec.color.map(x=>x*shade));
  }
  // Offset copies can invert tiny source triangles; reject rather than silently emit them.
  const good=[];for(let k=0;k<index.length;k+=3){const [a,b,c]=index.slice(k,k+3),P=[a,b,c].map(i=>at(p,ids[i])),Q=[a,b,c].map(i=>at(s.p,i)),u=cross(sub(P[1],P[0]),sub(P[2],P[0])),v=cross(sub(Q[1],Q[0]),sub(Q[2],Q[0]));if(len(u)<1e-10||len(v)<1e-10){skipped++;continue;}const cos=dot(u,v)/(len(u)*len(v));if(cos<=0){skipped++;continue;}minFaceCos=Math.min(minFaceCos,cos);good.push(a,b,c);}
  if(skipped)throw Error("invalid offset faces "+skipped);
  s.ix=good;
  if(["shoulders","shoulderLames","shoulderTrim","shoulderStraps"].includes(slot)){
   const count=s.p.length/3,thickness=slot==='shoulderStraps'?.002:.003,edges=new Map(),key=i=>at(s.p,i).map(x=>Math.round(x*1e6)).join(",");
   for(let k=0;k<good.length;k+=3)for(let j=0;j<3;j++){const a=good[k+j],b=good[k+(j+1)%3],ka=key(a),kb=key(b),k2=ka<kb?ka+"|"+kb:kb+"|"+ka,entry=edges.get(k2)||[];entry.push({a,b,ka,kb});edges.set(k2,entry);}
   for(const group of edges.values())if(group.length>2||group.length===2&&group[0].ka===group[1].ka)throw Error("shoulder source topology");
   // Modest edge polish on exterior vertices and darker recesses. No geometry displacement.
   const border=new Set();for(const group of edges.values())if(group.length===1){border.add(group[0].ka);border.add(group[0].kb);}
   for(let i=0;i<count;i++){const q=at(s.p,i),rim=border.has(key(i)),grain=.97+.06*(.5+.5*Math.sin(q[0]*417+q[1]*269+q[2]*631)),polish=rim?(slot==='shoulderStraps'?1.06:1.13):1;for(let j=0;j<3;j++)s.c[i*3+j]=Math.min(1,s.c[i*3+j]*grain*polish);if(rim)wornVertices++;}

   for(let i=0;i<count;i++){const q=at(s.p,i),n=at(s.n,i);s.p.push(...q.map((x,j)=>x-n[j]*thickness));s.n.push(...n.map(x=>-x));s.uv.push(...at(s.uv,i,2));s.j.push(...at(s.j,i,4));s.w.push(...at(s.w,i,4));s.c.push(...at(s.c,i).map(x=>x*.7));}
   const ix=[...good];for(let k=0;k<good.length;k+=3)ix.push(good[k]+count,good[k+2]+count,good[k+1]+count);
   // Independent wall vertices provide non-degenerate physical-scale UVs and crisp edges.
   for(const group of edges.values())if(group.length===1){const {a,b}=group[0],start=s.p.length/3,width=len(sub(at(s.p,a),at(s.p,b)))/.05,height=thickness/.05;
    for(const [i,u,v] of [[b,width,0],[a,0,0],[a+count,0,height],[b+count,width,height]]){s.p.push(...at(s.p,i));s.n.push(...at(s.n,i));s.uv.push(u,v);s.j.push(...at(s.j,i,4));s.w.push(...at(s.w,i,4));s.c.push(...at(s.c,i).map(x=>x*(slot==='shoulderStraps'?.8:.92)));}
    ix.push(start,start+1,start+2,start,start+2,start+3);wallFaces+=2;
   }
   s.ix=ix;
   for(let k=0;k<ix.length;k+=3){const [a,b,c]=ix.slice(k,k+3).map(i=>at(s.uv,i,2));if(Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))<1e-10)degenerateUVFaces++;}
   const check=new Map();for(let k=0;k<ix.length;k+=3)for(let j=0;j<3;j++){const a=key(ix[k+j]),b=key(ix[k+(j+1)%3]),id=a<b?a+"|"+b:b+"|"+a,entry=check.get(id)||[0,0];entry[0]++;entry[1]+=a<b?1:-1;check.set(id,entry);}
   for(const [n,orientation] of check.values())if(n!==2||orientation!==0)throw Error("shoulder solid topology");
   solidEdges+=check.size;
   // Area-weighted normal approximation on each layer; side walls share perimeter vertices.
   const nn=Array(s.p.length).fill(0);for(let k=0;k<ix.length;k+=3){const [a,b,c]=ix.slice(k,k+3),q=cross(sub(at(s.p,b),at(s.p,a)),sub(at(s.p,c),at(s.p,a)));if(len(q)<1e-10)throw Error("shoulder degenerate");for(const id of [a,b,c])for(let j=0;j<3;j++)nn[id*3+j]+=q[j];}
   for(let i=0;i<s.p.length/3;i++){const q=at(nn,i),n=len(q);if(n<1e-10)throw Error("shoulder normal");for(let j=0;j<3;j++)s.n[i*3+j]=q[j]/n;}
  }
  sideCounts[side]=s.ix.length/3;
  if(!["shoulders","shoulderLames","shoulderTrim","shoulderStraps"].includes(slot))sourceMap.push({side,sourcePrimitive:spec.source,vertexIds:ids,faceIds});
  surfaces.push(s);
 }
 if(sideCounts.L!==sideCounts.R)throw Error("asymmetric source count");
 function write(a,type,component=5126,target=34962,range=false){const n=dims[type],size=component===5126?4:2;while(bytes.length%4)bytes.push(0);const off=bytes.length,b=new Uint8Array(a.length*size),v=new DataView(b.buffer);
  a.forEach((x,i)=>{if(!Number.isFinite(x))throw Error("nonfinite");if(size===4)v.setFloat32(i*4,x,true);else{if(!Number.isInteger(x)||x<0||x>65535)throw Error("index");v.setUint16(i*2,x,true);}});for(const x of b)bytes.push(x);
  const bufferView=d.bufferViews.push({buffer:0,byteOffset:off,byteLength:b.length,target})-1,out={bufferView,componentType:component,count:a.length/n,type};
  if(range){out.min=Array(n).fill(Infinity);out.max=Array(n).fill(-Infinity);a.forEach((x,i)=>{const j=i%n,v=Math.fround(x);out.min[j]=Math.min(out.min[j],v);out.max[j]=Math.max(out.max[j],v);});}return d.accessors.push(out)-1;}
 const material=d.materials.push({name:"M36 "+slot,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:slot==='shoulderTrim'?.68:spec.metal?.72:0,roughnessFactor:slot==='shoulderTrim'?.62:slot==='shoulderLames'?.48:spec.metal?.55:.82},doubleSided:false})-1;
 const primitives=surfaces.map(s=>({attributes:{POSITION:write(s.p,"VEC3",5126,34962,true),NORMAL:write(s.n,"VEC3"),TEXCOORD_0:write(s.uv,"VEC2"),COLOR_0:write(s.c,"VEC3"),JOINTS_0:write(s.j,"VEC4",5123),WEIGHTS_0:write(s.w,"VEC4")},indices:write(s.ix,"SCALAR",5123,34963),material}));
 const mesh=d.meshes.push({name:"M36 "+slot,primitives})-1,node=d.nodes.push({name:"M36_Limb_"+slot,mesh,skin:0})-1;
 d.scenes[d.scene||0].nodes.push(node);while(bytes.length%4)bytes.push(0);let enc="";for(let i=0;i<bytes.length;i+=3){const a=bytes[i],b=bytes[i+1]||0,c=bytes[i+2]||0,v=(a<<16)|(b<<8)|c;enc+=abc[v>>18&63]+abc[v>>12&63]+(i+1<bytes.length?abc[v>>6&63]:"=")+(i+2<bytes.length?abc[v&63]:"=");}d.buffers[0]={byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+enc};
 const vertices=surfaces.reduce((a,s)=>a+s.p.length/3,0),triangles=sideCounts.L+sideCounts.R;if(triangles>2200||vertices>1400)throw Error("limb budget");
 const audit={slot,profile,wallFaces,degenerateUVFaces,wornVertices,solidEdges,thicknessM:['shoulders','shoulderLames','shoulderTrim','shoulderStraps'].includes(slot)?(slot==='shoulderStraps'?.002:.003):0,vertices,triangles,primitives:2,sideCounts,minNormalOffsetM:minGap,maxNormalOffsetM:maxGap,minFaceOrientationCos:minFaceCos,skipped,skinJoints:44,addedBytes:bytes.length-base.buffers[0].byteLength};
 d.asset.extras={...d.asset.extras,m36Limb:audit};return {doc:d,audit,sourceMap};
}

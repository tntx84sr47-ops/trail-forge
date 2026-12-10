// CPU linear blend skinning of the pinned portable pilot only.
// Not a web/Godot renderer, collision test, or skin correction.
const I=[0,0,0,1];
function decode(uri){
 const m=/^data:application\/octet-stream;base64,([A-Za-z0-9+/=]+)$/.exec(uri);if(!m)throw Error("expected embedded binary");
 const s=m[1],abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",out=new Uint8Array(s.length*3/4-(s.endsWith("==")?2:s.endsWith("=")?1:0));
 let j=0;for(let i=0;i<s.length;i+=4){const a=abc.indexOf(s[i]),b=abc.indexOf(s[i+1]),c=Math.max(0,abc.indexOf(s[i+2])),d=Math.max(0,abc.indexOf(s[i+3])),v=(a<<18)|(b<<12)|(c<<6)|d;out[j++]=v>>16;if(j<out.length)out[j++]=v>>8;if(j<out.length)out[j++]=v;}
 return out;
}
function mul(a,b){const [x,y,z,w]=a,[X,Y,Z,W]=b;return [w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W,w*W-x*X-y*Y-z*Z];}
function rotation(q){const [x,y,z,w]=q;return [1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)];}
const apply=(m,p)=>[m[0]*p[0]+m[1]*p[1]+m[2]*p[2],m[3]*p[0]+m[4]*p[1]+m[5]*p[2],m[6]*p[0]+m[7]*p[1]+m[8]*p[2]];
const plus=(a,b)=>a.map((x,i)=>x+b[i]);
export function preparePortableSkin(doc){
 if(doc.skins.length!==1||doc.meshes.length!==1||doc.nodes.filter(n=>n.mesh!==undefined).length!==1)throw Error("unsupported pilot topology");
 const meshNode=doc.nodes.find(n=>n.mesh!==undefined),skin=doc.skins[0];if(meshNode.matrix||meshNode.rotation||meshNode.translation||meshNode.scale||meshNode.skin!==0)throw Error("nonidentity mesh");
 const buffers=doc.buffers.map(b=>{const x=decode(b.uri);if(x.length!==b.byteLength)throw Error("buffer length");return new DataView(x.buffer);});
 function access(i,type,component){
  const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],n={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[type],size=component===5126?4:2;
  if(a.type!==type||a.componentType!==component||a.sparse||a.normalized||!n)throw Error("unsupported accessor");
  const offset=(v.byteOffset??0)+(a.byteOffset??0),stride=v.byteStride??n*size,b=buffers[v.buffer];
  if(a.count&&offset+(a.count-1)*stride+n*size>(v.byteOffset??0)+v.byteLength)throw Error("accessor bounds");
  const out=new Float64Array(a.count*n);
  for(let j=0;j<a.count;j++)for(let k=0;k<n;k++)out[j*n+k]=component===5126?b.getFloat32(offset+j*stride+k*size,true):b.getUint16(offset+j*stride+k*size,true);
  return out;
 }
 const inv=access(skin.inverseBindMatrices,"MAT4",5126);
 if(inv.length!==16*skin.joints.length)throw Error("inverse bind count");
 // This specific portable pilot has identity bind rotations/scales, inverse bind translation only.
 for(let i=0;i<skin.joints.length;i++)for(let j=0;j<16;j++)if(![12,13,14].includes(j)&&Math.abs(inv[16*i+j]-(j%5===0?1:0))>1e-6)throw Error("nontranslation inverse bind");
 const primitives=doc.meshes[0].primitives.map(p=>{
  if(p.mode!==undefined&&p.mode!==4)throw Error("nontriangles");
  const at=p.attributes,positions=access(at.POSITION,"VEC3",5126),joint=access(at.JOINTS_0,"VEC4",5123),weights=access(at.WEIGHTS_0,"VEC4",5126),colors=access(at.COLOR_0,"VEC3",5126),indices=access(p.indices,"SCALAR",5123),count=positions.length/3;
  if(joint.length!==4*count||weights.length!==4*count||colors.length!==3*count||indices.length%3)throw Error("attribute mismatch");
  for(let j=0;j<count;j++){let sum=0;for(let k=0;k<4;k++){const a=4*j+k;if(joint[a]>=skin.joints.length||weights[a]<0||!Number.isFinite(weights[a]))throw Error("skin weight");sum+=weights[a];}if(Math.abs(sum-1)>1e-5)throw Error("nonunit weights");}
  if(indices.some(i=>i>=count))throw Error("index bounds");
  return {positions,joint,weights,colors,indices,material:doc.materials[p.material].name};
 });
 function skinPose(pose,translations={}){
  const world={};
  function walk(i,p,q){const n=doc.nodes[i];if(n.matrix||n.scale||n.rotation)throw Error("unexpected bind transform");const P=plus(p,apply(rotation(q),translations[n.name]??n.translation??[0,0,0])),Q=mul(q,pose[n.name]??I);world[i]={P,Q};for(const k of n.children??[])walk(k,P,Q);}
  walk(skin.skeleton,[0,0,0],I);
  const transforms=skin.joints.map((id,i)=>{const {P,Q}=world[id],m=rotation(Q),t=plus(P,apply(m,[inv[16*i+12],inv[16*i+13],inv[16*i+14]]));return {m,t};});
  return primitives.map(p=>{
   const out=new Float64Array(p.positions.length);
   for(let j=0;j<out.length/3;j++){const x=p.positions[3*j],y=p.positions[3*j+1],z=p.positions[3*j+2];for(let k=0;k<4;k++){const w=p.weights[4*j+k];if(w===0)continue;const {m,t}=transforms[p.joint[4*j+k]];out[3*j]+=w*(m[0]*x+m[1]*y+m[2]*z+t[0]);out[3*j+1]+=w*(m[3]*x+m[4]*y+m[5]*z+t[1]);out[3*j+2]+=w*(m[6]*x+m[7]*y+m[8]*z+t[2]);}}
   return out;
  });
 }
 function embeddedClip(name){
  const clip=doc.animations.find(a=>a.name===name);if(!clip)throw Error("unknown embedded clip");
  const tracks=clip.channels.map(ch=>{
   const s=clip.samplers[ch.sampler],kind=ch.target.path,node=doc.nodes[ch.target.node].name;
   if(s.interpolation!=="LINEAR"||!["rotation","translation"].includes(kind))throw Error("unsupported embedded track");
   const ts=access(s.input,"SCALAR",5126),n=kind==="rotation"?4:3,vs=access(s.output,kind==="rotation"?"VEC4":"VEC3",5126);
   if(!ts.length||vs.length!==ts.length*n||ts.some((x,i)=>!Number.isFinite(x)||(i>0&&x<=ts[i-1])))throw Error("embedded key times");
   return {kind,node,ts,vs,n};
  });
  const duration=Math.max(...tracks.map(t=>t.ts.at(-1)));
  function sample(time){
   if(!Number.isFinite(time))throw Error("nonfinite time");
   const rotations={},translations={};
   for(const tr of tracks){
    const {ts,vs,n}=tr,t=Math.max(ts[0],Math.min(ts.at(-1),time));
    let k=0;while(k+1<ts.length&&ts[k+1]<t)k++;
    const j=Math.min(k+1,ts.length-1),u=k===j?0:(t-ts[k])/(ts[j]-ts[k]),a=Array.from(vs.slice(k*n,k*n+n)),b=Array.from(vs.slice(j*n,j*n+n));
    let q;
    if(tr.kind==="rotation"){
     const normalize=x=>{const len=Math.hypot(...x);if(!(len>0))throw Error("zero rotation");return x.map(v=>v/len);};
     const A=normalize(a),B=normalize(b);let dot=A.reduce((s,x,i)=>s+x*B[i],0);
     if(dot<0){dot=-dot;for(let i=0;i<4;i++)B[i]=-B[i];}
     dot=Math.max(-1,Math.min(1,dot));const theta=Math.acos(dot);
     q=theta<1e-5?normalize(A.map((x,i)=>x+(B[i]-x)*u)):normalize(A.map((x,i)=>(Math.sin((1-u)*theta)*x+Math.sin(u*theta)*B[i])/Math.sin(theta)));
     rotations[tr.node]=q;
    }else translations[tr.node]=a.map((x,i)=>x+(b[i]-x)*u);
   }
   return {rotations,translations};
  }
  return {duration,sample};
 }
 return {primitives,skinPose,embeddedClip};
}
export function triangleArea(p,a,b,c){
 a*=3;b*=3;c*=3;const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],X=p[c]-p[a],Y=p[c+1]-p[a+1],Z=p[c+2]-p[a+2];
 return .5*Math.hypot(y*Z-z*Y,z*X-x*Z,x*Y-y*X);
}
export function classifyTriangle(p,i,joints){
 const a=p.indices[i],b=p.indices[i+1],c=p.indices[i+2],s={};for(const v of [a,b,c])for(let k=0;k<4;k++){const id=p.joint[v*4+k],w=p.weights[v*4+k];s[id]=(s[id]??0)+w;}
 const id=Number(Object.keys(s).sort((a,b)=>s[b]-s[a])[0]);return joints[id];
}

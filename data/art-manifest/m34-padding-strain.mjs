/** Offline garment strain audit, restricted to M36 padding and translation-bind rig.
 * Measures LBS deformation, not cloth simulation or collision. 
 */
const ABC='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>mul(a,1/Math.hypot(...a));
const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-dot(a.slice(0,3),b.slice(0,3))];
const rot=(q,p)=>{const t=mul(cross(q.slice(0,3),p),2);return add(add(p,mul(t,q[3])),cross(q.slice(0,3),t));};
function slerp(a,b,t){let v=dot(a,b);if(v<0){b=mul(b,-1);v=-v;}if(v>.9995)return norm(add(mul(a,1-t),mul(b,t)));const w=Math.acos(Math.max(-1,Math.min(1,v)));return add(mul(a,Math.sin((1-t)*w)/Math.sin(w)),mul(b,Math.sin(t*w)/Math.sin(w)));}
export function triangleStrain(rest,posed){
 const e=sub(rest[1],rest[0]),f=sub(rest[2],rest[0]),a=sub(posed[1],posed[0]),b=sub(posed[2],posed[0]);
 const l=Math.hypot(...e),u=dot(f,e)/l,v=Math.sqrt(Math.max(0,dot(f,f)-u*u));
 if(!(l>1e-8&&v>1e-8))throw Error('degenerate rest triangle');
 const c=mul(a,1/l),d=mul(sub(b,mul(c,u)),1/v),g=dot(c,c),h=dot(d,d),k=dot(c,d),disc=Math.hypot(g-h,2*k);
 const max=Math.sqrt(Math.max(0,(g+h+disc)/2)),min=Math.sqrt(Math.max(0,(g+h-disc)/2));
 return {min,max,area:min*max};
}
/** Review-only material response. Severe distortion is flagged, never disguised with wrinkles. */
export function wrinkleResponse(minStretch,maxStretch){
 if(![minStretch,maxStretch].every(Number.isFinite)||minStretch<0||maxStretch<minStretch)throw Error('invalid principal stretch');
 const clamp=v=>Math.max(0,Math.min(1,v)),smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
 const compression=smooth((.98-minStretch)/.10),tension=smooth((maxStretch-1.02)/.10);
 const confidence=1-smooth((Math.max(1-minStretch,maxStretch-1)-.15)/.10);
 return {normalGain:1+confidence*(.14*compression-.08*tension),roughnessDelta:confidence*(.025*compression-.012*tension),confidence,requiresFitReview:minStretch<.85||maxStretch>1.15};
}
export function auditPaddingStrain(doc,frames=17){
 if(!Number.isInteger(frames)||frames<2||frames>121||doc.buffers?.length!==1||doc.skins?.[0]?.joints?.length!==44)throw Error('unsupported rig');
 const s=doc.buffers[0].uri.split(',')[1],bytes=new Uint8Array(doc.buffers[0].byteLength);let j=0;
 for(let i=0;i<s.length;i+=4){const v=(ABC.indexOf(s[i])<<18)|(ABC.indexOf(s[i+1])<<12)|(Math.max(0,ABC.indexOf(s[i+2]))<<6)|Math.max(0,ABC.indexOf(s[i+3]));bytes[j++]=v>>>16;if(s[i+2]!=='=')bytes[j++]=v>>>8;if(s[i+3]!=='=')bytes[j++]=v;}if(j!==bytes.length)throw Error('buffer length');
 const dv=new DataView(bytes.buffer),cache=new Map(),dims={SCALAR:1,VEC3:3,VEC4:4,MAT4:16};
 function read(id){if(cache.has(id))return cache.get(id);const a=doc.accessors[id],b=doc.bufferViews[a.bufferView],n=dims[a.type],w=a.componentType===5126?4:2,o=(b.byteOffset??0)+(a.byteOffset??0);if(!n||b.buffer!==0||b.byteStride||a.sparse||![5123,5126].includes(a.componentType)||o+a.count*n*w>bytes.length||o+a.count*n*w>(b.byteOffset??0)+b.byteLength)throw Error('accessor');const v=Array.from({length:a.count*n},(_,i)=>w===4?dv.getFloat32(o+i*w,true):dv.getUint16(o+i*w,true));cache.set(id,v);return v;}
 const skin=doc.skins[0],ib=read(skin.inverseBindMatrices),parents=new Map();doc.nodes.forEach((n,i)=>{if(n.matrix||n.scale&&n.scale.some(v=>Math.abs(v-1)>1e-6))throw Error('non TR rig');for(const k of n.children??[])parents.set(k,i);});
 for(let j=0;j<44;j++){const a=ib.slice(j*16,j*16+16);if([0,5,10,15].some(k=>Math.abs(a[k]-1)>1e-6)||[1,2,3,4,6,7,8,9,11].some(k=>Math.abs(a[k])>1e-6))throw Error('nontranslation bind');}
 const node=doc.nodes.find(n=>n.name==='M36_Equipment_lamellar');if(!node||node.skin!==0||parents.has(doc.nodes.indexOf(node))||node.translation||node.rotation)throw Error('unexpected equipment transform');
 const p=doc.meshes[node.mesh].primitives.find(p=>doc.materials[p.material].name==='M36 padding'),P=read(p.attributes.POSITION),J=read(p.attributes.JOINTS_0),W=read(p.attributes.WEIGHTS_0),I=read(p.indices),verts=Array.from({length:P.length/3},(_,i)=>P.slice(i*3,i*3+3));
 function transforms(clip,time){const locals=doc.nodes.map(n=>({t:n.translation??[0,0,0],q:n.rotation??[0,0,0,1]}));for(const c of clip.channels){const s=clip.samplers[c.sampler],times=read(s.input),v=read(s.output),path=c.target.path,n=path==='rotation'?4:3;if(!['rotation','translation'].includes(path)||s.interpolation&&s.interpolation!=='LINEAR')throw Error('unsupported animation');let i=0;while(i+1<times.length-1&&times[i+1]<time)i++;const j=Math.min(i+1,times.length-1),f=i===j?0:Math.max(0,Math.min(1,(time-times[i])/(times[j]-times[i]))),a=v.slice(i*n,i*n+n),b=v.slice(j*n,j*n+n);if(n===4)locals[c.target.node].q=slerp(a,b,f);else locals[c.target.node].t=add(mul(a,1-f),mul(b,f));}
 const worlds=new Map();function world(i){if(worlds.has(i))return worlds.get(i);const a=locals[i],p=parents.get(i),w=p===undefined?a:{q:qmul(world(p).q,a.q),t:add(world(p).t,rot(world(p).q,a.t))};worlds.set(i,w);return w;}
 return skin.joints.map((i,j)=>{const w=world(i);return {q:w.q,t:add(w.t,rot(w.q,ib.slice(j*16+12,j*16+15)))};});}
 function deform(T){return verts.map((p,i)=>{let out=[0,0,0];for(let k=0;k<4;k++){const w=W[i*4+k],a=T[J[i*4+k]];if(w>0)out=add(out,mul(add(rot(a.q,p),a.t),w));}return out;});}
 const reports=[];
 for(const clip of doc.animations){const end=Math.max(...clip.samplers.map(s=>read(s.input).at(-1)));let min=Infinity,max=0,minArea=Infinity,maxArea=0,compressed=0,stretched=0,total=0;const worst=[],responseFrames=[];
  for(let f=0;f<frames;f++){const posed=deform(transforms(clip,end*f/(frames-1))),gains=[];for(let k=0;k<I.length;k+=3){const ids=I.slice(k,k+3),s=triangleStrain(ids.map(i=>verts[i]),ids.map(i=>posed[i]));min=Math.min(min,s.min);max=Math.max(max,s.max);minArea=Math.min(minArea,s.area);maxArea=Math.max(maxArea,s.area);if(s.min<.95)compressed++;if(s.max>1.05)stretched++;total++;gains.push(wrinkleResponse(s.min,s.max));if(s.min<.85||s.max>1.15)worst.push({frame:f,triangle:k/3,min:s.min,max:s.max});}
   responseFrames.push({frame:f,time:end*f/(frames-1),minGain:Math.min(...gains.map(v=>v.normalGain)),maxGain:Math.max(...gains.map(v=>v.normalGain)),meanGain:gains.reduce((a,b)=>a+b.normalGain,0)/gains.length,fitFlags:gains.filter(v=>v.requiresFitReview).length});}
  worst.sort((a,b)=>Math.max(1-b.min,b.max-1)-Math.max(1-a.min,a.max-1));reports.push({clip:clip.name,frames,total,min,max,minArea,maxArea,compressed,stretched,severe:worst.length,worst:worst.slice(0,5),responseFrames});
 }
 return {vertices:verts.length,triangles:I.length/3,reports};
}

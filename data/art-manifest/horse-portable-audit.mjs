// Audit actual exported float32 animation interpolation, independent of a renderer.
import {HORSE_GAIT_SPEC} from './horse-portable.mjs';
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cl=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t;
function decode(uri){const s=uri.split(',')[1],abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',out=[];for(let i=0;i<s.length;i+=4){const a=abc.indexOf(s[i]),b=abc.indexOf(s[i+1]),c=abc.indexOf(s[i+2]),d=abc.indexOf(s[i+3]),v=(a<<18)|(b<<12)|((c<0?0:c)<<6)|(d<0?0:d);out.push((v>>>16)&255);if(c>=0)out.push((v>>>8)&255);if(d>=0)out.push(v&255);}return Uint8Array.from(out);}
function slerp(a,b,t){let c=dot(a,b);if(c<0){b=mul(b,-1);c=-c;}c=Math.min(1,c);if(c>.9995){const q=a.map((x,i)=>mix(x,b[i],t));return mul(q,1/Math.hypot(...q));}const angle=Math.acos(c),d=Math.sin(angle);return add(mul(a,Math.sin((1-t)*angle)/d),mul(b,Math.sin(t*angle)/d));}
const rz=(p,a)=>[p[0]*Math.cos(a)-p[1]*Math.sin(a),p[0]*Math.sin(a)+p[1]*Math.cos(a),p[2]];
export function auditHorseInterpolation(doc){
 const bytes=decode(doc.buffers[0].uri),dv=new DataView(bytes.buffer);if(bytes.length!==doc.buffers[0].byteLength)throw Error('buffer length');
 function read(id){const a=doc.accessors[id],b=doc.bufferViews[a.bufferView],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type],s=a.componentType===5126?4:2;return Array.from({length:a.count*n},(_,i)=>s===4?dv.getFloat32(b.byteOffset+i*s,true):dv.getUint16(b.byteOffset+i*s,true));}
 const prim=doc.meshes[0].primitives,hoof=prim[3],hp=read(hoof.attributes.POSITION),hj=read(hoof.attributes.JOINTS_0),hw=read(hoof.attributes.WEIGHTS_0);
 let degenerate=0;for(const p of prim){const v=read(p.attributes.POSITION),ix=read(p.indices);for(let k=0;k<ix.length;k+=3){const a=ix[k]*3,b=ix[k+1]*3,c=ix[k+2]*3,u=[0,1,2].map(j=>v[b+j]-v[a+j]),w=[0,1,2].map(j=>v[c+j]-v[a+j]);if(Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])<1e-10)degenerate++;}}
 const restMinY=Math.min(...hp.filter((_,i)=>i%3===1)),legs=['FL','FR','HL','HR'].map(s=>{const nodes=['hip','knee','ankle'].map(k=>doc.nodes.findIndex(n=>n.name===k+'.'+s));if(nodes.some(i=>i<0))throw Error('leg missing');const rest=nodes.map(i=>doc.nodes[i].translation),anchor=rest.reduce(add,[0,0,0]),jointIndex=doc.skins[0].joints.indexOf(nodes[2]),vertices=[];for(let i=0;i<hp.length/3;i++)if(hj[i*4]===jointIndex&&hw[i*4]===1)vertices.push(sub(hp.slice(i*3,i*3+3),anchor));if(!vertices.length)throw Error('hoof vertices missing');return {nodes,rest,vertices,anchor};});
 const metrics=[];let maxQuaternionError=0,totalFrames=0;
 for(const clip of doc.animations){const spec=HORSE_GAIT_SPEC.find(s=>s.name===clip.name),tracks=new Map();for(const c of clip.channels){const sm=clip.samplers[c.sampler],times=read(sm.input),values=read(sm.output),n=c.target.path==='rotation'?4:3,key=c.target.node+':'+c.target.path;if(tracks.has(key)||values.length!==times.length*n||times.some((x,i)=>i&&x<=times[i-1])||!values.every(Number.isFinite))throw Error('animation data');if(n===4)for(let i=0;i<values.length;i+=4)maxQuaternionError=Math.max(maxQuaternionError,Math.abs(Math.hypot(...values.slice(i,i+4))-1));tracks.set(key,{times,values,n});}
  function sample(node,path,t){const a=tracks.get(node+':'+path);if(!a)throw Error('track missing');let k=0;while(k<a.times.length-2&&a.times[k+1]<t)k++;const f=cl((t-a.times[k])/(a.times[k+1]-a.times[k])),x=a.values.slice(k*a.n,(k+1)*a.n),y=a.values.slice((k+1)*a.n,(k+2)*a.n);return a.n===4?slerp(x,y,f):x.map((v,i)=>mix(v,y[i],f));}
  const duration=1/spec.rate,speed=clip.extras.referenceSpeed,n=Math.ceil(duration*120);let maxAnkleError=0,maxStanceDrift=0,minSoleY=Infinity,stanceMinY=Infinity,stanceMaxY=-Infinity,prev=[];
  for(let f=0;f<=n;f++){const time=duration*f/n,phase=f/n,root=sample(1,'translation',time);const next=[];
   legs.forEach((l,i)=>{const angles=l.nodes.map(node=>{const q=sample(node,'rotation',time);return 2*Math.atan2(q[2],q[3]);}),a=add(root,l.rest[0]),b=add(a,rz(l.rest[1],angles[0])),foot=add(b,rz(l.rest[2],angles[0]+angles[1])),angle=angles.reduce((s,v)=>s+v,0),t=((phase-spec.offset[i])%1+1)%1,stance=t<=spec.duty,u=cl((t-spec.duty)/(1-spec.duty)),sm=u*u*(3-2*u),x=stance?mix(spec.reach,-spec.reach,t/spec.duty):mix(-spec.reach,spec.reach,sm),lift=stance?0:spec.lift*Math.sin(Math.PI*u)**2,target=add(l.anchor,[x,lift,0]);
    maxAnkleError=Math.max(maxAnkleError,Math.hypot(...sub(foot,target)));
    const sole=Math.min(...l.vertices.map(v=>add(foot,rz(v,angle))[1]));minSoleY=Math.min(minSoleY,sole);if(stance){stanceMinY=Math.min(stanceMinY,sole);stanceMaxY=Math.max(stanceMaxY,sole);}
    const worldX=foot[0]+speed*time;if(stance&&prev[i]?.stance&&Math.abs(worldX-prev[i].worldX)<spec.reach)maxStanceDrift=Math.max(maxStanceDrift,Math.abs(worldX-prev[i].worldX));
    next.push({stance,worldX});
   });prev=next;totalFrames++;
  }metrics.push({name:clip.name,frames:n+1,maxAnkleErrorM:maxAnkleError,maxStanceStepDriftM:maxStanceDrift,minSoleYM:minSoleY,stanceMinYM:stanceMinY,stanceMaxYM:stanceMaxY});
 }
 if(degenerate||maxQuaternionError>1e-6||metrics.some(m=>!Object.values(m).slice(1).every(Number.isFinite)))throw Error('horse export audit');
 return {totalFrames,degenerate,maxQuaternionError,restMinY,metrics};
}

// Offline directional-light caster envelope. Does not change Godot shadow state.
// Receiver = camera frustum truncated at an explicit view-depth, padded in metres.
// Project receiver corners perpendicular to the light; extrude toward the light.
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=Math.hypot(...a);if(!Number.isFinite(l)||l<1e-9)throw Error('invalid axis');return a.map(v=>v/l);};
const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function hull2(points){
 const p=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),lo=[],hi=[];
 for(const q of p){while(lo.length>=2&&turn(lo[lo.length-2],lo[lo.length-1],q)<=0)lo.pop();lo.push(q);}
 for(const q of [...p].reverse()){while(hi.length>=2&&turn(hi[hi.length-2],hi[hi.length-1],q)<=0)hi.pop();hi.push(q);}
 return lo.slice(0,-1).concat(hi.slice(0,-1));
}
export function directionalShadowEnvelope(camera,towardLight,{depth=90,pad=2}={}){
 const {eye,target,fovY,aspect,near,far}=camera;
 if(![...eye,...target,...towardLight,fovY,aspect,near,far,depth,pad].every(Number.isFinite)||towardLight.length!==3||!(fovY>0&&fovY<180&&aspect>0&&near>0&&far>near&&depth>near&&pad>=0))throw Error('shadow envelope input');
 const l=unit(towardLight),f=unit(target.map((v,i)=>v-eye[i])),r=unit(cross(f,[0,1,0])),u=cross(r,f),v=Math.tan(fovY*Math.PI/360),h=v*aspect,limit=Math.min(far,depth);
 const corners=[];for(const d of [near,limit])for(const a of [-1,1])for(const b of [-1,1])corners.push(eye.map((x,i)=>x+d*(f[i]+a*h*r[i]+b*v*u[i])));
 const x=unit(cross(l,Math.abs(l[1])>.95?[1,0,0]:[0,1,0])),y=cross(l,x);
 const hull=hull2(corners.map(p=>[dot(x,p),dot(y,p)]));
 if(hull.length<3)throw Error('degenerate receiver projection');
 const planes=[];
 for(let i=0;i<hull.length;i++){
  const a=hull[i],b=hull[(i+1)%hull.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
  if(len<1e-10)continue;
  const n=x.map((v,k)=>(-dy*v+dx*y[k])/len),d=(-dy*a[0]+dx*a[1])/len;
  planes.push({n,d:-d+pad});
 }
 // Caster must be at least as far toward light as some receiver point.
 planes.push({n:l,d:-Math.min(...corners.map(p=>dot(l,p)))+pad});
 return {planes,corners,light:l,depth:limit,pad};
}
export function possibleDirectionalCaster(box,envelope,epsilon=1e-6){
 if(!box.min.every((v,i)=>Number.isFinite(v)&&Number.isFinite(box.max[i])&&v<=box.max[i]))throw Error('invalid caster bounds');
 return envelope.planes.every(({n,d})=>dot(n,n.map((v,i)=>v>=0?box.max[i]:box.min[i]))+d>=-epsilon);
}
export function shadowCandidates(chunks,camera,towardLight,options){
 const env=directionalShadowEnvelope(camera,towardLight,options);
 return chunks.filter(c=>possibleDirectionalCaster(c,env));
}

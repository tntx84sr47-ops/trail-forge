// Forward ray focusing reference on a locally horizontal bottom plane.
// Caller supplies a verified receiver; no inverse mapping or physical ray tracing.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const unit=v=>{const n=Math.hypot(...v);if(!Number.isFinite(n)||n<1e-9)throw Error('invalid direction');return v.map(x=>x/n);};
export function causticSample({x,z,depth,time,wind,heading,quality,footprint=0,turbidity=0,receiverValid=false,lighting},waveSample){
 if(![x,z,depth,time,wind,heading,quality,footprint,turbidity].every(Number.isFinite)||depth<0||wind<0||wind>1||quality<0||quality>6||footprint<0||turbidity<0||turbidity>1)throw Error('invalid caustic parameters');
 const off={gain:1,contrast:0,determinant:1,valid:false,folded:false};
 if(receiverValid!==true||depth<=.05||depth>=3||quality===0||!lighting||!(lighting.sun>0))return off;
 const sun=unit(lighting.sunDirection);
 if(sun[1]<=.08)return off;
 const weight=smooth(.05,.22,depth)*(1-smooth(1.4,3,depth))*Math.exp(-.9*depth*(1+2*turbidity))*clamp(lighting.sun/2)*smooth(.08,.25,sun[1])*(1-smooth(.08,.25,footprint));
 if(weight<=1e-9)return off;
 // Low-frequency layers only: prevent unstable subpixel fold amplification.
 const q=Math.min(quality,2),step=Math.max(.012,footprint*.5);
 function hit(px,pz){
  const w=waveSample({x:px,z:pz,time,depth,wind,heading,quality:q,footprint});
  const n=unit([-w.dx,1,-w.dz]),nv=n.reduce((s,v,i)=>s+v*sun[i],0);
  if(nv<=0)return null;
  const eta=1/1.333,ct=Math.sqrt(1-eta*eta*(1-nv*nv)),ray=sun.map((v,i)=>-eta*v+(eta*nv-ct)*n[i]);
  if(ray[1]>=-.05)return null;
  const d=depth/-ray[1];return [px+d*ray[0],pz+d*ray[2]];
 }
 const a=hit(x-step,z),b=hit(x+step,z),c=hit(x,z-step),d=hit(x,z+step);
 if(!a||!b||!c||!d)return off;
 const jx=b.map((v,i)=>(v-a[i])/(2*step)),jz=d.map((v,i)=>(v-c[i])/(2*step)),det=jx[0]*jz[1]-jx[1]*jz[0];
 if(!Number.isFinite(det))return off;
 // Folded mapping not reconstructed; suppress rather than invent a caustic.
 if(det<=0)return {...off,determinant:det,folded:true};
 const focus=clamp(1/Math.max(.35,det),.5,2.5),contrast=weight*(focus-1);
 return {gain:1+contrast,contrast,determinant:det,valid:true,folded:false};
}

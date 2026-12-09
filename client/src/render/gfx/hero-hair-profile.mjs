/** Deterministic regional short-hair art direction, head-local metres.
 * The old constant sweep remains available for matched review. */
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
const unit=v=>{const l=Math.hypot(...v);return l>1e-9?v.map(x=>x/l):null;};
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function heroHairProfile(root,normal,variation=.5,age=25){
 if(root.length!==3||normal.length!==3||![...root,...normal,variation,age].every(Number.isFinite))return null;
 const n=unit(normal);if(!n)return null;
 const [x,y,z]=root,v=clamp(variation),crown=smooth((y-.065)/.09),temple=smooth((Math.abs(x)-.065)/.035),front=smooth((z-.065)/.07);
 // Side part; back and temples taper toward nape, crown follows a soft whorl.
 const dx=x-.022,dz=z+.035,rad=Math.max(.015,Math.hypot(dx,dz));
 const swirl=smooth(1-rad/.075)*crown;
 const sweep=[.38+.18*(v-.5)+swirl*(-dz/rad),-.22-.7*temple*(1-crown),-1+swirl*(dx/rad)*.65];
 const project=q=>unit(q.map((a,i)=>a-dot(q,n)*n[i]));
 const tangent=project(sweep)??project(Math.abs(n[0])<.8?[1,0,0]:[0,0,1]);
 if(!tangent)return null;
 const side=unit(cross(n,tangent));if(!side)return null;
 const mature=smooth((age-30)/12),youth=smooth((25-age)/11);
 const length=(.007+.021*crown+.004*front*crown)*(1-.28*temple*(1-crown))*(.78+.44*v)*(1+.08*youth-.07*mature);
 const width=(.00065+.00075*v)*(1-.2*temple);
 return {normal:n,tangent,side,length,width,lift:.28+.16*crown,shade:.74+.34*v,gray:mature*temple*.16*smooth((v-.72)/.28)};
}

/** Lab-only secondary anatomy. All quantities are local metres/radians.
 * Neck skin blends from a fixed collar to the existing head pivot.
 * Normal transport uses the inverse-transpose Jacobian (cofactor form). */
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
export function neckWarp(p,n,pivot,r){
 const t=clamp((p[1]-.585)/.15),w=t*t*(3-2*t),dw=6*t*(1-t)/.15;
 const q=p.map((x,i)=>x-pivot[i]);
 // r is column-major 3x3 rotation.
 const d=q.map((x,i)=>r[i]*q[0]+r[i+3]*q[1]+r[i+6]*q[2]-x);
 const cols=[0,1,2].map(j=>[0,1,2].map(i=>(i===j?1-w:0)+w*r[j*3+i]+(j===1?dw*d[i]:0)));
 const c=[cross(cols[1],cols[2]),cross(cols[2],cols[0]),cross(cols[0],cols[1])];
 const det=dot(cols[0],c[0]),nn=[0,1,2].map(i=>c[0][i]*n[0]+c[1][i]*n[1]+c[2][i]*n[2]);
 const l=Math.hypot(...nn);
 return {p:p.map((x,i)=>x+w*d[i]),n:l>1e-10&&det>0?nn.map(x=>x/l):n.slice(),det};
}
export function breathingWarp(x,y,z){
 // No displacement at the hem, collar or outer shoulder seam.
 const chest=smooth((y-.16)/.12)*smooth((.53-y)/.10)*smooth((.25-Math.abs(x))/.09);
 const abdomen=smooth((y-.13)/.09)*smooth((.34-y)/.10)*smooth((.20-Math.abs(x))/.08);
 const side=chest*.014,depth=chest*.025+abdomen*.012;
 return [x*(1+side),y+.0018*chest,z*(1+depth)];
}
export function breathStep(state,dt,speed,anim){
 dt=clamp(Number.isFinite(dt)?dt:0,0,.1);
 const free=['idle','walk','run','sprint'].includes(anim);
 const effort=free?clamp((Number.isFinite(speed)?speed:0)/3.4):0;
 state.load+=(effort-state.load)*(1-Math.exp(-dt*(effort>state.load?1.8:.35)));
 const hz=.22+.30*state.load;
 state.phase=(state.phase+dt*hz*2*Math.PI)%(2*Math.PI);
 state.gate+=(Number(free)-state.gate)*(1-Math.exp(-dt*8));
 return {weight:(.5-.5*Math.cos(state.phase))*(.35+.65*state.load)*state.gate,hz,load:state.load};
}

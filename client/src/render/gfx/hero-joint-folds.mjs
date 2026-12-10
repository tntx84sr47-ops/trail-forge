/** Sagittal compression folds in limb-local metres. The existing joint owns pose.
 * Positive and negative Z bending are distinct; pure axial twist produces zero.
 * Radial displacement is smooth, localized and zero beyond the joint envelope. */
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
export function foldWeights(q){
 if(q.length!==4||!q.every(Number.isFinite))return [0,0];
 const len=Math.hypot(...q);if(len<1e-9)return [0,0];
 const [x,y,z,w]=q.map(v=>v/len);
 // Rotate rest distal axis (0,-1,0); use sagittal projection of its deflection.
 const dz=-2*(y*z+w*x),dy=-(1-2*(x*x+z*z));
 const angle=Math.atan2(Math.abs(dz),-dy);
 if(Math.abs(dz)<1e-7)return [0,0];
 const amount=smooth((angle-.12)/1.15)*smooth(Math.abs(dz)/.20);
 return dz>0?[amount,0]:[0,amount];
}
export function jointFold(kind,side,x,y,z){
 const j=kind==='arm'?-.30:-.40,span=kind==='arm'?.105:.13;
 const t=(y-j)/span,r=Math.hypot(x,z);
 if(Math.abs(t)>=1||r<1e-8)return [x,y,z];
 const fade=(1-t*t)**2,inner=smooth((side*z/r+.12)/.95);
 // Broad alternating compression crests on inner bend, shallow outer tension.
 const waves=.55*Math.cos(t*Math.PI*3)+.25*Math.cos(t*Math.PI*6+.4);
 const d=fade*(inner*(kind==='arm'?.006:.008)*waves-(1-inner)*.0013);
 return [x+x/r*d,y,z+z/r*d];
}

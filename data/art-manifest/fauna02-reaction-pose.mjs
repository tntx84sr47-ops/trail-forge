import {faunaProfiles} from "./fauna02-reaction-state.mjs";
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const tau=2*Math.PI;
const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const axis=(a,i)=>{const q=[0,0,0,Math.cos(a/2)];q[i]=Math.sin(a/2);return q;};
const rotate=(q,v)=>{const [x,y,z,w]=q,[a,b,c]=v,tx=2*(y*c-z*b),ty=2*(z*a-x*c),tz=2*(x*b-y*a);return [a+w*tx+y*tz-z*ty,b+w*ty+z*tx-x*tz,c+w*tz+x*ty-y*tx];};
export function composeFaunaReaction(mesh,base,state,{strength=1}={}){
 const p=faunaProfiles[mesh.kind];if(!p||state.species!==mesh.kind||base.angles.length!==mesh.bones.length||!Number.isFinite(strength)||strength<0||strength>1)throw Error("reaction inputs");
 const {alarm,curiosity,wet,wind,lookX,front,time,seed}=state;
 if(![alarm,curiosity,wet,wind,lookX,front,time,seed].every(Number.isFinite))throw Error("state");
 // No edits to spine/root/legs/digits. Directional upper-body response independent of host motion.
 const moving=base.speed>0,foraging=["graze","rooting","sniff","inspect"].includes(base.clip),scale=strength*(moving?.48:foraging?.30:1),t=time+(seed%997)*.047;
 const dx=clamp(lookX,-1,1),a=clamp(alarm,0,1),c=clamp(curiosity,0,1),w=clamp(wind,0,1),f=clamp(front,-1,1);
 const rotations=mesh.bones.map((b,i)=>{
 let pitch=0,yaw=0;
 switch(b.name){
 case "neck":pitch=-p.neck*a+p.neck*.25*c;yaw=p.yaw*.30*dx;break;
 case "head":pitch=-p.head*a+p.head*.25*c*Math.sin(tau*t*.7)-p.head*.12*f;yaw=p.yaw*.70*dx;break;
 case "earL":pitch=p.ear*(.48*a+.36*dx)+p.wind*w*Math.sin(tau*t*1.7);yaw=-p.yaw*.22*dx;break;
 case "earR":pitch=p.ear*(.48*a-.36*dx)+p.wind*w*Math.sin(tau*t*1.7+1.4);yaw=-p.yaw*.22*dx;break;
 case "tail":pitch=(mesh.kind==="deer"?p.tail:-p.tail*.45)*a+p.wind*w*Math.sin(tau*t*.8);break;
 case "tailMid":pitch=p.tail*.36*a+p.wind*.7*w*Math.sin(tau*t*.8-.7);break;
 case "tailTip":pitch=p.tail*.26*a+p.wind*.6*w*Math.sin(tau*t*.8-1.4);break;
 }
 return mul(axis(base.angles[i]+pitch*scale,0),axis(yaw*scale,1));
 });
 // Wetness is a scalar material hint, not a texture mutation or a native shader.
 const wetness=clamp(wet,0,1),material={wetness,baseColorMultiplier:1-wetness*(mesh.kind==="boar"?.16:.22),roughnessMultiplier:1-.30*wetness,normalStrengthMultiplier:1-.18*wetness};
 return {...base,rotations,material,visualIntent:state.intent,overlayStrength:scale};
}
export function skinFaunaReaction(mesh,pose){
 const tr=[];for(let i=0;i<mesh.bones.length;i++){const b=mesh.bones[i],q=pose.rotations[i];if(b.parent<0){tr.push({p:[0,pose.rootY,0],q});continue;}const parent=tr[b.parent],d=b.pos.map((v,k)=>v-mesh.bones[b.parent].pos[k]),v=rotate(parent.q,d);tr.push({p:v.map((x,k)=>x+parent.p[k]),q:mul(parent.q,q)});}
 const positions=[],normals=[];for(let i=0;i<mesh.positions.length/3;i++){const p=mesh.positions.slice(i*3,i*3+3),n=mesh.normals.slice(i*3,i*3+3),o=[0,0,0],nn=[0,0,0];for(let k=0;k<4;k++){const j=mesh.joints[i*4+k],w=mesh.weights[i*4+k];if(!w)continue;const t=tr[j],v=rotate(t.q,p.map((x,k)=>x-mesh.bones[j].pos[k])),nr=rotate(t.q,n);for(let h=0;h<3;h++){o[h]+=(v[h]+t.p[h])*w;nn[h]+=nr[h]*w;}}positions.push(...o);const len=Math.hypot(...nn);normals.push(...nn.map(v=>v/len));}
 return {positions,normals,transforms:tr};
}

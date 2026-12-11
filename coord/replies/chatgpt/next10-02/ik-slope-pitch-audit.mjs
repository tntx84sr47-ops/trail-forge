// Node replay of exact authored solePitch function; analytic tangent tests, not renderer.
export function audit(helper){
const body=helper.slice(helper.indexOf("):number {")+10,helper.lastIndexOf("}"));
const fn=new Function("center","x0","x1","z0","z1","r","m","roll","lift","const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};"+body);
const matrix=(yaw,w,h,root)=>[Math.cos(yaw)*w*root,0,-Math.sin(yaw)*w*root,0,0,h*root,0,0,Math.sin(yaw)*w*root,0,Math.cos(yaw)*w*root,0,0,0,0,1];
let tested=0,eligible=0,clamped=0,flat=0,oldMax=0,newMax=0,oldSum=0,newSum=0,boundedWorst=0,fade=0,edges=0,invalid=0;
for(const [w,h,root] of [[1,1,1],[.94,.8835,1],[1.1,1.07,1],[1,1,.78]])for(const yaw of [0,.55,1.57,2.4,3.14])for(const roll of [-.45,-.2,0,.2,.45])for(const gx of [-.45,-.2,0,.2,.45])for(const gz of [-.45,-.2,0,.2,.45]){
const m=matrix(yaw,w,h,root),r=.1,center=3.2;const args=[center,center-gx*r,center+gx*r,center-gz*r,center+gz*r,r,m,roll];
const theta=fn(...args,0);const N=(x,y,z)=>-gx*x+y-gz*z;const F=[m[8],m[9],m[10]],U=[-Math.sin(roll)*m[0]+Math.cos(roll)*m[4],-Math.sin(roll)*m[1]+Math.cos(roll)*m[5],-Math.sin(roll)*m[2]+Math.cos(roll)*m[6]];
const ideal=Math.atan2(N(...F),N(...U));const residual=t=>Math.abs(N(...F.map((v,i)=>v*Math.cos(t)-U[i]*Math.sin(t))))/Math.hypot(1,gx,gz);
const old=residual(0),fresh=residual(theta);tested++;if(Math.abs(theta)>.436332314||fresh>old+1e-10)throw Error("bound");if(Math.abs(ideal)<=.436332313){eligible++;oldMax=Math.max(oldMax,old);newMax=Math.max(newMax,fresh);oldSum+=old;newSum+=fresh;if(fresh>1e-10)throw Error("alignment");}else{clamped++;boundedWorst=Math.max(boundedWorst,fresh);}
if(gx===0&&gz===0){flat++;if(theta!==0)throw Error("flat")}
for(const lift of [.02,.04,.06,.08,.12]){const a=fn(...args,lift);if(Math.abs(a)>Math.abs(theta)+1e-10||(lift>=.08&&a!==0))throw Error("fade");fade++}
}
for(const yaw of [0,.7,1.57,2.8])for(const roll of [-.4,0,.4])for(const d of [.06,.12,.24,.48])for(const side of [0,1,2,3]){const h=[0,0,0,0];h[side]=d;if(fn(0,...h,.1,matrix(yaw,1,1,1),roll,0)!==0)throw Error("edge");edges++}
for(const bad of [NaN,Infinity,-Infinity])for(const i of [0,1,2,3,4,5,7,8]){const a=[0,0,0,0,0,.1,matrix(0,1,1,1),0,0];a[i]=bad;if(fn(...a)!==0)throw Error("invalid");invalid++}
return {tested,eligible,clamped,flat,oldMax,newMax,oldMean:oldSum/eligible,newMean:newSum/eligible,boundedWorst,fade,edges,invalid};
}
const helper="/** Experimental sagittal sole tangent: bounded, rejects sampled stair/edge discontinuity.\n * Matrix is the leg parent world matrix (includes non-uniform body scale).\n * This is pitch only; no ankle roll, toe clearance or collision authority. */\nexport function solePitch(center:number,x0:number,x1:number,z0:number,z1:number,r:number,\n  m:ArrayLike<number>,roll:number,lift:number):number {\n  if(!Number.isFinite(center+x0+x1+z0+z1+r+roll+lift)||r<=0)return 0;\n  if(Math.abs(x0+x1-2*center)>.025||Math.abs(z0+z1-2*center)>.025)return 0;\n  const gx=(x1-x0)/(2*r),gz=(z1-z0)/(2*r);\n  if(Math.hypot(gx,gz)>.8)return 0;\n  const a=-gx*m[8]+m[9]-gz*m[10];\n  const b=-Math.sin(roll)*(-gx*m[0]+m[1]-gz*m[2])+Math.cos(roll)*(-gx*m[4]+m[5]-gz*m[6]);\n  if(!Number.isFinite(a)||!Number.isFinite(b)||b<.001)return 0;\n  return clamp(Math.atan2(a,b),-.436332313,.436332313)*smooth(1-Math.max(0,lift)/.08);\n}\n";
console.log(JSON.stringify(audit(helper),null,2));

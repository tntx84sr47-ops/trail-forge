import {birdProfile} from "./fauna04b-mesh.mjs";
import {motionMath} from "./fauna03-motion-ik.mjs";
import {skinFaunaReaction} from "./fauna02-reaction-pose.mjs";
export function birdPose04(mesh,clip,phase,profile=null){
 const d=profile??birdProfile(mesh.kind),M=motionMath(),{axis,qm,add,sub,mul,rot,qi,unit,len,dot,align,cl}=M;
 if(!["idle","walk","perch","takeoff","flap","glide","land"].includes(clip)||!Number.isFinite(phase)||phase<0||phase>1)throw Error("bird clip");
 const t=phase,tau=2*Math.PI,sm=x=>{x=cl(x,0,1);return x*x*(3-2*x);},mix=(a,b,t)=>a+(b-a)*t,period={idle:3.1,walk:1.12,perch:2.8,takeoff:2.0,flap:d.period,glide:2.4,land:2.3}[clip];
 const unfold=clip==="takeoff"?sm(t/.32):clip==="land"?1-sm((t-.58)/.42):["flap","glide"].includes(clip)?1:0,flight=clip==="takeoff"?sm((t-.22)/.78):clip==="land"?1-sm(t/.77):["flap","glide"].includes(clip)?1:0;
 const strokeEnvelope=clip==="takeoff"?sm(t/.25)*(1-sm((t-.76)/.24)):clip==="land"?sm(t/.20)*(1-sm((t-.64)/.36)):1,flutter=(clip==="glide"?.04:unfold)*strokeEnvelope,stroke=(clip==="takeoff"?Math.sin(tau*t*3):clip==="land"?Math.sin(tau*t*2):Math.sin(tau*t))*strokeEnvelope,rotations=mesh.bones.map(()=>[0,0,0,1]),id=n=>mesh.bones.findIndex(b=>b.name===n);
 rotations[id("body")]=axis((clip==="takeoff"?-.11*Math.sin(Math.PI*t):clip==="land"?.10*Math.sin(Math.PI*t):0)+flight*.025*stroke,0);
 rotations[id("neck")]=axis((d.type==="wader"?-.20:d.type==="water"?-.10:-.06)*flight+.018*Math.sin(tau*t)+(clip==="perch"?.055*Math.sin(Math.PI*t)**2:0),0);
 rotations[id("head")]=qm(axis(.045*Math.sin(tau*t)-.5*(d.type==="wader"?-.20:-.08)*flight,0),axis(clip==="idle"||clip==="perch"?.12*Math.sin(tau*t):0,1));
 rotations[id("tail")]=axis(.06*stroke*flight,0);
 for(const w of mesh.wings){const s=w.sign;rotations[w.upper]=qm(axis(s*mix(0.9,.06,unfold),1),axis(s*mix(-.12,.12+.60*stroke*flutter,unfold),2));rotations[w.lower]=qm(axis(s*mix(0.32,.08,unfold),1),axis(s*unfold*.22*Math.sin((clip==="takeoff"?3:clip==="land"?2:1)*tau*t)*flutter,2));rotations[w.tip]=qm(axis(s*mix(0.03,.03,unfold),1),axis(s*unfold*.16*Math.sin((clip==="takeoff"?3:clip==="land"?2:1)*tau*t)*flutter,2));}
 for(const l of mesh.legs){const swing=clip==="walk"?Math.max(0,Math.sin(tau*t+(l.sign===1?Math.PI:0))):0,step=clip==="walk"?Math.sin(tau*t+(l.sign===1?Math.PI:0)):0,fold=d.type==="wader"?.48:d.type==="water"?.40:.65;
 rotations[l.upper]=axis(flight*fold+step*.17+(clip==="perch"?.06*Math.sin(Math.PI*t)**2:0),0);rotations[l.lower]=axis(-flight*(d.type==="wader"?.14:.48)-swing*.26-(clip==="perch"?.10*Math.sin(Math.PI*t)**2:0),0);rotations[l.foot]=axis(-flight*(d.type==="wader"?.25:.12)+swing*.12,0);}
 // Ground clearance is a visual envelope relative to the lowest skinned vertex, not physics or contact IK.
 const sk=skinFaunaReaction(mesh,{rotations,rootY:0}),minY=Math.min(...sk.positions.filter((_,i)=>i%3===1)),altitude=flight*(d.span*.42)+(clip==="flap"?.012*Math.sin(tau*t)**2:0),rootY=-minY+Math.max(0,altitude);
 return {clip,period,rotations,rootY,unfold,flight,altitude:Math.max(0,altitude),loop:["idle","walk","perch","flap","glide"].includes(clip),space:"visual root-local; no flight authority"};
}

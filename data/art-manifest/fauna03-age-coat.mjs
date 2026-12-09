import {deerCoatSample} from "./fauna02-deer-coat-field.mjs";
import {boarCoatSample} from "./fauna02-boar-coat.mjs";
import {raccoonCoatSample} from "./fauna02-raccoon-coat.mjs";
export function ageMapPoint(p,profile,inverse=false){
 const a=profile,smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 if(inverse){const Z=p[2]/a.scale,z=Z<=a.headStart*a.length?Z/a.length:(Z+a.headStart*(a.head-1)*.48)/(a.length+(a.head-1)*.48),h=smooth((z-a.headStart)/(a.headEnd-a.headStart));return [p[0]/(a.scale*a.width*(1+(a.head-1)*h)),p[1]/(a.scale*(1+(a.headHeight-1)*h)),z];}
 const [x,y,z]=p,h=smooth((z-a.headStart)/(a.headEnd-a.headStart));return [x*a.scale*a.width*(1+(a.head-1)*h),y*a.scale*(1+(a.headHeight-1)*h),a.scale*(z*a.length+Math.max(0,z-a.headStart)*(a.head-1)*.48)];
}
export function ageCoatField(mesh){
 const profile=mesh.ageProfile,bodyEnd=mesh.parts?.[0]?.count??mesh.indices.length/3,juvenile=mesh.stage==="juvenile",male=mesh.stage==="adultMale",kind=mesh.kind;
 const sm=(a,b,t)=>{let x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x);},mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 return (point,variant,seed,face)=>{
 if(face>=bodyEnd&&kind==="deer")return {color:[.53,.37,.22],roughness:.68,height:.0001*Math.sin(point[1]*200+point[2]*130)};
 if(face>=bodyEnd&&kind==="boar")return {color:[.70,.59,.43],roughness:.47,height:0};
 const p=ageMapPoint(point,profile,true),[x,y,z]=p;
 if(kind==="deer"){const s=deerCoatSample(p,juvenile?"fawn":male?"winter":"summer",seed);return {...s,height:s.height*profile.scale};}
 if(kind==="raccoon"){const s=raccoonCoatSample(p,male?"dark":"silver",seed),faceMask=Math.max(s.mask,s.stripe,s.eye,s.nose);return {...s,color:juvenile?mix(s.color,[.31,.29,.25],.17*(1-Math.min(1,faceMask))):s.color,height:s.height*profile.scale};}
 const s=boarCoatSample(p,juvenile?"russet":male?"dark":"grizzled",seed);
 if(!juvenile)return {...s,height:s.height*profile.scale};
 // Longitudinal pale bands on flanks; taper at rump, shoulder and lower legs.
 const flank=sm(.085,.15,Math.abs(x))*sm(.32,.43,y)*(1-sm(.82,.91,y))*sm(-.57,-.40,z)*(1-sm(.35,.53,z));
 const wave=.5+.5*Math.cos(2*Math.PI*(y+.013*Math.sin(z*12)+.008*Math.cos(z*22+seed))/.115),stripe=sm(.54,.83,wave)*flank;
 return {...s,color:mix(s.color,[.64,.43,.22],stripe*.85),height:s.height*profile.scale*.55,roughness:.80,stripe};
 };
}

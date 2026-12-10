import {birdProfileB2} from "./fauna04b2-profiles.mjs";
import {birdCoat04} from "./fauna04b-coat.mjs";
export function birdCoatB2(mesh){
 const d=birdProfileB2(mesh.kind),base=birdCoat04(mesh,d),h=d.neck.at(-1),cl=x=>Math.max(0,Math.min(1,x)),sm=(a,b,x)=>{const q=cl((x-a)/(b-a));return q*q*(3-2*q);},mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*cl(t));
 return (p,variant,seed=71,face=0)=>{
 const part=mesh.parts.find(q=>face>=q.start&&face<q.start+q.count)?.name,[x,y,z]=p;
 if(part?.startsWith("train_")){
 const f=mesh.fan.find(a=>a.part===part),u=(f.root[2]-z)/f.length,v=(x-f.root[0])/f.width,eye=Math.sqrt((v/.66)**2+((u-.78)/.12)**2),edge=.5+.5*Math.sin(v*52+u*38+seed*.031),barb=.5+.5*Math.cos(Math.abs(v)*23-u*120);
 let color=mix([.14,.31,.07],[.29,.24,.063],barb*.55);color=mix(color,[.42,.28,.06],1-sm(.89,1.15,eye));color=mix(color,[.035,.29,.23],1-sm(.69,.83,eye));color=mix(color,[.012,.11,.32],1-sm(.42,.58,eye));color=mix(color,[.012,.019,.035],1-sm(.22,.35,eye));color=color.map(c=>cl(c*(.86+.20*edge)));
 return {color,roughness:.34+.20*barb,height:.00021*barb,ocellus:1-sm(.83,1.15,eye)};
 }
 const a=base(p,variant,seed,face);let {color,roughness,height}=a;
 if(mesh.kind==="crane"&&part==="head"){const crown=sm(h[1]+d.head[1]*.35,h[1]+d.head[1]*.78,y)*sm(h[2]-.035,h[2]+.005,z);color=mix(color,[.56,.035,.025],crown);}
 if(mesh.kind==="flamingo"){if(part==="bill")color=mix(color,[.022,.014,.018],sm(.33,.365,z));if(part==="wing-1"||part==="wing1"||part?.startsWith("primary"))color=mix(color,[.74,.25,.31],sm(.18,.44,Math.abs(x))* (1-sm(.62,.79,Math.abs(x)))*.68);}
 if(mesh.kind==="peacock"){if(part==="crest")return {color:[.024,.28,.25],roughness:.4,height:.00012};if(part==="neck"||part==="head"||part==="body"){const band=.5+.5*Math.sin(95*y+61*z+21*x);color=mix(color,[.018,.16,.36],band*.48);roughness=.41+.13*band;}if(part?.startsWith("wing")||part?.startsWith("primary")){color=mix(color,[.29,.16,.064],.58);roughness=.68;}}
 if(mesh.kind==="bird"&&part==="body")color=mix(color,[.65,.53,.36],(1-sm(d.height-.035,d.height+.012,y))*.85);
 return {color,roughness,height};
 };
}

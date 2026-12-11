import {birdProfile} from "./fauna04b-mesh.mjs";
export function birdCoat04(mesh,profile=null){
 const d=profile??birdProfile(mesh.kind),[L,B,H]=d.body,h=d.neck.at(-1),cl=x=>Math.max(0,Math.min(1,x)),sm=(a,b,t)=>{const q=cl((t-a)/(b-a));return q*q*(3-2*q);},mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*cl(t));
 return (p,variant,seed=71,face=0)=>{
 const [x,y,z]=p,part=mesh.parts.find(q=>face>=q.start&&face<q.start+q.count)?.name;if(!part)throw Error("face");
 const a=Math.abs(x),primary=part.startsWith("primary"),wing=part.startsWith("wing")||primary,tail=part==="tail",hard=part==="bill"||part.startsWith("foot")||part.startsWith("leg");
 let color=d.coat,roughness=.78,height=0;
 if(hard){color=part==="bill"?d.billColor:d.legColor;roughness=part==="bill"?.43:.66;const ridge=.5+.5*Math.sin(y*180+z*35);height=part==="bill"?0:.00013*ridge;return {color:color.map(v=>cl(v*(.94+.08*ridge))),roughness,height};}
 const u=wing?a/(d.span*.5):z/L,v=wing?z/d.chord:(y-d.height)/H,row=u*(wing?22:14),phase=2*Math.PI*(row+.16*Math.sin(v*9+seed*.017)),edge=Math.pow(.5+.5*Math.cos(phase),10),barb=.5+.5*Math.sin(2*Math.PI*(v*28+.75*Math.sin(phase)+seed*.07)),grain=.5+.5*Math.sin(x*177+y*89+z*143+seed*.11);
 if(wing||tail){const primary=wing?sm(.49,.87,u):sm(-L*.38,-L*.5-d.tail,z);color=mix(color,d.tip,part.startsWith("primary")?Math.max(.68,primary):primary);if(mesh.kind==="spoonbill")color=mix(color,[.72,.19,.30],sm(.22,.72,u)*.65);if(mesh.kind==="osprey")color=mix(color,[.17,.10,.06],sm(.18,.48,u)*.82);}
 if(part==="body"){const dorsal=sm(d.height,d.height+H*.7,y);color=mix(color,d.tip,dorsal*.32);}
 if(part==="head"||part==="neck"){
 const eye=Math.exp(-(((a-d.head[0]*.91)/(d.head[0]*.21))**2+((y-h[1]-d.head[1]*.24)/(d.head[1]*.24))**2+((z-h[2]-d.head[2]*.13)/(d.head[2]*.27))**2));
 if(mesh.kind==="osprey"){const band=sm(d.head[0]*.55,d.head[0]*.9,a)*Math.exp(-(((y-h[1])/(d.head[1]*.35))**2));color=mix([.82,.78,.68],d.tip,band*.92);}
 if(mesh.kind==="heron")color=mix(color,d.tip,sm(h[1]+d.head[1]*.3,h[1]+d.head[1]*.85,y)*.65);
 if(mesh.kind==="pelican")color=mix(color,[.72,.67,.52],.55);
 if(mesh.kind==="ibis")color=mix(color,[.65,.31,.19],sm(h[2]+d.head[2]*.38,h[2]+d.head[2]*.85,z)*.65);
 color=mix(color,[.013,.010,.007],sm(.20,.62,eye));roughness-=.35*sm(.20,.62,eye);
 }
 color=color.map(c=>cl(c*(.93+.09*grain-.10*edge+.055*barb)));height=(.00038*(1-edge)+.00012*barb+.00007*grain)*(wing?1.3:1);
 return {color,roughness,height};
 };
}

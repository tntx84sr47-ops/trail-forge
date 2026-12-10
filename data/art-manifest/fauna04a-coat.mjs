// Original procedural species-specific color, coat relief and roughness field; no external images.
export function wildCoat(kind,p,variant,seed=41){
 const data={wolf:{base:[.28,.25,.21],light:[.57,.52,.43],dark:[.06,.052,.043],eye:[.108,.865,.655],s:[.018,.016,.026],variants:["gray","sable","black"]},fox:{base:[.48,.145,.031],light:[.77,.66,.47],dark:[.026,.022,.018],eye:[.066,.565,.445],s:[.012,.013,.018],variants:["red","cross","silver"]},rabbit:{base:[.30,.205,.11],light:[.64,.53,.37],dark:[.085,.052,.03],eye:[.057,.292,.296],s:[.012,.014,.015],variants:["agouti","sandy","dark"]}}[kind];if(!data||!data.variants.includes(variant)||!Number.isInteger(seed))throw Error("coat");
 const [x,y,z]=p,a=Math.abs(x),cl=x=>Math.max(0,Math.min(1,x)),sm=(a,b,t)=>{const q=cl((t-a)/(b-a));return q*q*(3-2*q);},mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*cl(t)),ell=(c,s)=>Math.exp(-(((a-c[0])/s[0])**2+((y-c[1])/s[1])**2+((z-c[2])/s[2])**2));
 const grain=.5+.5*Math.sin(148*x+17*y+29*z+seed*.13+2*Math.sin(67*z+20*y)),broad=.5+.5*Math.sin(41*x-23*y+13*z+seed*.21),fleck=.5+.5*Math.cos(82*x+53*y-18*z+seed*.61);
 let color=data.base,under=0,dorsal=0,leg=0,tail=0,nose=0,inner=0;
 if(kind==="wolf"){under=(1-sm(.48,.65,y))*.68*sm(-.5,-.33,z)*(1-sm(.52,.68,z));dorsal=sm(.68,.84,y)*(1-sm(.32,.48,z))*sm(-.53,-.38,z);leg=(1-sm(.07,.35,y))*.32;nose=sm(.80,.875,z);inner=ell([.123,.984,.58],[.05,.073,.045]);tail=(1-sm(-.97,-.76,z))*.45;}
 if(kind==="fox"){under=(1-sm(.34,.48,y))*sm(-.31,-.18,z)*(1-sm(.25,.36,z));under=Math.max(under,ell([.035,.458,.455],[.045,.08,.13])*.8);leg=(1-sm(.13,.28,y))*sm(-.42,-.32,z);tail=1-sm(-.82,-.68,z);nose=sm(.56,.605,z);inner=ell([.085,.667,.398],[.037,.06,.032]);dorsal=sm(.43,.54,y)*(1-sm(.28,.38,z))*.3;}
 if(kind==="rabbit"){under=(1-sm(.09,.18,y))*.5;dorsal=sm(.23,.31,y)*.48;tail=(1-sm(-.335,-.27,z))*.95;nose=sm(.355,.38,z)*.6;inner=ell([.067,.405,.24],[.03,.09,.038]);}
 if(variant==="sable")color=mix(color,[.37,.24,.14],.6);if(variant==="black"||variant==="dark")color=mix(color,data.dark,.7);if(variant==="silver")color=mix(color,[.13,.12,.11],.88);if(variant==="cross")color=mix(color,[.14,.085,.043],dorsal*.85);if(variant==="sandy")color=mix(color,[.52,.36,.19],.7);
 color=mix(color,data.dark,dorsal*.63+leg*.65);color=mix(color,data.light,under);color=mix(color,data.light,tail);color=mix(color,[.37,.16,.13],inner*.75);color=color.map(v=>cl(v*(.87+.19*grain+.10*broad+.06*fleck)));
 const eye=ell(data.eye,data.s);color=mix(color,[.012,.008,.006],sm(.30,.66,eye));color=mix(color,[.018,.014,.011],nose);const smooth=Math.max(sm(.3,.7,eye),nose);
 return {color,roughness:.81-.46*smooth,height:(.00055*(grain-.5)+.00035*(fleck-.5))*(1-smooth),eye,under,tail};
}

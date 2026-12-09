// M3j: adult age and feminine-presenting shape studies on shared topology.
// Original procedural study, not independent anatomical scan or age simulation.
import {identityPoint,portraitColor} from './npc-portable-identity.mjs';
export const npcAgeProfiles=[
 {id:'weaver',jaw:-.22,cheek:.14,nose:-.009,chin:-.008,brow:-.002,skin:[.58,.35,.24],weather:.16,age:.12,soft:.80,asym:.15},
 {id:'gardener',jaw:-.15,cheek:.22,nose:-.003,chin:-.004,brow:-.002,skin:[.44,.27,.18],weather:.36,age:.35,soft:.65,asym:.32},
 {id:'scholar',jaw:-.24,cheek:-.04,nose:.003,chin:-.010,brow:-.001,skin:[.64,.42,.30],weather:.12,age:.20,soft:.55,asym:-.25},
 {id:'elder-weaver',jaw:-.15,cheek:-.12,nose:.005,chin:-.004,brow:.003,skin:[.55,.34,.23],weather:.55,age:.85,soft:.45,asym:.55},
 {id:'elder-carpenter',jaw:.10,cheek:-.18,nose:.011,chin:.006,brow:.004,skin:[.45,.27,.18],weather:.75,age:.92,soft:.15,asym:-.70},
 {id:'elder-ferryman',jaw:.04,cheek:-.09,nose:.014,chin:.002,brow:.005,skin:[.39,.23,.15],weather:.88,age:.72,soft:.22,asym:.48}
];
const clamp=x=>Math.max(0,Math.min(1,x)),sm=x=>{x=clamp(x);return x*x*(3-2*x);},g=(x,m,s)=>Math.exp(-(((x-m)/s)**2));
function features(p){const [x,y,z]=p,a=Math.abs(x),mask=sm((y+.115)/.045)*(1-sm((y-.044)/.012))*sm((Math.hypot(a-.038,y-.03,z-.14)-.031)/.025)*sm((z+.015)/.085);
 const cheek=g(a,.064,.033)*g(y,-.026,.038),jowl=g(a,.062,.025)*g(y,-.073,.024),temple=g(a,.075,.025)*g(y,.023,.026),mouth=g(a,.035,.021)*g(y,-.046,.021);
 const fold=g(a,.031+Math.max(0,-y-.012)*.40,.0045)*g(y,-.035,.028),marionette=g(a,.035+Math.max(0,-y-.054)*.25,.0038)*g(y,-.067,.022),crease=fold+.55*marionette;
 return {x,y,z,a,mask,cheek,jowl,temple,mouth,crease};
}
export function ageIdentityPoint(p,v){
 const q=identityPoint(p,v),f=features(p),{x,y,mask,cheek,jowl,temple,mouth,crease}=f,age=v.age,soft=v.soft;
 return [q[0]+mask*(x*(.040*soft*cheek+.045*age*jowl-.035*age*temple)+.0025*v.asym*mouth),
 q[1]+mask*(-.009*age*jowl-.004*age*cheek+.003*soft*cheek+.002*v.asym*Math.sign(x)*mouth),
 q[2]+mask*(.007*soft*cheek-.005*age*temple+.003*age*jowl-.0014*age*crease+.0015*v.asym*Math.sign(x)*mouth)];
}
export function agePortraitColor(p,v){
 const c=portraitColor(p,v),{x,y,z,mask,crease,cheek}=features(p),mottle=.5+.5*Math.sin(x*207+y*109+z*154)*Math.sin(x*103-y*181+z*79),patch=v.age*mask*(.025*mottle+.055*crease);
 return c.map((x,i)=>clamp(x*(1-patch)+[.021,.008,.003][i]*v.age*mask*cheek));
}

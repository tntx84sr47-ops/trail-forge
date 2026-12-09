/** Hero-only hand surface and grip study. Metres, relative to original wrist.
 * Neither socket position nor input grip values are changed. */
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
const gauss=(x,c,w)=>Math.exp(-(((x-c)/w)**2));
export function digitPose(index,side,grip,speed){
 const g=clamp(grip),walk=clamp(speed/3.4)*.09,thumb=index===4;
 if(thumb)return [[-.22-.40*g-walk,side*.32*g,side*(.47-.24*g)],[-.15-.42*g,0,0],[-.08-.28*g,0,0]];
 const curl=[.91,1,1.07,1.12][index]??1;
 return [[-.12-g*.94*curl-walk,0,side*(index-1.5)*.047*(1-g)],[-.20-g*1.04*curl,0,0],[-.08-g*.68*curl,0,0]];
}
export function handSurface(point,digit){
 const [x,y,z]=point;
 if(!digit){
  const dorsal=smooth((-z-.003)/.010),palm=smooth((z-.003)/.010),mask=gauss(y,-.033,.022);
  const tendons=[-.022,-.007,.009,.023].reduce((s,c)=>s+gauss(x,c,.0035),0);
  const creases=gauss(y,-.034+.40*x,.0027)+gauss(y,-.050-.15*x,.0024);
  const relief=.0008*dorsal*mask*tendons-.00045*palm*mask*creases;
  return {position:[x,y,z+Math.sign(z)*relief],tone:[1-.025*palm*mask*creases,1-.055*palm*mask*creases,1-.05*palm*mask*creases],nail:0};
 }
 const tip=digit.y-digit.length,dx=x-digit.x,dz=z-digit.z,dorsal=smooth((-dz)/Math.max(.001,digit.width*.65));
 const nail=gauss(dx,0,digit.width*.48)*gauss(y,tip+.008,.0065)*dorsal;
 const knuckle=gauss(y,digit.y-digit.length/3,.0045)*dorsal;
 const fold=gauss(y,digit.y-digit.length/3,.0025)*smooth(dz/(digit.width*.65));
 const r=Math.hypot(dx,dz),d=.00065*nail+.00055*knuckle-.00035*fold;
 return {position:r>1e-8?[x+dx/r*d,y,z+dz/r*d]:point,tone:[1+.035*knuckle-.025*fold,1-.035*knuckle-.06*fold,1-.045*knuckle-.05*fold],nail};
}
/** Small radial age correction; keep wrist and all digit bone positions fixed. */
export function handAgeWidth(age,y){
 const a=Number.isFinite(age)?clamp(age,14,42):25;
 const shape=a<=25?-.065*(1-smooth((a-14)/11)):.025*smooth((a-25)/17);
 return 1+shape*smooth((-y+.006)/.045);
}

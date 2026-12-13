import {loft,ring,gauss,hexRGB,blendRGB,type Surface} from './anatomy-surface.ts';
export type HorseAnatomyPalette={coat:string;deep:string;mane:string;marking?:'blaze'|'star'|'none'};
export const BAY:HorseAnatomyPalette={coat:'#8a5533',deep:'#6a3e24',mane:'#1a120c',marking:'blaze'};
export type SculptDetail='near'|'mid'|'far';
/** Far is the horse you are not looking at: few rings, one smoothing step. */
function seg(detail:SculptDetail,near:number,mid:number,far:number):number{return detail==='far'?far:detail==='mid'?mid:near;}
/** Root space: +X forward, Y up. The horse's ribcage, shoulder, neck and croup
 * share one surface; animated head, legs and tail keep their original pivots. */
export function horseBody(p:HorseAnatomyPalette=BAY,detail:SculptDetail='near'):Surface{
 const base=hexRGB(p.coat),deep=hexRGB(p.deep);
 const key=[ring(-1.02,1.28,0,.045,.10),ring(-.91,1.28,0,.29,.34),
 ring(-.67,1.28,0,.41,.455),ring(-.36,1.23,0,.405,.47),ring(-.06,1.24,0,.405,.48),
 ring(.22,1.30,0,.39,.44),ring(.45,1.40,0,.31,.36),ring(.62,1.57,0,.23,.31),
 ring(.78,1.77,0,.175,.245),ring(.94,1.98,0,.135,.17),ring(1.09,2.05,0,.115,.125)];
 return loft(key,seg(detail,48,24,12),seg(detail,4,2,1),'horse',base,(v,_t,a)=>{
   const [x,y,z]=v, side=Math.abs(Math.cos(a));
   const shoulder=.025*gauss(x,.42,.24)*gauss(y,1.32,.24)*side;
   const flank=-.024*gauss(x,-.34,.19)*gauss(y,1.11,.17)*side;
   return [x,y,z+Math.sign(z)*(shoulder+flank)];
 },(v,_t,a)=>blendRGB(base,deep,.10+.45*gauss(v[1],.95,.24)+.12*Math.abs(Math.cos(a))));
}
export function horseHead(p:HorseAnatomyPalette=BAY,detail:SculptDetail='near'):Surface{
 const base=hexRGB(p.coat),deep=hexRGB(p.deep);
 const key=[ring(-.15,-.02,0,.105,.105),ring(-.07,.005,0,.147,.164),
 ring(.04,.005,0,.155,.165),ring(.15,-.025,0,.128,.134),
 ring(.25,-.066,0,.097,.105),ring(.35,-.083,0,.091,.086),
 ring(.43,-.078,0,.077,.075),ring(.48,-.071,0,.035,.040)];
 return loft(key,seg(detail,40,20,10),seg(detail,3,3,2),'horse',base,(v,_t,a)=>{
   const x=v[0],y=v[1],z=v[2];const jaw=.015*gauss(x,.09,.10)*gauss(y,-.12,.05)*Math.abs(Math.cos(a));
   // Eyelid crease: a shallow groove above each eye, in the sculpt itself.
   const crease=gauss(x,.17,.045)*gauss(y,.055,.028)*gauss(Math.abs(z),.12,.035);
   return [x,y-0.014*crease,z+Math.sign(z)*jaw];
 },v=>{const muzzle=gauss(v[0],.46,.085);const nostril=gauss(v[0],.40,.038)*gauss(v[1],-.055,.024)*gauss(Math.abs(v[2]),.076,.027);const coat=blendRGB(blendRGB(base,deep,.18+.56*gauss(v[0],.45,.15)),[.12,.085,.065],Math.min(.9,.50*muzzle+.70*nostril));const width=.025+.014*gauss(v[0],.13,.13)+.003*Math.sin(v[0]*85);const stripe=Math.max(0,Math.min(1,(width-Math.abs(v[2]))/.008))*Math.max(0,Math.min(1,(v[1]-.015)/.045))*gauss(v[0],.18,.28);const mark=p.marking==='blaze'?stripe:p.marking==='star'?stripe*gauss(v[0],.22,.08):0;const lid=gauss(v[0],.17,.04)*gauss(v[1],.06,.03)*gauss(Math.abs(v[2]),.12,.04);return blendRGB(blendRGB(coat,[.86,.81,.73],mark),deep,Math.min(.55,lid*.9));});
}
/** Leg joints local to existing motionLegs pivot; whole lower limb surface,
 * narrower cannon and defined fetlock/hoof. No change to hoof contact height. */
export function horseLeg(hind:boolean,p:HorseAnatomyPalette=BAY,detail:SculptDetail='near'):Surface{
 const coat=hexRGB(p.coat),deep=hexRGB(p.deep);
 const k=hind?[
 ring(.035,-1.13,0,.075,.086),ring(.035,-1.04,0,.071,.081),ring(.005,-.96,0,.048,.055),
 ring(-.035,-.72,0,.043,.050),ring(-.085,-.55,0,.078,.077),ring(.015,-.35,0,.115,.14),ring(.02,-.13,0,.15,.17),ring(.01,.14,0,.13,.14)
 ]:[
 ring(.035,-1.13,0,.074,.083),ring(.035,-1.04,0,.070,.079),ring(.002,-.95,0,.047,.053),
 ring(-.01,-.69,0,.046,.052),ring(0,-.53,0,.068,.069),ring(.015,-.33,0,.084,.095),ring(0,-.12,0,.115,.115),ring(.01,.14,0,.12,.13)
 ];
 return loft(k,seg(detail,28,16,8),seg(detail,3,3,2),'human',coat,undefined,v=>v[1]<-1.025?[.10,.08,.065]:blendRGB(coat,deep,.24+.62*gauss(v[1],-.83,.42)));
}

/** Crest along the curved neck, with narrow locks following its flow. */
export function horseMane(p:HorseAnatomyPalette=BAY,detail:SculptDetail='near'):Surface{
 const base=hexRGB(p.mane);
 const key=[ring(.18,1.71,0,.018,.012),ring(.36,1.77,0,.053,.047),ring(.52,1.87,0,.067,.066),ring(.70,2.01,0,.064,.061),ring(.87,2.14,0,.057,.057),ring(1.03,2.21,0,.044,.041),ring(1.12,2.22,0,.014,.019)];
 return loft(key,seg(detail,24,12,8),seg(detail,4,2,1),'horse',base,(v,t,a)=>{
  const ripple=.007*Math.sin(a*7+t*26)*Math.sin(t*Math.PI);
  return [v[0],v[1]+ripple,v[2]+Math.cos(a)*ripple];
 },(_v,t,a)=>blendRGB(base,[.29,.22,.16],.12+.11*Math.sin(a*7+t*26)));
}

/** Local to the original rotating tail mesh (long axis is Y).
 * Curves progressively toward the rump at the root, then falls in tapered
 * strands. One surface; no new simulated hair bones. */
export function horseTail(p:HorseAnatomyPalette=BAY,detail:SculptDetail='near'):Surface{
 const base=hexRGB(p.mane);
 const keys=[ring(-.055,-.49,.018,.006,.012),ring(-.030,-.43,.014,.037,.028),
 ring(.004,-.31,.008,.067,.051),ring(.025,-.16,.002,.083,.061),
 ring(.033,.01,0,.081,.066),ring(.024,.17,0,.060,.053),
 ring(.008,.31,0,.038,.037),ring(0,.43,0,.017,.023)];
 return loft(keys,seg(detail,32,16,8),seg(detail,3,2,1),'human',base,(v,t,a)=>{
   const f=.009*Math.sin(a*9+t*18)*Math.sin(t*Math.PI);
   return[v[0]+Math.cos(a)*f,v[1],v[2]+Math.sin(a)*f];
 },(_v,t,a)=>blendRGB(base,[.33,.25,.19],.09+.09*Math.sin(a*9+t*18)));
}

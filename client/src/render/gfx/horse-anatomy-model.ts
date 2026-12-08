import {loft,ring,gauss,hexRGB,blendRGB,type Vec3,type RGB,type Surface} from './anatomy-surface.ts';
export type HorseAnatomyPalette={coat:string;deep:string;mane:string};
export const BAY:HorseAnatomyPalette={coat:'#8a5533',deep:'#6a3e24',mane:'#1a120c'};
/** Root space: +X forward, Y up. The horse's ribcage, shoulder, neck and croup
 * share one surface; animated head, legs and tail keep their original pivots. */
export function horseBody(p:HorseAnatomyPalette=BAY,detail:'near'|'mid'='near'):Surface{
 const base=hexRGB(p.coat),deep=hexRGB(p.deep);
 const key=[ring(-1.02,1.28,0,.045,.10),ring(-.91,1.28,0,.29,.34),
 ring(-.67,1.28,0,.41,.455),ring(-.36,1.23,0,.405,.47),ring(-.06,1.24,0,.405,.48),
 ring(.22,1.30,0,.39,.44),ring(.45,1.40,0,.31,.36),ring(.62,1.57,0,.23,.31),
 ring(.78,1.77,0,.175,.245),ring(.94,1.98,0,.135,.17),ring(1.09,2.05,0,.115,.125)];
 return loft(key,detail==='near'?48:24,detail==='near'?4:2,'horse',base,(v,t,a)=>{
   const [x,y,z]=v, side=Math.abs(Math.cos(a));
   const shoulder=.025*gauss(x,.42,.24)*gauss(y,1.32,.24)*side;
   const flank=-.024*gauss(x,-.34,.19)*gauss(y,1.11,.17)*side;
   return [x,y,z+Math.sign(z)*(shoulder+flank)];
 },(v,t,a)=>blendRGB(base,deep,.10+.45*gauss(v[1],.95,.24)+.12*Math.abs(Math.cos(a))));
}
export function horseHead(p:HorseAnatomyPalette=BAY,detail:'near'|'mid'='near'):Surface{
 const base=hexRGB(p.coat),deep=hexRGB(p.deep);
 const key=[ring(-.15,-.02,0,.105,.105),ring(-.07,.005,0,.147,.164),
 ring(.04,.005,0,.155,.165),ring(.15,-.025,0,.128,.134),
 ring(.25,-.066,0,.097,.105),ring(.35,-.083,0,.091,.086),
 ring(.43,-.078,0,.077,.075),ring(.48,-.071,0,.035,.040)];
 return loft(key,detail==='near'?40:20,3,'horse',base,(v,t,a)=>{
   const x=v[0],y=v[1],z=v[2];const jaw=.015*gauss(x,.09,.10)*gauss(y,-.12,.05)*Math.abs(Math.cos(a));
   return [x,y,z+Math.sign(z)*jaw];
 },v=>blendRGB(base,deep,.18+.56*gauss(v[0],.45,.15)));
}
/** Leg joints local to existing motionLegs pivot; whole lower limb surface,
 * narrower cannon and defined fetlock/hoof. No change to hoof contact height. */
export function horseLeg(hind:boolean,p:HorseAnatomyPalette=BAY,detail:'near'|'mid'='near'):Surface{
 const coat=hexRGB(p.coat),deep=hexRGB(p.deep);
 const k=hind?[
 ring(.035,-1.13,0,.075,.086),ring(.035,-1.04,0,.071,.081),ring(.005,-.96,0,.048,.055),
 ring(-.035,-.72,0,.043,.050),ring(-.085,-.55,0,.078,.077),ring(.015,-.35,0,.115,.14),ring(.02,-.13,0,.15,.17),ring(0,.02,0,.13,.14)
 ]:[
 ring(.035,-1.13,0,.074,.083),ring(.035,-1.04,0,.070,.079),ring(.002,-.95,0,.047,.053),
 ring(-.01,-.69,0,.046,.052),ring(0,-.53,0,.068,.069),ring(.015,-.33,0,.084,.095),ring(0,-.12,0,.115,.115),ring(0,.02,0,.12,.13)
 ];
 return loft(k,detail==='near'?28:16,3,'human',coat,undefined,v=>v[1]<-1.025?[.10,.08,.065]:blendRGB(coat,deep,.24+.62*gauss(v[1],-.83,.42)));
}

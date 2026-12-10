import {loft,ring,hexRGB,blendRGB,gauss,type Surface,type Vec3} from './anatomy-surface.ts';
import type {HumanSculpt} from './human-anatomy-model.ts';
import {waistRings,tuckedFoldMask} from './hero-waist-fit.mjs';
import {shoulderCap,shoulderTorso} from './hero-shoulder-fit.mjs';
import {bootProfile,soleProfile,leatherDetails,soleDetail,BOOT_LIMITS,recessBootCollar} from './hero-boot-study.mjs';
export type HeroLimb='arm'|'leg';
export const HERO_JOINT_Y={arm:-.30,leg:-.40} as const;
export function heroJointWeight(y:number,kind:HeroLimb):number{
 const j=HERO_JOINT_Y[kind],r=kind==='arm'?.075:.095;
 const t=Math.max(0,Math.min(1,(j+r-y)/(2*r)));return t*t*(3-2*t);
}
/** Full-length sleeves/trousers for one approved adult pilot. Actual original
 * shoulder/elbow/hip/knee positions are preserved. No bare-skin or shorts override. */
export function heroClothedLimb(o:HumanSculpt,kind:HeroLimb,detail:'near'|'mid'='near',roundedSide=0):Surface{
 const w=.88+o.build*.30,c=hexRGB(kind==='arm'?o.top:o.bottom);
 const keys=kind==='arm'?[
 ring(0,-.566,0,.039*w,.040*w),ring(0,-.53,0,.043*w,.043*w),
 ring(0,-.44,0,.052*w,.048*w),ring(0,-.35,-.005,.060*w,.055*w),
 ring(0,-.30,-.004,.061*w,.059*w),ring(0,-.23,0,.065*w,.061*w),
 ring(0,-.13,0,.076*w,.070*w),...(roundedSide?shoulderCap(o.build,roundedSide).map(([x,y,z,rx,rz]:number[])=>ring(x,y,z,rx,rz)):[ring(0,-.035,0,.083*w,.079*w),ring(0,.045,0,.063*w,.064*w)])
 ]:[
 ring(0,-.785,0,.055*w,.062*w),ring(0,-.72,-.004,.058*w,.063*w),
 ring(0,-.59,-.014,.072*w,.078*w),ring(0,-.47,-.009,.078*w,.081*w),
 ring(0,-.40,.008,.079*w,.081*w),ring(0,-.31,.004,.085*w,.084*w),
 ring(0,-.16,.003,.098*w,.101*w),ring(0,-.025,0,.101*w,.098*w),ring(0,.065,0,.093*w,.092*w)
 ];
 const j=HERO_JOINT_Y[kind];
 return loft(keys,detail==='near'?36:20,detail==='near'?4:2,'human',c,(p,_t,a)=>{
   const [x,y,z]=p,fold=.0055*Math.sin((y-j)*80+1.7*Math.sin(a*3))*gauss(y,j,.095)+.002*Math.sin(a*9+y*19);
   const seam=.002*gauss(Math.cos(a),1,.05);
   const f=(fold+seam)*(roundedSide&&kind==='arm'?Math.max(0,Math.min(1,(.07-y)/.09)):1);
   return [x+Math.cos(a)*f,y,z+Math.sin(a)*f];
 },(p,_t,a)=>blendRGB(c,[.17,.14,.10],.045+.045*gauss(p[1],j,.06)+.025*Math.sin(a*9+p[1]*19)));
}
/** Side silhouette and normalized weights can be tested without WebGL. */
export function skinHeroYZ(y:number,z:number,kind:HeroLimb,bend:number):[number,number]{
 const j=HERO_JOINT_Y[kind],w=heroJointWeight(y,kind),co=Math.cos(bend),si=Math.sin(bend);
 return [y*(1-w)+(j+(y-j)*co-z*si)*w,z*(1-w)+((y-j)*si+z*co)*w];
}
export function heroTunic(o:HumanSculpt,detail:'near'|'mid'='near',tucked=false,rounded=false):Surface{
 const w=.88+o.build*.30,c=hexRGB(o.top);
 const lower=tucked?waistRings(o.build).shirt.map(([y,x,z]:number[])=>ring(0,y,0,x,z)):[ring(0,-.105,0,.180*w,.132),ring(0,-.045,0,.179*w,.130),ring(0,.07,0,.166*w,.119)];
 const keys=[...lower,ring(0,.18,-.008,.161*w,.121),
 ring(0,.30,-.009,.173*w,.132),...(rounded?shoulderTorso(o.build).map(([y,rx,rz]:number[])=>ring(0,y,0,rx,rz)):[ring(0,.43,.006,.221*w,.145),ring(0,.50,-.003,.265*w,.116),ring(0,.55,-.005,.225*w,.103),ring(0,.605,0,.097,.075),ring(0,.65,0,.063,.059)])];
 return loft(keys,detail==='near'?48:24,detail==='near'?4:2,'human',c,(p,_t,a)=>{
   const [x,y,z]=p,lower=gauss(y,.02,.17);
   const fold=.008*Math.sin(a*9+y*17)*lower+.003*Math.sin(a*13-y*23)*gauss(y,.37,.20);
   const f=fold*(tucked?tuckedFoldMask(y):1);return [x+Math.cos(a)*f,y,z+Math.sin(a)*f];
 },(p,_t,a)=>blendRGB(c,[.15,.12,.09],.06+.04*Math.cos(a*9+p[1]*17)+.05*gauss(p[1],.07,.08)));
}
export function heroPelvis(o:HumanSculpt,detail:'near'|'mid'='near',tucked=false):Surface{
 const c=hexRGB(o.bottom),w=.88+o.build*.30;
 return loft([ring(0,-.16,0,.135*w,.087),ring(0,-.11,0,.180*w,.112),
 ring(0,-.045,0,.204*w,.13),ring(0,.025,0,.192*w,.127),...(tucked?waistRings(o.build).trousers.map(([y,x,z]:number[])=>ring(0,y,0,x,z)):[ring(0,.095,0,.155*w,.105)])],detail==='near'?36:20,3,'human',c);
}
export function heroWaistBelt(o:HumanSculpt,detail:'near'|'mid'='near'):Surface{
 const keys=waistRings(o.build).belt.map(([y,x,z]:number[])=>ring(0,y,0,x,z));
 // Closed internal cap faces are omitted: this is an external band, not a solid disk.
 const segments=detail==='near'?48:24,s=loft(keys,segments,2,'human',hexRGB('#473023'));
 const count=s.positions.length/3-2;s.positions.length=count*3;s.colors.length=count*3;s.uv.length=count*2;s.indices=s.indices.filter((_,i)=>i<s.indices.length-segments*6);return s;
}
export function heroNeck(o:HumanSculpt):Surface{
 return loft([ring(0,.565,-.004,.060,.060),ring(0,.635,-.004,.061,.061),ring(0,.71,0,.055,.052),ring(0,.735,.008,.064,.064)],24,3,'human',hexRGB(o.skin));
}
export function heroHand(o:HumanSculpt):Surface{
 const c=hexRGB(o.skin);
 return loft([ring(0,-.342,.017,.023,.024),ring(0,-.326,.014,.040,.026),ring(0,-.30,.007,.043,.031),ring(0,-.274,0,.031,.029),ring(0,-.248,0,.031,.029)],24,3,'human',c,(p:Vec3,_t,a)=>[p[0],p[1],p[2]+.003*Math.cos(a*4)*gauss(p[1],-.323,.016)]);
}

/** Boot fits the original foot pivot: original sole extends to y=-.009,
 * front to z=.21, back to z=-.06. Sculpted instep and tapered ankle.
 * Gear-boot socket is independent and may still override this base appearance. */
export function heroBoot(color:string,detail:'near'|'mid'='near'):Surface{
 const c=hexRGB(color);
 return loft([ring(0,.011,.065,.058,.137),ring(0,.024,.068,.060,.140),
 ring(0,.055,.066,.061,.132),ring(0,.087,.039,.064,.101),
 ring(0,.123,.006,.068,.068),ring(0,.173,0,.066,.067),ring(0,.185,0,.064,.065)],detail==='near'?32:16,3,'human',c,(p,_t,a)=>{
  const d=.0035*Math.sin(p[1]*83+a*3)*gauss(p[1],.115,.06);return [p[0]+Math.cos(a)*d,p[1],p[2]+Math.sin(a)*d];
 },(p)=>blendRGB(c,[.12,.085,.055],.055+.10*gauss(p[1],.04,.03)));
}
export function heroBootSole(detail:'near'|'mid'='near'):Surface{
 return loft([ring(0,-.009,.065,.054,.130),ring(0,-.003,.065,.060,.138),ring(0,.014,.065,.061,.140),ring(0,.021,.065,.058,.137)],detail==='near'?32:16,2,'human',hexRGB('#29221c'));
}

/** Replacement boot on the original foot anchor. Tread relief stays above floor. */
export function heroLeatherBoot(color:string,detail:'near'|'mid'='near'):Surface{
 const c=hexRGB(color),segments=detail==='near'?48:24;
 return recessBootCollar(loft(bootProfile().map(([y,z,rx,rz]:number[])=>ring(0,y,z,rx,rz)),segments,4,'human',c,(p,_t,a)=>{
  const d=leatherDetails(p[0],p[1],p[2],a).d;
  return [p[0]+Math.cos(a)*d,p[1],Math.max(BOOT_LIMITS.heel,Math.min(BOOT_LIMITS.toe,p[2]+Math.sin(a)*d))];
 },(p,_t,a)=>{const t=leatherDetails(p[0],p[1],p[2],a).tone;return [c[0]*t,c[1]*t,c[2]*t];}),segments);
}
export function heroLeatherSole(detail:'near'|'mid'='near'):Surface{
 const c=hexRGB('#29221c');
 return loft(soleProfile().map(([y,z,rx,rz]:number[])=>ring(0,y,z,rx,rz)),detail==='near'?56:28,3,'human',c,(p,_t,a)=>{
  const d=soleDetail(p[1],a).d;return [p[0]+Math.cos(a)*d,Math.max(BOOT_LIMITS.floor,p[1]),Math.max(BOOT_LIMITS.heel,Math.min(BOOT_LIMITS.toe,p[2]+Math.sin(a)*d))];
 },(p,_t,a)=>{const t=soleDetail(p[1],a).tone;return [c[0]*t,c[1]*t,c[2]*t];});
}

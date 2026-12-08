import {loft,ring,gauss,hexRGB,blendRGB,type Surface,type Vec3,type RGB} from './anatomy-surface.ts';
/** +Z front, head origin matches hero-adult head pivot. Adult only.
 * Distinct mature NPC and youthful adult hero; no child rig scaling. */
export interface HumanSculpt {skin:string;hair:string;top:string;bottom:string;build:number;female:boolean;age:'young'|'mature';}
export function humanFace(o:HumanSculpt,detail:'near'|'mid'='near'):Surface{
 const skin=hexRGB(o.skin),hair=hexRGB(o.hair),old=o.age==='mature',wide=(o.female?.93:1)*(old?1.045:1);
 const key=[
 ring(0,-.151,.034,.016,.028),ring(0,-.135,.025,.064*wide,.070),
 ring(0,-.108,.012,.101*wide,.107),ring(0,-.070,.000,.119*wide,.127),
 ring(0,-.032,-.005,.131*wide,.138),ring(0,.010,-.004,.138*wide,.143),
 ring(0,.047,-.005,.136*wide,.141),ring(0,.085,-.013,.137*wide,.139),
 ring(0,.126,-.018,.123*wide,.123),ring(0,.158,-.020,.089,.088),
 ring(0,.174,-.023,.012,.018)
 ];
 const sculpt=(p:Vec3,_t:number,a:number):Vec3=>{
  const [x,y,z]=p,front=Math.max(0,Math.sin(a))**5,xx=Math.abs(x);
  // Brow ridge and eye socket, cheekbone, nasal bridge/tip, lips and chin
  // are continuous displacements of the skin, not overlapping spheres.
  const socket=-.014*gauss(xx,.057,.027)*gauss(y,.035,.022);
  const brow=.011*gauss(xx,.058,.037)*gauss(y,.065,.017);
  const cheek=(old?.017:.014)*gauss(xx,.087,.035)*gauss(y,-.014,.026);
  const bridge=.032*gauss(x,0,.020)*gauss(y,.021,.045);
  const tip=.039*gauss(x,0,.024)*gauss(y,-.030,.018);
  const alar=.015*gauss(xx,.020,.015)*gauss(y,-.042,.014)-.006*gauss(xx,.018,.008)*gauss(y,-.044,.006);
  const lips=.012*gauss(x,0,.041)*gauss(y,-.080,.013)-.005*gauss(x,0,.036)*gauss(y,-.082,.004);
  const chin=.012*gauss(x,0,.051)*gauss(y,-.119,.018);
  const fold=old?-.005*gauss(xx,.047+Math.max(0,-y-.04)*.35,.008)*gauss(y,-.065,.040):0;
  return [x,y,z+front*(socket+brow+cheek+bridge+tip+alar+lips+chin+fold)];
 };
 const tint=(p:Vec3,_t:number,a:number):RGB=>{
  const front=Math.max(0,Math.sin(a))**4,x=Math.abs(p[0]),y=p[1];
  const flush=.14*front*gauss(x,.075,.046)*gauss(y,-.014,.045);
  const shade=.11*front*gauss(x,.057,.032)*gauss(y,.036,.025);
  const mouth=front*gauss(x,0,.043)*gauss(y,-.080,.013);const crease=front*gauss(x,0,.035)*gauss(y,-.083,.004);const brow=front*gauss(x,.058,.033)*gauss(y,.069-.13*(x-.058),.0055);const nostril=front*gauss(x,.018,.007)*gauss(y,-.044,.005);let c=blendRGB(blendRGB(skin,[.62,.31,.24],flush),[.38,.29,.23],shade);c=blendRGB(c,[.49,.22,.18],.42*mouth);c=blendRGB(c,[.18,.09,.07],.72*crease+.40*nostril);return blendRGB(c,hair,.83*brow);
 };
 return loft(key,detail==='near'?64:32,detail==='near'?4:2,'human',skin,sculpt,tint);
}
/** Fitted garment, shoulder-to-waist topology, collar and seam relief.
 * Torso coordinates are local to HIP_Y in existing hero rig. */
export function humanTorso(o:HumanSculpt,detail:'near'|'mid'='near'):Surface{
 const c=hexRGB(o.top),w=.88+Math.max(0,Math.min(1,o.build))*.28;
 const shape=o.female?.91:1;
 const key=[ring(0,.04,0,.158*w,.110),ring(0,.12,0,.167*w,.117),
 ring(0,.25,-.009,.153*w,.120),ring(0,.34,-.006,.175*w,.137),
 ring(0,.43,.002,.216*w*shape,.140),ring(0,.49,-.003,.239*w*shape,.123),
 ring(0,.55,-.006,.186*w,.104),ring(0,.60,-.007,.078,.065),ring(0,.62,0,.058,.053)];
 return loft(key,detail==='near'?48:24,3,'human',c,(p,t,a)=>{
  const f=.0045*Math.sin(a*7+t*13)*Math.sin(t*Math.PI)+.003*Math.sin(a*13-t*22)*gauss(t,.28,.19);
  return [p[0]+Math.cos(a)*f,p[1],p[2]+Math.sin(a)*f];
 },(p,t,a)=>blendRGB(c,[.15,.13,.10],.055+.045*Math.cos(a*7+t*13)+.045*gauss(t,.1,.10)));
}
export function humanLimb(o:HumanSculpt,kind:'upperArm'|'forearm'|'thigh'|'shin',detail:'near'|'mid'='near'):Surface{
 const w=.88+o.build*.28,cloth=kind==='thigh'||kind==='shin'?o.bottom:o.top;
 const c=hexRGB(cloth),s=detail==='near'?24:16;
 const keys=kind==='upperArm'?[ring(0,-.31,0,.050*w,.050*w),ring(0,-.23,0,.062*w,.057*w),ring(0,-.13,0,.077*w,.066*w),ring(0,-.035,0,.084*w,.075*w),ring(0,.035,0,.051*w,.051*w)]:
 kind==='forearm'?[ring(0,-.265,0,.036*w,.034*w),ring(0,-.18,0,.044*w,.041*w),ring(0,-.08,0,.057*w,.048*w),ring(0,.015,0,.049*w,.048*w)]:
 kind==='thigh'?[ring(0,-.40,0,.065*w,.062*w),ring(0,-.30,0,.076*w,.078*w),ring(0,-.15,.008,.092*w,.094*w),ring(0,.035,0,.092*w,.087*w)]:
 [ring(0,-.38,0,.048*w,.055*w),ring(0,-.25,-.012,.059*w,.070*w),ring(0,-.13,-.018,.073*w,.080*w),ring(0,-.015,0,.069*w,.065*w)];
 return loft(keys,s,3,'human',c,(p,t,a)=>{const d=.0035*Math.sin(a*6+t*22)*Math.sin(t*Math.PI);return[p[0]+Math.cos(a)*d,p[1],p[2]+Math.sin(a)*d];});
}

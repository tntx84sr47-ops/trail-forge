import {loft,ring,hexRGB,blendRGB,type Surface} from './anatomy-surface.ts';
import {BAY,type HorseAnatomyPalette} from './horse-anatomy-model.ts';
/** One continuous surface crossing the knee. Weights describe the existing
 * two-link experimental rig only; not yet a full equine skeleton. */
export const KNEE_Y=-.58;
export function kneeWeight(y:number):number{
 const t=Math.max(0,Math.min(1,(KNEE_Y+.105-y)/.21));
 return t*t*(3-2*t);
}
export function skinnedLegSurface(hind:boolean,p:HorseAnatomyPalette=BAY,detail:'near'|'mid'='near'):Surface{
 const c=hexRGB(p.coat),deep=hexRGB(p.deep);
 const keys=[
  ring(0,-1.155,0,.047,.052),ring(0,-1.09,0,.054,.058),ring(0,-.98,0,.047,.051),
  ring(0,-.78,0,.050,.055),ring(0,-.64,0,.061,.067),ring(0,-.58,0,.071,.078),
  ring(0,-.49,0,.076,.083),ring(.012,-.30,0,hind?.115:.092,hind?.13:.10),
  ring(0,-.08,0,hind?.15:.115,hind?.16:.12),ring(0,.08,0,.095,.10)];
 return loft(keys,detail==='near'?28:16,detail==='near'?4:2,'human',c,undefined,(v)=>blendRGB(c,deep,.18+.54*kneeWeight(v[1])));
}
export function legSkinWeights(s:Surface):{indices:Uint16Array;weights:Float32Array}{
 const n=s.positions.length/3,indices=new Uint16Array(n*4),weights=new Float32Array(n*4);
 for(let i=0;i<n;i++){const w=kneeWeight(s.positions[i*3+1]!);indices[i*4+1]=1;weights[i*4]=1-w;weights[i*4+1]=w;}
 return {indices,weights};
}
/** Exact 2D linear blend skinning reference, for QA without WebGL. */
export function skinLegXY(x:number,y:number,upper:number,lower:number):[number,number]{
 const co=Math.cos(upper),si=Math.sin(upper),w=kneeWeight(y);
 const aX=x*co-y*si,aY=x*si+y*co;
 const kX=-KNEE_Y*si,kY=KNEE_Y*co,ca=Math.cos(upper+lower),sa=Math.sin(upper+lower);
 const bX=kX+x*ca-(y-KNEE_Y)*sa,bY=kY+x*sa+(y-KNEE_Y)*ca;
 return [aX*(1-w)+bX*w,aY*(1-w)+bY*w];
}

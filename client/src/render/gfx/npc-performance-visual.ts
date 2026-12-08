import type { NpcArtRecipe } from './npc-art-recipes.ts';
import type { PoseVec } from '../../actors/pose.ts';

const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
function seedFor(id:string):number{
 let h=2166136261;
 for(let i=0;i<id.length;i++){h^=id.charCodeAt(i);h=Math.imul(h,16777619);}
 return (h>>>0)/4294967296;
}
const profile={
 elder:{breath:.012,lean:.07,roll:.018,gesture:.15,tempo:.8},
 steady:{breath:.009,lean:.015,roll:.012,gesture:.11,tempo:.85},
 open:{breath:.011,lean:.01,roll:.022,gesture:.23,tempo:1.04},
 reserved:{breath:.008,lean:.025,roll:.01,gesture:.075,tempo:.7},
 child:{breath:.011,lean:.015,roll:.025,gesture:.18,tempo:1.15},
} as const;
/** Additive target-pose layer. Call once before Poser smoothing, not after FK.
 * No position, root yaw, locomotion, feet, stamina, quest or AI changes.
 * Idle/talk only; don't apply in work, carry, combat, ride, swim or action overlays.
 * The talk signal must come from the actual scene speaker; no invented dialogue.
 */
export class NpcPerformanceVisual {
 private clock=0;
 private weight=0;
 private readonly seed:number;
 private readonly style:NpcArtRecipe['posture'];constructor(id:string,style:NpcArtRecipe['posture']){this.style=style;this.seed=seedFor(id);}
 apply(pose:PoseVec,dt:number,anim:string,isSpeaking:boolean,actionOverlay=false):void{
   if(!Number.isFinite(dt)||dt<=0)return;
   dt=Math.min(dt,.1);this.clock=(this.clock+dt)%3600;
   const permitted=!actionOverlay&&(anim==='idle'||anim==='talk');
   this.weight+=(Number(permitted)-this.weight)*(1-Math.exp(-dt*9));
   if(!permitted)return; // never leak gestures into locomotion or work
   const p=profile[this.style],w=clamp(this.weight,0,1),t=this.clock;
   const phase=this.seed*Math.PI*2;
   const breath=Math.sin(t*2.1*p.tempo+phase);
   const sway=Math.sin(t*.79*p.tempo+phase);
   pose.torsoRX+=(p.lean+breath*p.breath)*w;
   pose.torsoRZ+=sway*p.roll*w;
   pose.headRX-=p.lean*.43*w;
   // Existing gaze controller owns head yaw. Add only a small nod to a real line.
   if(isSpeaking&&anim==='talk'){
     const pulse=Math.max(0,Math.sin(t*2.4*p.tempo+phase))**2;
     const amplitude=p.gesture*pulse*w;
     pose.sRx-=amplitude;pose.eRx-=amplitude*.65;pose.headRX+=.035*pulse*w;
     if(this.style==='open')pose.sRz-=amplitude*.25;
   }
 }
 reset(){this.clock=0;this.weight=0;}
}

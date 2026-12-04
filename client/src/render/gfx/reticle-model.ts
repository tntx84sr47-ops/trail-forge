/** OWNER: keep the actual projectile ray; never move a HUD dot to a false shot position. */
export type ScreenPoint={left:number;top:number;inFront:boolean};
export function headBlocksReticle(head:ScreenPoint,edge:ScreenPoint,width:number,height:number):boolean{
 if(!head.inFront||!edge.inFront||![head.left,head.top,edge.left,edge.top,width,height].every(Number.isFinite))return false;
 const radius=Math.max(8,Math.min(90,Math.hypot(edge.left-head.left,edge.top-head.top)+4));
 return Math.hypot(head.left-width/2,head.top-height/2)<=radius;
}
export function reticleMode(tool:string|null|undefined,aiming:boolean,blocked:boolean,headOverlap:boolean){
 const shooter=tool==='dart_rifle'||tool==='net_gun';
 const visible=shooter&&!blocked&&!headOverlap;
 return {dot:visible,ring:visible&&aiming,trajectory:visible&&aiming};
}

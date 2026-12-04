/** B1 Thorn Queen: four cave mushrooms, shared server-authoritative progress.
 * A nearby live participant supplies lantern light; no client signal, item grant or direct reward.
 */
export const THORN_CHARGE_SECONDS=1.5;
export const THORN_TOUCH_RADIUS=1.8;
const OFFSETS=[[6,0],[0,6],[-6,0],[0,-6]] as const;
export type ThornMushrooms={charge:number[]};
export type ThornArena={home:{x:number;z:number};thorn?:ThornMushrooms};
type Position={x:number;z:number};
export function thornStations(home:Position){return OFFSETS.map(([dx,dz])=>({x:home.x+dx,z:home.z+dz}));}
export function thornCharge(b:ThornArena,i:number):number{
 const n=b.thorn?.charge?.[i];
 return typeof n==='number'&&Number.isFinite(n)?Math.max(0,Math.min(THORN_CHARGE_SECONDS,n)):0;
}
export function thornLitCount(b:ThornArena):number{
 return OFFSETS.reduce((n,_,i)=>n+(thornCharge(b,i)>=THORN_CHARGE_SECONDS?1:0),0);
}
export function tickThornMushrooms(b:ThornArena,dt:number,positions:readonly Position[]):void{
 if(!Number.isFinite(dt)||dt<=0||dt>1)return;
 const stations=thornStations(b.home);
 b.thorn={charge:stations.map((s,i)=>{
  const old=thornCharge(b,i);
  if(old>=THORN_CHARGE_SECONDS)return THORN_CHARGE_SECONDS;
  if(!positions.some(p=>Math.hypot(p.x-s.x,p.z-s.z)<=THORN_TOUCH_RADIUS))return 0;
  const next=old+dt;
  return next>=THORN_CHARGE_SECONDS-1e-8?THORN_CHARGE_SECONDS:next;
 })};
}
/** Every lit mushroom suppresses spores; all four expose the queen's weak points. */
export const thornSporeMultiplier=(b:ThornArena)=>1-.18*thornLitCount(b);
export const thornVulnerability=(b:ThornArena)=>thornLitCount(b)===4?1.5:1;

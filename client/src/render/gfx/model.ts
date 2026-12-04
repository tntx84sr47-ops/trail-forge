import direction from '../../../../data/graphics-direction.json';
import type { Q } from '../quality';

export const art = direction;
export const nextGraphics = { value: 0 };
export const graphicsRequested = (search: string) => new URLSearchParams(search).get('gfx') === '1';
export const graphicsLabRequested = (search: string) => new URLSearchParams(search).get('gfxlab') === '1';
const clamp = (x:number,lo=0,hi=1) => Math.max(lo,Math.min(hi,x));
export const lerp = (a:number,b:number,t:number) => a+(b-a)*clamp(t);
export function lightTargets(day:number, night:number) {
  const p=art.common;
  return {sun:lerp(.24,p.daySun,day),hemi:lerp(.33,p.dayHemisphere,day),ambient:lerp(p.dayAmbient,.19,night),fill:lerp(p.dayFill,.18,night)};
}
export function fogTarget(weather:string,dawn:number) {
  const p=art.common;
  const d=weather==='storm'?p.stormFogDensity:weather==='rain'?p.rainFogDensity:weather==='fog'?.0032:p.clearFogDensity;
  return d*(1+.45*clamp(dawn));
}
export function shadowSettings(q:Q,soft:boolean) {
  const t=art.tiers[soft?'low':q];
  return {size:t.shadowMap||1024,span:t.shadowSpan||48,enabled:!soft&&q!=='low',bias:art.common.shadowBias,normalBias:art.common.shadowNormalBias};
}
export function terrainWeights(grass:number,dirt:number,rock:number,sand:number,dry:number):number[]{
  const g=clamp(grass),f=clamp(dry);
  const w=[g*(1-f),g*f,clamp(dirt),clamp(rock),clamp(sand)];
  const sum=w.reduce((a,b)=>a+b,0);return sum>0?w.map(x=>x/sum):[1,0,0,0,0];
}
export function cellRandom(x:number,z:number,slot:number,salt=0):number{
  let h=Math.imul(x,0x1f123bb5)^Math.imul(z,0x5f356495)^Math.imul(slot,0x6c8e9cf5)^salt;
  h=Math.imul(h^(h>>>16),0x45d9f3b);h=Math.imul(h^(h>>>16),0x45d9f3b);
  return ((h^(h>>>16))>>>0)/4294967296;
}
/** Stable world-cell priority: a capped cover pass must not favor one side of the player. */
export function groundCoverCells(mx:number,mz:number,span:number,seed:number){
  const cells:{ix:number;iz:number;rank:number}[]=[];
  for(let i=-span;i<=span;i++)for(let j=-span;j<=span;j++){
    const ix=Math.floor(mx/2)+i,iz=Math.floor(mz/2)+j;
    cells.push({ix,iz,rank:cellRandom(ix,iz,123,seed)});
  }
  return cells.sort((a,b)=>a.rank-b.rank||a.ix-b.ix||a.iz-b.iz);
}
export function pointSegmentDistance(x:number,z:number,ax:number,az:number,bx:number,bz:number){
  const dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/Math.max(.00001,dx*dx+dz*dz));
  return Math.hypot(x-ax-t*dx,z-az-t*dz);
}
/** Fail closed: post remains off on mobile and software; if slow for 2 seconds, disable for 30 seconds. */
export class PostGuard {
  private mean=16.7;private slow=0;private blockedUntil=0;
  update(now:number,dt:number,eligible:boolean):boolean {
    if(!eligible){this.slow=0;this.mean=16.7;return false;}
    if(!Number.isFinite(dt)||dt<=0||dt>250)return false;
    this.mean+=.06*(dt-this.mean);
    this.slow=this.mean>20?this.slow+dt:0;
    if(this.slow>2000){this.blockedUntil=now+30000;this.slow=0;}
    return now>=this.blockedUntil;
  }
  fail(now:number){this.blockedUntil=now+30000;this.slow=0;}
}

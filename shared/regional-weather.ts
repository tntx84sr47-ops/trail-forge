import type { WorldWeather } from './world-climate.ts';

export interface RegionalFront { x:number; z:number; radius:number; kind:'rain'|'storm'; strength:number }
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const smooth=(n:number)=>{const t=clamp(n);return t*t*(3-2*t);};
function random(seed:number,index:number,salt:number):number{
  let h=(seed^Math.imul(index+1,0x9e3779b1)^Math.imul(salt+1,0x85ebca6b))|0;
  h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/4294967296;
}
/** Seeded, moving world-space showers; pure and reproducible across clients.
 * A front fades at both ends of its lifetime; adjacent windows overlap only
 * in their fade tails. This is an opt-in forecast model, not server authority.
 */
export function regionalFronts(seed:number,seconds:number,wet:boolean):RegionalFront[]{
  if(!Number.isFinite(seconds)||seconds<0)return [];
  const duration=900,period=1200,window=Math.floor(seconds/period);
  const result:RegionalFront[]=[];
  for(let i=window-1;i<=window;i++){
    if(i<0||random(seed,i,0)>(wet?.78:.5))continue;
    const age=seconds-i*period-random(seed,i,1)*420;
    if(age<0||age>=duration)continue;
    const angle=random(seed,i,2)*Math.PI*2;
    const radius=180+random(seed,i,3)*170;
    const speed=.65+random(seed,i,4)*.45;
    const x=(random(seed,i,5)-.5)*1700+Math.cos(angle)*(age-duration/2)*speed;
    const z=(random(seed,i,6)-.5)*1700+Math.sin(angle)*(age-duration/2)*speed;
    const strength=smooth(age/100)*smooth((duration-age)/120);
    result.push({x,z,radius,strength,kind:random(seed,i,7)<(wet?.13:.04)?'storm':'rain'});
  }
  return result;
}
export function sampleRegionalWeather(fronts:readonly RegionalFront[],x:number,z:number):{kind:WorldWeather;rain:number;cloud:number}{
  let rain=0,cloud=0,storm=0;
  for(const f of fronts){
    const d=Math.hypot(x-f.x,z-f.z)/f.radius;
    const local=(1-smooth((d-.35)/.65))*f.strength;
    cloud=Math.max(cloud,(1-smooth((d-.65)/.85))*f.strength);
    rain=Math.max(rain,local*(f.kind==='storm'?1:.65));
    if(f.kind==='storm')storm=Math.max(storm,local);
  }
  return {kind:storm>.65?'storm':rain>.12?'rain':'clear',rain,cloud};
}

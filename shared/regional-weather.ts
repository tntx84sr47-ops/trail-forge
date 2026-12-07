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

/** Approximate recent precipitation at a fixed world coordinate, independent of
 * player travel. Uses a bounded twelve-minute history with 30-second samples.
 * The supplied wet-season flag is held constant over the lookback in this preview.
 */
export function regionalWetness(seed:number,seconds:number,wet:boolean,x:number,z:number):number{
  let value=0;
  for(let i=23;i>=0;i--){
    const t=seconds-i*30;
    if(t<0)continue;
    const rain=sampleRegionalWeather(regionalFronts(seed,t,wet),x,z).rain;
    const rate=.024*rain+.004,target=.024*rain/rate;
    value=target+(value-target)*Math.exp(-30*rate);
  }
  return clamp(value);
}
/** Forecast for a stationary position, not a guarantee of weather on a route. */
export function regionalForecast(seed:number,seconds:number,wet:boolean,x:number,z:number){
  return [0,120,300,600].map(offset=>({offset,...sampleRegionalWeather(regionalFronts(seed,seconds+offset,wet),x,z)}));
}
/** Deterministic strike candidates, one per 12-second bucket at most.
 * A renderer must deduplicate the bucket and suppress flashes at long distances.
 */
export function regionalLightning(seed:number,seconds:number,wet:boolean){
  const bucket=Math.floor(seconds/12);
  if(bucket<0||random(seed,bucket,12)>.65)return null;
  const t=bucket*12+random(seed,bucket,13)*8;
  if(seconds<t)return null;
  const f=regionalFronts(seed,t,wet).find(v=>v.kind==='storm'&&v.strength>.65);
  if(!f)return null;
  const a=random(seed,bucket,14)*Math.PI*2,r=Math.sqrt(random(seed,bucket,15))*f.radius*.65;
  return {bucket,x:f.x+Math.cos(a)*r,z:f.z+Math.sin(a)*r};
}

/** Distance-weighted forecast along a route at constant assumed speed.
 * No route changes, costs or gameplay effects. Sample at most 128 intervals.
 */
export function routeWeatherForecast(seed:number,seconds:number,wet:boolean,points:readonly {x:number;z:number}[],speed=3.4){
  if(points.length<2||!Number.isFinite(speed)||speed<=0||!Number.isFinite(seconds)||points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.z)))return null;
  const lengths:number[]=[];let distance=0;
  for(let i=1;i<points.length;i++){distance+=Math.hypot(points[i]!.x-points[i-1]!.x,points[i]!.z-points[i-1]!.z);lengths.push(distance);}
  if(distance<=0)return null;
  const samples=Math.min(128,Math.max(1,Math.ceil(distance/25)));
  let rainShare=0,stormShare=0,peakRain=0,segment=0;
  for(let i=0;i<samples;i++){
    const d=distance*(i+.5)/samples;
    while(segment<lengths.length-1&&lengths[segment]!<d)segment++;
    const a=points[segment]!,b=points[segment+1]!,start=segment?lengths[segment-1]!:0;
    const fraction=(d-start)/Math.max(.000001,lengths[segment]!-start);
    const sample=sampleRegionalWeather(regionalFronts(seed,seconds+d/speed,wet),a.x+(b.x-a.x)*fraction,a.z+(b.z-a.z)*fraction);
    if(sample.rain>.12)rainShare+=1/samples;
    if(sample.kind==='storm')stormShare+=1/samples;
    peakRain=Math.max(peakRain,sample.rain);
  }
  return {distance,travelSeconds:distance/speed,rainShare:clamp(rainShare),stormShare:clamp(stormShare),peakRain};
}

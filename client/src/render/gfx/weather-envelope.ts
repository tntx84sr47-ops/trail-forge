/** Cosmetic weather front envelope. No wall clock.
 * Smooth asymmetric arrival/clearing; wetness is deliberately handled separately.
 */
export interface WeatherEnvelope { rain: number; cloud: number; fog: number; wind: number }
export const weatherTarget = (kind: string): WeatherEnvelope => ({
  rain: kind === 'storm' ? 1 : kind === 'rain' ? .62 : 0,
  cloud: kind === 'storm' ? 1 : kind === 'rain' ? .72 : kind === 'fog' ? .30 : 0,
  fog: kind === 'fog' ? 1 : kind === 'storm' ? .52 : kind === 'rain' ? .24 : 0,
  wind: kind === 'storm' ? 1 : kind === 'rain' ? .38 : 0,
});
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
export function weatherApproach(current:number,target:number,dt:number,rise:number,fall:number):number {
  return clamp(target+(current-target)*Math.exp(-Math.max(0,dt)/(target>current?rise:fall)));
}
export function stepWeatherEnvelope(out:WeatherEnvelope,kind:string,dt:number,local?:Readonly<WeatherEnvelope>):WeatherEnvelope {
  const t=local??weatherTarget(kind);
  out.cloud=weatherApproach(out.cloud,t.cloud,dt,12,22);
  out.wind=weatherApproach(out.wind,t.wind,dt,8,18);
  out.rain=weatherApproach(out.rain,t.rain,dt,20,9);
  out.fog=weatherApproach(out.fog,t.fog,dt,16,32);
  return out;
}

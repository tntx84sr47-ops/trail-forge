/** Pure environmental response curves. Values are bounded for family play.
 * Presentation wetness is not a saved gameplay penalty. Economic modifiers
 * are proposals until an authoritative per-region simulation consumes them.
 */
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const smooth=(n:number)=>{const t=clamp(n);return t*t*(3-2*t);};
export function morningMist(phase:number,heightAboveWater:number,soilWetness:number):number{
  const dawn=(1-smooth(Math.abs(phase-.25)/.075));
  const low=Math.exp(-Math.max(0,heightAboveWater)/12);
  return clamp(dawn*low*(.3+.7*clamp(soilWetness)));
}
export interface ClothingWeather {rain:number;immersed:boolean;sheltered:boolean;fireHeat:number;daylight:number;wind:number}
export function clothingWetness(current:number,env:ClothingWeather,dt:number):number{
  const rain=env.sheltered?0:clamp(env.rain);
  const soak=env.immersed?.8:.045*rain;
  const dry=env.immersed?0:.004+.008*clamp(env.daylight)+.006*clamp(env.wind)+.065*clamp(env.fireHeat);
  const rate=soak+dry;
  if(rate<=0)return clamp(current);
  const target=soak/rate;
  return clamp(target+(clamp(current)-target)*Math.exp(-Math.max(0,dt)*rate));
}
export interface NatureWeather {rain:number;storm:number;soilWetness:number;daylight:number}
export function natureWeather(env:NatureWeather){
  const rain=clamp(env.rain),storm=clamp(env.storm),wet=clamp(env.soilWetness),day=clamp(env.daylight);
  return {
    cropGrowth:1+.12*wet-.06*storm,
    fishActivity:1+.12*rain-.18*storm,
    wildlifeActivity:1-.25*storm,
    pollinatorActivity:day*(1-.7*rain),
    roadFriction:1-.08*wet,
    sailWind:1+.15*rain-.12*storm,
  };
}

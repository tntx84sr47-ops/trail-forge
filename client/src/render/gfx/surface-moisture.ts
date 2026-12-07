/** Visual-only surface wetness; never changes gameplay state. Order: grass, soil, rock, sand. */
const DRY_RATES = [.035,.009,.065,.025] as const;
const unit = (x:number):number => Number.isFinite(x)?Math.max(0,Math.min(1,x)):0;
export function stepSurfaceWetness(previous:number, material:number, rain:number, daylight:number, seconds:number):number {
 const old=unit(previous), soak=unit(rain)*.22;
 const rate=(DRY_RATES[material]??DRY_RATES[1])*(.55+.45*unit(daylight));
 const dt=Number.isFinite(seconds)?Math.max(0,seconds):0;
 const lambda=soak+rate,equilibrium=soak/lambda;
 return unit(equilibrium+(old-equilibrium)*Math.exp(-lambda*dt));
}

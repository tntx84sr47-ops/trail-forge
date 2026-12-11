/** Presentation clock, deliberately independent of DAY_SEC (economy, quests, upkeep).
 * The sky treats .25 as sunrise and .75 as sunset. Preserve that convention and
 * existing saved phase; only change the rate. All times are active simulation seconds.
 */
export const DAYLIGHT_SECONDS = 3 * 3600;
export const NIGHT_SECONDS = 3600;
export const SKY_CYCLE_SECONDS = DAYLIGHT_SECONDS + NIGHT_SECONDS;
export const WEATHER_INTERVAL_SECONDS = 600;
export type WorldWeather = 'clear' | 'rain' | 'storm' | 'fog';

export interface SkyClockSettings { daylightSeconds:number; nightSeconds:number; /** LEAD: replay/test only: the pre-2026-12-10 weather roll (every 45 s) */ legacyWeather?:boolean }
/** Server-side configuration bounds; malformed or missing values use defaults. */
export function normalizeSkyClock(input?:Partial<SkyClockSettings>):SkyClockSettings {
  const valid=(v:number|undefined,fallback:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(60,Math.min(86400,v)):fallback;
  return {daylightSeconds:valid(input?.daylightSeconds,DAYLIGHT_SECONDS),nightSeconds:valid(input?.nightSeconds,NIGHT_SECONDS),...(input?.legacyWeather===true?{legacyWeather:true}:{})};
}
export function advanceSkyClock(phase: number, dt: number, settings?:SkyClockSettings): number {
  const day=settings?.daylightSeconds??DAYLIGHT_SECONDS,night=settings?.nightSeconds??NIGHT_SECONDS,cycle=day+night;
  const p = ((phase % 1) + 1) % 1;
  const fromDawn = ((p - .25) % 1 + 1) % 1;
  const elapsed = fromDawn < .5
    ? fromDawn * 2 * day
    : day + (fromDawn - .5) * 2 * night;
  const next = ((elapsed + Math.max(0, dt)) % cycle);
  const nextPhase = next < day
    ? .25 + next / (2 * day)
    : .75 + (next - day) / (2 * night);
  return nextPhase % 1;
}

/** One seeded roll per interval. Clear dominates; bad weather always clears
 * at its next check (at most ten active minutes under normal tick cadence).
 */
export function nextWorldWeather(previous: WorldWeather, roll: number, florida: boolean, wet: boolean, phase: number): WorldWeather {
  if (previous !== 'clear') return 'clear';
  const afternoon = phase > .45 && phase < .7;
  const rainy = florida && wet && afternoon;
  const storm = rainy ? .02 : .005;
  const rain = rainy ? .12 : .055;
  const fog = .015;
  if (roll < storm) return 'storm';
  if (roll < storm + rain) return 'rain';
  if (roll < storm + rain + fog) return 'fog';
  return 'clear';
}

/** LEAD: the sky clock and weather roll before 2026-12-10 (phase += dt * 0.0035: a 4.8 minute cycle, half of it night; a weather roll every 45 s). Recorded room logs and the
 *  conformance pack were made under it, so `RoomSim.replay` uses it for logs without an explicit clock; tests that simulate whole days in
 *  a few hundred sim seconds use it too. New worlds use the 3 h daylight / 1 h night default above. */
export const LEGACY_SKY_CLOCK: SkyClockSettings = { daylightSeconds: 1 / 0.0035 / 2, nightSeconds: 1 / 0.0035 / 2, legacyWeather: true };

/** Presentation clock, deliberately independent of DAY_SEC (economy, quests, upkeep).
 * The sky treats .25 as sunrise and .75 as sunset. Preserve that convention and
 * existing saved phase; only change the rate. All times are active simulation seconds.
 */
export const DAYLIGHT_SECONDS = 3 * 3600;
export const NIGHT_SECONDS = 3600;
export const SKY_CYCLE_SECONDS = DAYLIGHT_SECONDS + NIGHT_SECONDS;
export const WEATHER_INTERVAL_SECONDS = 600;
export type WorldWeather = 'clear' | 'rain' | 'storm' | 'fog';

export function advanceSkyClock(phase: number, dt: number): number {
  const p = ((phase % 1) + 1) % 1;
  const fromDawn = ((p - .25) % 1 + 1) % 1;
  const elapsed = fromDawn < .5
    ? fromDawn * 2 * DAYLIGHT_SECONDS
    : DAYLIGHT_SECONDS + (fromDawn - .5) * 2 * NIGHT_SECONDS;
  const next = ((elapsed + Math.max(0, dt)) % SKY_CYCLE_SECONDS);
  const nextPhase = next < DAYLIGHT_SECONDS
    ? .25 + next / (2 * DAYLIGHT_SECONDS)
    : .75 + (next - DAYLIGHT_SECONDS) / (2 * NIGHT_SECONDS);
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

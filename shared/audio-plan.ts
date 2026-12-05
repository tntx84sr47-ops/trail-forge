import type { PlacedBuild } from './types.ts';

export type Surface = 'grass' | 'sand' | 'stone' | 'wood' | 'water';
export type BedName = 'wind' | 'rain' | 'water' | 'birds' | 'night' | 'frogs' | 'cicadas';

export interface BedPlan {
  /** Target loudness 0..1 per ambience layer (0 = off). */
  beds: Record<BedName, number>;
  /** 0..2: which of the three quiet music tracks fits the moment. */
  track: number;
}

const isDay = (tod: number) => tod > 0.22 && tod < 0.78;

/** What the world should sound like right now. Pure so it can be tested and reused by any client. */
export function ambiencePlan(
  mapId: 'moontrail' | 'florida',
  weather: 'clear' | 'rain' | 'storm' | 'fog',
  timeOfDay: number,
  season: 'wet' | 'dry',
  nearWater: boolean,
): BedPlan {
  const day = isDay(timeOfDay);
  const wet = weather === 'rain' || weather === 'storm';
  const beds: Record<BedName, number> = { wind: 0, rain: 0, water: 0, birds: 0, night: 0, frogs: 0, cicadas: 0 };
  // G160: presence pass — beds were ~0.2 then ×0.5 on the bus (unhearable vs top games)
  beds.wind = weather === 'storm' ? 0.72 : weather === 'fog' ? 0.28 : 0.42;
  beds.water = nearWater ? 0.55 : 0.16;
  if (wet) beds.rain = weather === 'storm' ? 0.82 : 0.58;
  if (day && !wet) beds.birds = weather === 'fog' ? 0.28 : 0.52;
  if (!day) beds.night = wet ? 0.12 : 0.48;
  if (mapId === 'florida') {
    if (!day && !wet) beds.frogs = season === 'wet' ? 0.52 : 0.28;
    if (day && !wet && season === 'dry') beds.cicadas = 0.34;
  }
  const track = wet ? 2 : day ? 0 : 1;
  return { beds, track };
}

export interface SurfaceProbe {
  x: number;
  z: number;
  inWater: boolean;
  height: number;
  waterLevel: number;
  slope: number;
  builds: readonly Pick<PlacedBuild, 'id' | 'mat' | 'x' | 'z'>[];
}

/** Ground under the player's feet, for the footstep sound. */
export function surfaceAt(p: SurfaceProbe): Surface {
  if (p.inWater) return 'water';
  for (const b of p.builds) {
    if ((b.id === 'foundation' || b.id === 'stairs') && Math.abs(b.x - p.x) <= 1.1 && Math.abs(b.z - p.z) <= 1.1) {
      return b.mat === 'wood' ? 'wood' : 'stone';
    }
  }
  if (p.height < p.waterLevel + 1.3) return 'sand';
  if (p.slope > 0.55) return 'stone';
  return 'grass';
}

/** Seconds between steps: quicker when running, never silent faster than a walk cadence. */
export function stepInterval(speed: number, crouching: boolean): number | null {
  if (speed < 0.6) return null;
  const base = speed > 6 ? 0.27 : speed > 3 ? 0.36 : 0.5;
  return crouching ? base * 1.35 : base;
}

export const STEP_GAIN: Record<Surface, number> = { grass: 0.16, sand: 0.14, stone: 0.2, wood: 0.22, water: 0.2 };

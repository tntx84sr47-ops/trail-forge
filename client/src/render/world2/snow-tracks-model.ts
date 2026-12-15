/**
 * WORLD W87 SNOW-TRACKS — pure rules (no three.js, root-testable): when a walker leaves a print in the snow, where the print
 * sits (left / right of the path), and how it fades. render/world2/snow-tracks.ts draws them.
 *
 * Snow comes from LIVEOPS GFX-SNOWLINE (render/snowline-model.ts coverAt + the live line in snowUniform), read only: a print
 * is laid only where the ground shader really shows snow (cover ≥ TRACKS.minCover), so tracks start exactly at the white edge
 * and follow the line as it drops after rain or melts back.
 * W88 SHORE-TRACKS: the same prints on shores — dry ground near lake / river water and only a little above it (beach sand,
 * muddy banks); `shoreAt` takes the water lookup as a callback so this file stays free of the world model.
 */
import { coverAt } from '../snowline-model.ts';

export const TRACKS = {
  /** metres walked between two prints: a person's step, a horse's hoof pair */
  strideFoot: 0.72,
  strideHoof: 1.15,
  /** sideways offset of a print from the path (left / right foot, left / right hoof pair) */
  sideFoot: 0.16,
  sideHoof: 0.3,
  /** print size (metres, across × along) */
  foot: [0.16, 0.33] as const,
  hoof: [0.21, 0.23] as const,
  /** W92: cart wheel ruts — metres rolled between two rut pieces, rut width × the overlap added to each piece's length (a
   *  piece spans the distance rolled, so the rut is continuous) and each wheel's offset from the axle centre (the family
   *  cart model: wheels at ±0.43 × its 1.4 m depth) */
  strideWheel: 0.45,
  wheel: [0.13, 0.1] as const,
  wheelHalf: 0.6,
  /** seconds a print stays fully dark, then fades out */
  holdS: 60,
  fadeS: 90,
  /** printShade scale: a fresh print is `depth`, a melted one 1 (the view turns it into a 1 → 0 fade) */
  depth: 0.58,
  /** the dent's look: tint (linear RGB) and full opacity — cool blue-grey shadow in snow, dark damp sand / mud on a shore */
  snowTint: [0.28, 0.35, 0.5] as [number, number, number],
  shoreTint: [0.02, 0.012, 0.006] as [number, number, number],
  alpha: 0.55,
  /** the shader's snow cover a print needs */
  minCover: 0.45,
  /** ring buffer size; a jump of more than `teleportM` between frames starts a new track (no print strip) */
  cap: 320,
  teleportM: 6,
  /** only walkers this close to the camera leave prints (metres) */
  nearM: 70,
} as const;

export type Kind = 'foot' | 'hoof' | 'wheel' | 'slot' | 'paw';

export interface Walker {
  /** last point a print was laid (or where the track started) */
  lx: number;
  lz: number;
  /** last frame's position (teleport guard) */
  px: number;
  pz: number;
  side: 1 | -1;
}

/** A fresh track at (x, z). */
export const startWalker = (x: number, z: number): Walker => ({ lx: x, lz: z, px: x, pz: z, side: 1 });

/**
 * One frame for one walker. Returns the print to lay (centre x/z, yaw along the step) or null; mutates the walker.
 * The print lies half a stride back toward the last one, offset to the current side, and the side flips each print.
 */
export function stepWalker(w: Walker, x: number, z: number, kind: Kind, gait?: Gait): { x: number; z: number; yaw: number; len: number } | null {
  if (Math.hypot(x - w.px, z - w.pz) > TRACKS.teleportM) {
    Object.assign(w, startWalker(x, z));
    return null;
  }
  w.px = x;
  w.pz = z;
  const stride = kind === 'foot' ? TRACKS.strideFoot : kind === 'hoof' ? TRACKS.strideHoof : kind === 'wheel' ? TRACKS.strideWheel : (gait ?? GAIT.fox).stride;
  const dx = x - w.lx, dz = z - w.lz;
  const d = Math.hypot(dx, dz);
  if (d < stride) return null;
  const ux = dx / d, uz = dz / d;
  const side = kind === 'foot' ? TRACKS.sideFoot : kind === 'hoof' ? TRACKS.sideHoof : kind === 'wheel' || gait?.hop ? 0 : (gait ?? GAIT.fox).side; // a wheel pair rolls on the axle line; a hop lands on it (W99)
  // perpendicular (right of the heading) = (uz, -ux)
  // W92: a wheel rut piece spans the whole distance rolled since the last one (centred on it), so the rut has no gaps at any frame rate
  const back = kind === 'wheel' ? d * 0.5 : stride * 0.5;
  const out = { x: x - ux * back + uz * side * w.side, z: z - uz * back - ux * side * w.side, yaw: Math.atan2(ux, uz), len: d };
  w.lx = x;
  w.lz = z;
  w.side = w.side === 1 ? -1 : 1;
  return out;
}

/** Darkness multiplier of a print `age` seconds old: TRACKS.depth while fresh, back to 1 (invisible) after hold + fade. */
export function printShade(age: number): number {
  if (age <= TRACKS.holdS) return TRACKS.depth;
  const f = Math.min(1, (age - TRACKS.holdS) / TRACKS.fadeS);
  return TRACKS.depth + (1 - TRACKS.depth) * f;
}

export const printGone = (age: number): boolean => age >= TRACKS.holdS + TRACKS.fadeS;

/** Is there snow to print in at this point (same rule as the ground shader; up = surface normal's y)? */
export function snowyAt(x: number, y: number, z: number, up: number, line: number, frost: number): boolean {
  return coverAt(x, y, z, up, line, frost) >= TRACKS.minCover;
}

/** On at every quality tier (one draw call, ≤ TRACKS.cap tiny quads, only while prints exist; the snow itself shows on Low
 *  too); off with battery saver and ?tracks=0. `quality` is kept for a future per-tier cap. */
/** W88: how near the water and how little above it a dry spot must be to take a print (sand / mud bank). */
export const SHORE = { reachM: 6, aboveM: 0.9, samples: 8 } as const;

/** Water at a point: its surface height, or null when dry. */
export type WaterProbe = (x: number, z: number) => number | null;

/**
 * Is (x, z) a shore that takes prints? Dry here, water within SHORE.reachM (sampled on three rings: a gentle beach is wide), and the ground
 * no more than SHORE.aboveM above that water's surface.
 */
export function shoreAt(x: number, z: number, groundY: number, water: WaterProbe): boolean {
  if (water(x, z) !== null) return false;
  for (const r of [SHORE.reachM * 0.25, SHORE.reachM * 0.5, SHORE.reachM]) {
    for (let i = 0; i < SHORE.samples; i++) {
      const a = (i / SHORE.samples) * Math.PI * 2;
      const surf = water(x + Math.sin(a) * r, z + Math.cos(a) * r);
      if (surf !== null && groundY - surf <= SHORE.aboveM) return true;
    }
  }
  return false;
}

export const tracksOn = (search: string, _quality: string | undefined, saver: boolean): boolean =>
  new URLSearchParams(search).get('tracks') !== '0' && !saver;

/**
 * W90 MUD-TRACKS: rain softens open ground. While it rains (or storms) and for MUD.dampS after it stops, gentle, dry,
 * open ground takes dark mud prints; floors (foundation / stairs) and steep ground do not.
 */
export const MUD = {
  /** seconds the ground stays soft after the rain stops */
  dampS: 180,
  /** steepest ground (surface normal y) that still takes a mud print */
  minUp: 0.8,
  /** churned wet earth: a brown dent that reads on green grass (the shore tint is near-black damp sand) */
  tint: [0.15, 0.085, 0.036] as [number, number, number],
  /** a floor tile covers this half-size around its centre (same as the footstep sound's surfaceAt) */
  floorHalf: 1.1,
} as const;

export const rainy = (weather: string | undefined): boolean => weather === 'rain' || weather === 'storm';

/** Seconds since the last rain, advanced by one frame: 0 while it rains. */
export const dryingFor = (since: number, weather: string | undefined, dt: number): number => (rainy(weather) ? 0 : since + dt);

/** Is the ground still soft after `since` seconds of no rain? */
export const muddy = (since: number): boolean => since <= MUD.dampS;

/** Is (x, z) on a placed floor (foundation / stairs)? Floors take no mud. */
export function onFloor(x: number, z: number, builds: readonly { id: string; x: number; z: number }[]): boolean {
  for (const b of builds) {
    if ((b.id === 'foundation' || b.id === 'stairs') && Math.abs(b.x - x) <= MUD.floorHalf && Math.abs(b.z - z) <= MUD.floorHalf) return true;
  }
  return false;
}

export type Ground = 'snow' | 'shore' | 'mud' | 'wet'; // W104: 'wet' = a damp print after a puddle (render/world2/wet-feet.ts)

/**
 * W91 PRINT-WEATHERING: a print ages by place and weather, not only by time. Lake / river waves wash a print at the water's
 * edge out in seconds; rain and storms wear every print faster (snow is beaten down, sand and mud run).
 */
export const WEAR = {
  /** a shore print this close to the water and this little above it lies in the swash zone */
  washReachM: 1.5,
  washAboveM: 0.3,
  /** ageing speed in the swash zone (× normal): 150 s of life gone in ~7.5 s */
  wash: 20,
  /** ageing speed in rain / storm (× normal) */
  rain: 2,
  storm: 3,
} as const;

/** Does a shore print at (x, z) lie in the swash zone (water within WEAR.washReachM, ground ≤ WEAR.washAboveM above it)? */
export function washAt(x: number, z: number, groundY: number, water: WaterProbe): boolean {
  for (const r of [WEAR.washReachM * 0.5, WEAR.washReachM]) {
    for (let i = 0; i < SHORE.samples; i++) {
      const a = (i / SHORE.samples) * Math.PI * 2;
      const surf = water(x + Math.sin(a) * r, z + Math.cos(a) * r);
      if (surf !== null && groundY - surf <= WEAR.washAboveM) return true;
    }
  }
  return false;
}

/** How many seconds of a print's life pass in one second, for a print in the swash zone or not, in this weather. */
export function wearRate(wash: boolean, weather: string | undefined): number {
  const sky = weather === 'storm' ? WEAR.storm : weather === 'rain' ? WEAR.rain : 1;
  return wash ? Math.max(WEAR.wash, sky) : sky;
}

/** Two points `h` either side of (x, z) across the heading yaw (atan2(ux, uz), as stepWalker returns it). */
export function sidePair(x: number, z: number, yaw: number, h: number): [{ x: number; z: number }, { x: number; z: number }] {
  const ux = Math.sin(yaw), uz = Math.cos(yaw);
  return [{ x: x + uz * h, z: z - ux * h }, { x: x - uz * h, z: z + ux * h }];
}

/** W92: the two wheel points of an axle at (x, z) heading along yaw. */
export const wheelPair = (x: number, z: number, yaw: number) => sidePair(x, z, yaw, TRACKS.wheelHalf);

/**
 * W93 ANIMAL-TRACKS: the wild land mammals' tracks — cloven slots (deer, elk, boar) and paw prints (wolf, fox, rabbit and the
 * Florida mammals), each with the species' print size (across × along), stride and straddle. Birds, reptiles and fish leave
 * none (they fly, are too light, or swim). A child can follow the trail to the animal.
 */
export interface Gait { kind: 'slot' | 'paw'; size: readonly [number, number]; stride: number; side: number; /** W99: hops — both hind feet land side by side (`side` apart from the line), a hop apart */ hop?: boolean }

export const GAIT: Record<string, Gait> = {
  deer: { kind: 'slot', size: [0.06, 0.09], stride: 0.6, side: 0.07 },
  elk: { kind: 'slot', size: [0.1, 0.13], stride: 0.85, side: 0.12 },
  boar: { kind: 'slot', size: [0.06, 0.07], stride: 0.4, side: 0.09 },
  wolf: { kind: 'paw', size: [0.09, 0.11], stride: 0.75, side: 0.05 },
  fox: { kind: 'paw', size: [0.05, 0.06], stride: 0.45, side: 0.02 }, // a fox walks almost on one line
  rabbit: { kind: 'paw', size: [0.05, 0.1], stride: 0.55, side: 0.06, hop: true },
  bobcat: { kind: 'paw', size: [0.05, 0.05], stride: 0.4, side: 0.04 },
  raccoon: { kind: 'paw', size: [0.07, 0.08], stride: 0.3, side: 0.06 },
  opossum: { kind: 'paw', size: [0.05, 0.05], stride: 0.25, side: 0.05 },
  otter: { kind: 'paw', size: [0.07, 0.07], stride: 0.35, side: 0.07 },
  armadillo: { kind: 'paw', size: [0.04, 0.05], stride: 0.2, side: 0.05 },
};

/** The track a wild animal of this kind leaves, or null (birds, reptiles, fish). */
export const gaitOf = (kind: string): Gait | null => GAIT[kind] ?? null;

/** Only this many of the nearest animals, this close to the camera, leave tracks (the ring buffer is shared with the family). */
export const ANIMAL_TRACKS = { max: 6, nearM: 45 } as const;

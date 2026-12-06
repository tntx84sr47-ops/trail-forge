/**
 * T-36 WQ2 stage 1: the villagers' day. A day of the game is ~286 s (create-game: timeOfDay += dt·0.0035), so the rhythm is
 * compressed but readable: water at the well at dawn, a meal at the hearth around noon (in turns), supper by the hearth at dusk,
 * then everyone but the guards goes indoors to sleep. Stateless: who does what is a pure function of time of day, the
 * villager's id and the village, so saves, hosts and guests agree without new fields. Errands are marked in
 * taskTargetId ('day:<kind>:<place>'); a sleeper who reached the bed is 'day:abed:<buildingId>' and is not drawn.
 * Production is unchanged (passiveProduce does not depend on errands), so a family village does not starve at night.
 */
import type { NpcState } from '../types.ts';
import type { VillageBuilding, VillageState } from '../villages/types.ts';
import { SOLID_R, villageSolids } from './village-solids.ts';
import { shoreSpots } from './npc-water.ts';

/** No well yet: water is fetched from the shore if it is this close to the village centre. */
const SHORE_WATER_M = 45;
/** Dawn water and the midday meal are for those working within this of the village centre. */
const ERRAND_NEAR_M = 45;

export type DayPhase = 'dawn' | 'day' | 'noon' | 'dusk' | 'night';

/** Night as the rest of the game counts it is < 0.22 or > 0.78; villagers sleep in its deeper part. */
export const SLEEP_FROM = 0.86;
export const SLEEP_TO = 0.17;
/** Children and the old go to bed a little earlier. */
export const SLEEP_FROM_YOUNG_OLD = 0.82;
export const DUSK_FROM = 0.78;
export const DAWN_TO = 0.27;
/** Lunch turns start between these (each villager eats once, for MEAL_LEN of the day). */
const NOON_FROM = 0.44;
const NOON_TO = 0.56;
const MEAL_LEN = 0.07; // ~20 s
const WATER_LEN = 0.05; // ~14 s
/** Share of the village that fetches water at dawn / takes a midday meal at the hearth. */
const WATER_SHARE = 0.45;
const MEAL_SHARE = 0.6;
/** Water cycle at the well: draw (work) then a pause. */
export const DRAW_S = 3;
const DRAW_PAUSE_S = 2;

export function dayPhase(tod: number): DayPhase {
  const t = ((tod % 1) + 1) % 1;
  if (t >= SLEEP_FROM || t < SLEEP_TO) return 'night';
  if (t >= DUSK_FROM) return 'dusk';
  if (t < DAWN_TO) return 'dawn';
  if (t >= NOON_FROM && t < NOON_TO + MEAL_LEN) return 'noon';
  return 'day';
}

/** Stable 0..1 per villager and salt (FNV-1a). */
export function idHash(id: string, salt: number): number {
  let h = (0x811c9dc5 ^ salt) >>> 0;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d) >>> 0;
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

const done = (v: VillageState, type: string) => v.buildings.filter((b) => b.type === type && b.stage === 'done');

/** Where a villager sleeps: one of the finished houses (spread by id), else the hall, else none (they stay at the hearth). */
export function homeOf(n: Pick<NpcState, 'id'>, v: VillageState): VillageBuilding | null {
  const houses = done(v, 'house');
  if (houses.length) return houses[Math.floor(idHash(n.id, 11) * houses.length)]!;
  return done(v, 'hall')[0] ?? null;
}

function hearthOf(v: VillageState): { x: number; z: number; r: number } {
  const h = done(v, 'hearth')[0];
  if (h) return { x: h.x, z: h.z, r: SOLID_R.hearth ?? 1.1 };
  const hall = done(v, 'hall')[0];
  if (hall) return { x: hall.x, z: hall.z, r: SOLID_R.hall ?? 3.3 };
  return { x: v.center.x, z: v.center.z, r: 0.6 };
}

/** A place in the ring round the hearth (same seat for the same villager). */
export function hearthSeat(n: Pick<NpcState, 'id'>, v: VillageState): { x: number; z: number } {
  const h = hearthOf(v);
  const a = idHash(n.id, 23) * Math.PI * 2;
  const r = h.r + 1.1 + idHash(n.id, 29) * 0.9;
  return { x: h.x + Math.sin(a) * r, z: h.z + Math.cos(a) * r };
}

export type Weather = 'clear' | 'rain' | 'storm' | 'fog';

/** WQ2 stage 2: buildings with a roof edge to stand under. */
const ROOFED: ReadonlySet<string> = new Set(['house', 'hall', 'market', 'warehouse', 'workshop']);
/** Who waits out plain rain under the eaves (the rest keep working in it, as people do). */
const RAIN_SHELTER: ReadonlySet<string> = new Set(['child', 'elder', 'trader']);

/**
 * A dry spot under the eaves of the roofed building nearest to the villager: just outside the wall (radius + 0.75 m),
 * clear of other buildings and of water, the same spot for the same villager. Null when the village has no roof yet.
 */
export function eavesSpot(
  n: Pick<NpcState, 'id' | 'x' | 'z'>,
  v: VillageState,
  wet?: ((x: number, z: number) => boolean) | null,
): { b: VillageBuilding; x: number; z: number } | null {
  const roofs = v.buildings
    .filter((b) => b.stage === 'done' && ROOFED.has(b.type))
    .sort((a, b) => Math.hypot(a.x - n.x, a.z - n.z) - Math.hypot(b.x - n.x, b.z - n.z));
  const solids = villageSolids(v);
  for (const b of roofs.slice(0, 3)) {
    const r = (SOLID_R[b.type] ?? 2.3) + 0.75; // arrival stops up to 0.6 m short: still outside the wall
    const a0 = idHash(n.id, 61) * Math.PI * 2;
    for (let k = 0; k < 12; k++) {
      const a = a0 + k * (Math.PI / 6);
      const x = b.x + Math.sin(a) * r;
      const z = b.z + Math.cos(a) * r;
      if (solids.at(x, z) >= 0) continue;
      if (wet && wet(x, z)) continue;
      return { b, x, z };
    }
  }
  return null;
}

export interface DayErrand {
  kind: 'sleep' | 'supper' | 'meal' | 'water' | 'eaves';
  /** 'day:<kind>:<place id>' */
  target: string;
  x: number;
  z: number;
}

/**
 * What the time of day asks of this villager now, or null (their trade decides). Guards keep watch all night;
 * someone carrying a load delivers it first (the caller checks cargo).
 */
export function dayErrand(
  n: Pick<NpcState, 'id' | 'profession' | 'x' | 'z'>,
  v: VillageState,
  tod: number,
  wet?: ((x: number, z: number) => boolean) | null,
  weather: Weather = 'clear',
): DayErrand | null {
  if (n.profession === 'guard') return null;
  const t = ((tod % 1) + 1) % 1;
  const youngOld = n.profession === 'child' || n.profession === 'elder';
  const bed = t >= (youngOld ? SLEEP_FROM_YOUNG_OLD : SLEEP_FROM) || t < SLEEP_TO;
  if (bed) {
    const home = homeOf(n, v);
    if (home) return { kind: 'sleep', target: `day:sleep:${home.id}`, x: home.x, z: home.z };
    const s = hearthSeat(n, v); // no roof yet: they sleep by the fire (the client's night 'sleep' clip)
    return { kind: 'supper', target: 'day:supper:hearth', x: s.x, z: s.z };
  }
  // WQ2 stage 2: a storm sends everyone near the village under a roof edge (outdoor work stops: lightning, the fisher
  // leaves the shore); plain rain only those with nothing pressing, and meals are eaten under the eaves, not at the fire.
  // Far out (> 45 m) they carry on: the shower is over before they would get back.
  const near = Math.hypot(n.x - v.center.x, n.z - v.center.z) <= ERRAND_NEAR_M;
  if (near && (weather === 'storm' || weather === 'rain')) {
    const mealTime = t >= DUSK_FROM || (t >= NOON_FROM && t < NOON_TO + MEAL_LEN && idHash(n.id, 47) < MEAL_SHARE);
    if (weather === 'storm' || RAIN_SHELTER.has(n.profession) || mealTime) {
      const e = eavesSpot(n, v, wet);
      if (e) return { kind: 'eaves', target: `day:eaves:${e.b.id}`, x: e.x, z: e.z };
    }
  }
  if (t >= DUSK_FROM) {
    // far out (a fisher at a distant shore): they stay at it until bedtime rather than walk back for supper
    if (n.profession !== 'child' && n.profession !== 'elder' && Math.hypot(n.x - v.center.x, n.z - v.center.z) > ERRAND_NEAR_M) return null;
    const s = hearthSeat(n, v);
    return { kind: 'supper', target: 'day:supper:hearth', x: s.x, z: s.z };
  }
  if (youngOld) return null;
  // out at a far shore or wood: they took bread along; no midday trek back across the map for a meal or a bucket
  if (Math.hypot(n.x - v.center.x, n.z - v.center.z) > ERRAND_NEAR_M) return null;
  if (idHash(n.id, 41) < WATER_SHARE) {
    const start = SLEEP_TO + idHash(n.id, 43) * (DAWN_TO - SLEEP_TO - WATER_LEN);
    const well = done(v, 'well')[0];
    if (t >= start && t < start + WATER_LEN) {
      if (well) {
        const a = Math.atan2(n.x - well.x, n.z - well.z); // the near side of the well
        const r = (SOLID_R.well ?? 0.9) + 0.75;
        return { kind: 'water', target: `day:water:${well.id}`, x: well.x + Math.sin(a) * r, z: well.z + Math.cos(a) * r };
      }
      if (wet) {
        // no well yet: down to the water's edge (the nearest dry shore spot, if the lake or river is close)
        const spots = shoreSpots(wet, v.center.x, v.center.z, SHORE_WATER_M);
        if (spots.length) {
          const s = spots[Math.floor(idHash(n.id, 59) * spots.length)]!;
          return { kind: 'water', target: 'day:water:shore', x: s.x, z: s.z };
        }
      }
    }
  }
  if (idHash(n.id, 47) < MEAL_SHARE) {
    const start = NOON_FROM + idHash(n.id, 53) * (NOON_TO - NOON_FROM);
    if (t >= start && t < start + MEAL_LEN) {
      const s = hearthSeat(n, v);
      return { kind: 'meal', target: 'day:meal:hearth', x: s.x, z: s.z };
    }
  }
  return null;
}

/** The villager is in bed indoors: not drawn, not talked to (they come out at dawn). */
export function isAbed(n: Pick<NpcState, 'taskTargetId'>): boolean {
  return typeof n.taskTargetId === 'string' && n.taskTargetId.startsWith('day:abed:');
}

export function isDayErrand(n: Pick<NpcState, 'taskTargetId'>): boolean {
  return typeof n.taskTargetId === 'string' && n.taskTargetId.startsWith('day:');
}

/**
 * Council side: put the errand on the villager. Returns true if the day decided (the caller skips the trade logic).
 * A sleeper already in bed in the same house stays there.
 */
export function applyDayErrand(
  n: NpcState,
  v: VillageState,
  tod: number,
  wet?: ((x: number, z: number) => boolean) | null,
  weather: Weather = 'clear',
): boolean {
  if (n.cargo) return false;
  const e = dayErrand(n, v, tod, wet, weather);
  if (!e) return false;
  if (e.kind === 'sleep' && n.taskTargetId === `day:abed:${e.target.slice(10)}`) return true;
  if (n.taskTargetId === e.target && n.taskKind === 'idle') return true; // already on it (keeps the seat, no re-walk)
  n.taskKind = 'idle';
  n.taskTargetId = e.target;
  n.tx = e.x;
  n.tz = e.z;
  n.workT = 0;
  return true;
}

/**
 * Near-tick side, called when the villager has arrived at an errand's target. Returns true if handled.
 * sleep: goes in (snaps to the middle of the house, out of sight) and stays; meal / supper: stands facing the fire;
 * water: draws in DRAW_S cycles facing the well.
 */
export function tickDayErrand(n: NpcState, v: VillageState, dt: number): boolean {
  const id = n.taskTargetId;
  if (typeof id !== 'string' || !id.startsWith('day:')) return false;
  const [, kind, place] = id.split(':');
  if (kind === 'abed') {
    n.anim = 'idle';
    return true;
  }
  if (kind === 'sleep') {
    const b = v.buildings.find((x) => x.id === place && x.stage === 'done');
    if (!b || Math.hypot(b.x - n.x, b.z - n.z) > (SOLID_R[b.type] ?? 2.5) + 1.6) {
      // the house is gone, or the walk was cut short (water / walls ahead): never pop indoors from afar; the next council re-sends
      n.taskTargetId = null;
      n.anim = 'idle';
      return true;
    }
    n.x = b.x;
    n.z = b.z;
    n.tx = b.x;
    n.tz = b.z;
    n.taskTargetId = `day:abed:${b.id}`;
    n.anim = 'idle';
    return true;
  }
  if (kind === 'eaves') {
    const b = v.buildings.find((x) => x.id === place);
    if (b && (n.workT ?? 0) === 0) {
      n.yaw = Math.atan2(n.x - b.x, n.z - b.z); // back to the wall, watching the rain
      n.workT = -0.01; // turned once; the next council moves them on when the weather clears
    }
    n.anim = 'idle';
    return true;
  }
  if (kind === 'meal' || kind === 'supper') {
    const h = hearthOf(v);
    n.yaw = Math.atan2(h.x - n.x, h.z - n.z);
    n.anim = 'idle';
    return true;
  }
  if (kind === 'water') {
    const well = v.buildings.find((x) => x.id === place);
    if (well) n.yaw = Math.atan2(well.x - n.x, well.z - n.z);
    else if ((n.workT ?? 0) === 0) n.yaw = Math.atan2(n.x - v.center.x, n.z - v.center.z); // shore: facing out, away from the village
    if ((n.workT ?? 0) < 0) {
      n.anim = 'idle';
      n.workT = Math.min(0, (n.workT ?? 0) + dt);
      return true;
    }
    if (!(n.workT && n.workT > 0)) n.workT = DRAW_S;
    n.anim = 'work';
    n.workT -= dt;
    if (n.workT <= 0) n.workT = -DRAW_PAUSE_S;
    return true;
  }
  n.anim = 'idle';
  return true;
}

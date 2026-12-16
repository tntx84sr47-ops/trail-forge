/**
 * WORLD M1b — the Golden Scene contract (Apple-first plan M1). This is preparation only. Before the WD-4 benchmark
 * decision nothing here ports gameplay to the native client.
 *
 * The scene is one fixed window of about 500 x 500 m cut from the REAL world. The world is v2, seed 42, moontrail,
 * the default world for new games. The real world size is not changed. The window holds three checkpoints:
 *   1. camp: the start camp, the camera looking toward the lake;
 *   2. forest/river: the lake_outflow ford (the W71/W73 wade + splash spot);
 *   3. market/workshop/stable: Lakeside village after it grows by its own rules.
 *
 * Lakeside is grown with the real village sim (`fastForward`, GOLDEN.growDays). It reaches tier "village" and builds a
 * hall, a market and a workshop, all with the same building rules players and NPCs use. Lakeside is not one of the two
 * villages that get a stable in the live world. The scene places its stable with the same site rule (`stableSite`):
 * flat, dry, just outside the building ring, the gate facing the village.
 *
 * There are three fixed lighting/weather presets: day, night and rain. Native and web set the same `timeOfDay` and
 * `weather`, so captures can be matched.
 *
 * Everything is a pure function of (seed, worldV, growDays). The unit test fails if the window ever stops holding the
 * three checkpoints.
 */
import { stableSite, STABLE } from './stables.ts';

export const GOLDEN = {
  version: 1,
  seed: 42,
  worldV: 2 as const,
  mapId: 'moontrail',
  /** Half the window side, metres (window = 2·half square). */
  half: 250,
  /** Days of real village sim before the scene is cut (Lakeside reaches "village": hall + market + workshop). */
  growDays: 36, // MAP-REAL-26/27: carts keep to the roads at a land-and-weather pace; Lakeside is a "village" with all three on days 30-41 (a town from 42): the middle
  villageId: 'lakeside',
  /** The ford is this far down lake_outflow from the lake (metres): water ~0.9 m, the wade/splash test spot. */
  fordS: 12,
  /** Buildings the market checkpoint must show (the stable is added by `stableSite`). */
  need: ['market', 'workshop', 'hall'] as const,
  /** Margin kept between every checkpoint and the window edge, metres. */
  margin: 40,
  /** M1d bench views: where the hero stands for each checkpoint (metres behind it, negative = in front) and whether it
   *  faces back the other way. The same views as the M1b/M1c shots; the market view stands beyond the stable. */
  benchViews: {
    camp: { back: -10, turn: false },
    river: { back: 6, turn: false },
    market: { back: -52, turn: true }, // MAP-REAL-26: the stable now stands 43 m out (was -26)
  },
  presets: {
    day: { timeOfDay: 0.45, weather: 'clear' },
    night: { timeOfDay: 0.95, weather: 'clear' },
    rain: { timeOfDay: 0.55, weather: 'rain' },
  } as const,
} as const;

export type GoldenPresetId = keyof typeof GOLDEN.presets;

export interface GoldenCheckpoint {
  id: 'camp' | 'river' | 'market';
  x: number;
  z: number;
  /** Camera heading (radians, atan2(dx, dz) convention): where the shot looks from this point. */
  heading: number;
  note: string;
}

export interface GoldenBuilding {
  type: string;
  x: number;
  z: number;
  rot: number;
}

export interface GoldenScene {
  contract: typeof GOLDEN;
  /** Window centre and bounds (world metres). */
  window: { cx: number; cz: number; half: number; minX: number; maxX: number; minZ: number; maxZ: number };
  checkpoints: GoldenCheckpoint[];
  village: { id: string; tier: string; cx: number; cz: number; radius: number; buildings: GoldenBuilding[] };
  stable: { x: number; z: number; yaw: number; w: number; d: number };
  ford: { x: number; z: number; ux: number; uz: number; depth: number };
  trees: [number, number][];
  rocks: [number, number][];
}

/** What the scene needs from a game (the shared createGame result). Kept small so the test and the exporter share it. */
export interface GoldenGame {
  heightAt(x: number, z: number): number;
  fastForward(days: number): void;
  state: {
    camp: { x: number; z: number };
    lake: { x: number; z: number };
    villages: { id: string; tier: string; center: { x: number; z: number }; radius: number; buildings: { type: string; x: number; z: number; rot?: number; stage?: string }[] }[];
    resources: { kind: string; x: number; z: number }[];
  };
}

export interface GoldenRiver {
  id: string;
  width?: number;
  pts: { x: number; z: number; s: number; surface: number }[];
}

const r2 = (v: number) => Math.round(v * 100) / 100;

/** The ford: the lake_outflow point GOLDEN.fordS metres from the lake, with the flow direction and centre depth. */
export function goldenFord(rivers: readonly GoldenRiver[], heightAt: (x: number, z: number) => number) {
  const r = rivers.find((q) => q.id === 'lake_outflow');
  if (!r || r.pts.length < 3) throw new Error('golden scene: no lake_outflow river');
  let i = 1;
  for (let k = 1; k < r.pts.length; k++) if (Math.abs(r.pts[k]!.s - GOLDEN.fordS) < Math.abs(r.pts[i]!.s - GOLDEN.fordS)) i = k;
  if (i > r.pts.length - 2) i = r.pts.length - 2;
  const p = r.pts[i]!;
  const a = r.pts[i - 1]!;
  const b = r.pts[i + 1]!;
  const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return { x: r2(p.x), z: r2(p.z), ux: r2((b.x - a.x) / len), uz: r2((b.z - a.z) / len), depth: r2(p.surface - heightAt(p.x, p.z)) };
}

/**
 * Cut the Golden Scene from a game that has just been created with GOLDEN.seed / worldV / mapId. This mutates the game:
 * it grows the villages GOLDEN.growDays.
 */
export function buildGoldenScene(g: GoldenGame, rivers: readonly GoldenRiver[], waterLevel: number): GoldenScene {
  g.fastForward(GOLDEN.growDays);
  const st = g.state;
  const v = st.villages.find((q) => q.id === GOLDEN.villageId);
  if (!v) throw new Error(`golden scene: no village ${GOLDEN.villageId}`);
  const ford = goldenFord(rivers, g.heightAt);
  const site = stableSite(v as unknown as Parameters<typeof stableSite>[0], { heightAt: g.heightAt, waterLevel });
  if (!site) throw new Error('golden scene: no stable site');
  const market = v.buildings.find((b) => b.type === 'market' && (b.stage ?? 'done') === 'done');
  const mk = market ?? v.center;
  // window: the box round camp, ford, village and stable, centred, side 2·half
  const xs = [st.camp.x, ford.x, v.center.x, site.x];
  const zs = [st.camp.z, ford.z, v.center.z, site.z];
  const cx = Math.round((Math.min(...xs) + Math.max(...xs)) / 2);
  const cz = Math.round((Math.min(...zs) + Math.max(...zs)) / 2);
  const h = GOLDEN.half;
  const win = { cx, cz, half: h, minX: cx - h, maxX: cx + h, minZ: cz - h, maxZ: cz + h };
  const inWin = (x: number, z: number) => x >= win.minX && x <= win.maxX && z >= win.minZ && z <= win.maxZ;
  const head = (fx: number, fz: number, tx: number, tz: number) => Math.round(Math.atan2(tx - fx, tz - fz) * 1e4) / 1e4;
  const checkpoints: GoldenCheckpoint[] = [
    { id: 'camp', x: r2(st.camp.x), z: r2(st.camp.z), heading: head(st.camp.x, st.camp.z, st.lake.x, st.lake.z), note: 'start camp, looking to the lake' },
    // stand on the bank downstream-left of the ford and look across the water toward the forest
    { id: 'river', x: ford.x, z: ford.z, heading: head(0, 0, ford.uz, -ford.ux), note: 'lake_outflow ford, wade + splash spot, looking across' },
    { id: 'market', x: r2(mk.x), z: r2(mk.z), heading: head(mk.x, mk.z, site.x, site.z), note: 'Lakeside market, workshop behind, looking to the stable' },
  ];
  return {
    contract: GOLDEN,
    window: win,
    checkpoints,
    village: {
      id: v.id,
      tier: v.tier,
      cx: v.center.x,
      cz: v.center.z,
      radius: v.radius,
      buildings: v.buildings.filter((b) => (b.stage ?? 'done') === 'done').map((b) => ({ type: b.type, x: r2(b.x), z: r2(b.z), rot: r2(b.rot ?? 0) })),
    },
    stable: { x: r2(site.x), z: r2(site.z), yaw: Math.round(site.yaw * 1e4) / 1e4, w: STABLE.w, d: STABLE.d },
    ford,
    trees: st.resources.filter((r) => r.kind === 'tree' && inWin(r.x, r.z)).map((r) => [r2(r.x), r2(r.z)]),
    rocks: st.resources.filter((r) => r.kind === 'stone' && inWin(r.x, r.z)).map((r) => [r2(r.x), r2(r.z)]),
  };
}

/** M1d: the Golden bench spots (web ?bench=1&golden=1 and Godot --golden), named golden-<checkpoint>. */
export const GOLDEN_SCENES = ['golden-camp', 'golden-river', 'golden-market'] as const;
export type GoldenSceneName = (typeof GOLDEN_SCENES)[number];

export function goldenBenchSpots(checkpoints: readonly Pick<GoldenCheckpoint, 'id' | 'x' | 'z' | 'heading'>[]): { name: GoldenSceneName; px: number; pz: number; heading: number }[] {
  return checkpoints.map((c) => {
    const v = GOLDEN.benchViews[c.id];
    const heading = c.heading + (v.turn ? Math.PI : 0);
    return {
      name: `golden-${c.id}` as GoldenSceneName,
      px: Math.round((c.x - Math.sin(c.heading) * v.back) * 1e4) / 1e4,
      pz: Math.round((c.z - Math.cos(c.heading) * v.back) * 1e4) / 1e4,
      heading: Math.round(Math.atan2(Math.sin(heading), Math.cos(heading)) * 1e6) / 1e6,
    };
  });
}

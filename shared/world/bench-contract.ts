/**
 * WORLD M1a (owner APPLE-FIRST M1, WD-1..4): ONE benchmark contract for every runtime — the web client (`?bench=1`,
 * client/src/render/bench.ts) and the Godot client (`--bench`, godot/scripts/bench.gd) run the same world, the same
 * three scenes, the same camera and the same orbit, and report the same numbers in the same row. Only rows from a real
 * device count (docs/perf/DEVICE-2026-12.md); cloud software rendering only proves the recorder works.
 *
 * The Godot side reads the spots from the world export (scripts/godot-export.mts writes `meta.bench`) and mirrors
 * frameStats in GDScript; tests/fixtures/wd-frame-stats.json pins both to the same answers.
 */

export const WD_CONTRACT = {
  version: 1,
  /** The world every runtime loads: the web `?bench=1` boots v1 seed 42 moontrail; Godot loads world-v1-s42. */
  seed: 42,
  worldV: 1,
  mapId: 'moontrail',
  /** The three matched scenes (owner plan: camp, village, forest); lake and hill stay available. */
  scenes: ['camp', 'village', 'forest'] as const,
  /** Seconds recorded per scene on a device (2 min); a stress run repeats the loop for 30 then 60 min. */
  secs: 120,
  /** Before recording a scene: settle after the jump, then warm up (shaders, streaming) — not recorded. */
  settleMs: 700,
  warmMs: 3500,
  /** The camera: 6.5 m behind the hero, 3.6 m above the ground, looking 18 m ahead (1.2 m over the ground there);
   *  60° vertical field of view, near 0.08 m, far 1600 m (client/src/camera/rig.ts). */
  camera: { back: 6.5, up: 3.6, look: 18, lookUp: 1.2, fovY: 60, near: 0.08, far: 1600 },
  /** While recording, the heading turns one full circle per scene (the view and the streaming change like in play). */
  orbitTurns: 1,
  /** A visible hitch: a frame slower than this (ms). */
  slowMs: 33.4,
} as const;

export type WdScene = 'camp' | 'forest' | 'lake' | 'village' | 'hill';

export interface BenchSpot {
  name: WdScene;
  px: number;
  pz: number;
  heading: number;
}

export interface BenchWorld {
  camp: { x: number; z: number };
  lake: { x: number; z: number };
  /** Standing harvest trees. */
  trees: readonly (readonly [number, number])[];
  /** Village centres (the first is the bench village). */
  villages: readonly { x: number; z: number }[];
}

const toward = (ax: number, az: number, bx: number, bz: number) => Math.atan2(bx - ax, bz - az);

/** The five bench spots (camp, forest, lake shore, village, viewpoint hill); the contract records camp, village, forest. */
export function benchSpots(w: BenchWorld, heightAt: (x: number, z: number) => number): BenchSpot[] {
  const { camp, lake } = w;
  // Forest: the 30 m cell around camp with the most trees, seen from its camp side
  const cell = new Map<string, { n: number; x: number; z: number }>();
  for (const [x, z] of w.trees) {
    const d = Math.hypot(x - camp.x, z - camp.z);
    if (d > 160 || d < 25) continue;
    const key = `${Math.floor(x / 30)},${Math.floor(z / 30)}`;
    const c = cell.get(key) ?? { n: 0, x: 0, z: 0 };
    c.n++;
    c.x += x;
    c.z += z;
    cell.set(key, c);
  }
  let best = { n: 0, x: camp.x + 40, z: camp.z + 40 };
  for (const c of cell.values()) if (c.n > best.n) best = { n: c.n, x: c.x / c.n, z: c.z / c.n };
  const fHead = toward(camp.x, camp.z, best.x, best.z);
  const lHead = toward(camp.x, camp.z, lake.x, lake.z);
  const shore = { x: lake.x - Math.sin(lHead) * 86, z: lake.z - Math.cos(lHead) * 86 };
  const v = w.villages[0] ?? { x: camp.x + 70, z: camp.z - 70 };
  let hill = { x: camp.x, z: camp.z, y: -1e9 };
  for (let dx = -260; dx <= 260; dx += 10) {
    for (let dz = -260; dz <= 260; dz += 10) {
      const x = camp.x + dx;
      const z = camp.z + dz;
      if (Math.hypot(x - lake.x, z - lake.z) < 100) continue;
      const y = heightAt(x, z);
      if (y > hill.y) hill = { x, z, y };
    }
  }
  return [
    { name: 'camp', px: camp.x + 3.4, pz: camp.z + 3.2, heading: toward(camp.x + 3.4, camp.z + 3.2, camp.x, camp.z) },
    { name: 'forest', px: best.x - Math.sin(fHead) * 12, pz: best.z - Math.cos(fHead) * 12, heading: fHead },
    { name: 'lake', px: shore.x, pz: shore.z, heading: lHead },
    { name: 'village', px: v.x - 14, pz: v.z - 14, heading: toward(v.x - 14, v.z - 14, v.x, v.z) },
    { name: 'hill', px: hill.x, pz: hill.z, heading: toward(hill.x, hill.z, camp.x, camp.z) },
  ];
}

/** The camera for a spot and an orbit phase (0..1 of the recording): position and look-at point, game axes. */
export function benchCamera(s: BenchSpot, phase: number, heightAt: (x: number, z: number) => number): { eye: [number, number, number]; at: [number, number, number]; heading: number } {
  const C = WD_CONTRACT.camera;
  const heading = s.heading + phase * WD_CONTRACT.orbitTurns * Math.PI * 2;
  const dx = Math.sin(heading);
  const dz = Math.cos(heading);
  const gy = heightAt(s.px, s.pz);
  const ly = heightAt(s.px + dx * C.look, s.pz + dz * C.look);
  return {
    eye: [s.px - dx * C.back, gy + C.up, s.pz - dz * C.back],
    at: [s.px + dx * C.look, Math.max(gy + C.lookUp, ly + C.lookUp), s.pz + dz * C.look],
    heading,
  };
}

export interface FrameStats {
  frames: number;
  meanFps: number;
  meanMs: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  /** 1 % low = 1000 / p99 frame ms (the frame time 99 % of frames beat), as FPS. */
  low1Fps: number;
  worstMs: number;
  /** Frames slower than WD_CONTRACT.slowMs (a visible hitch). */
  slow33: number;
  /** FPS over the first and the last third of the recording (a drop = the device throttles as it warms). */
  fpsFirst: number;
  fpsLast: number;
}

const r1 = (x: number) => Math.round(x * 10) / 10;
const fpsOf = (ms: readonly number[]) => (ms.length ? Math.round(1000 / (ms.reduce((a, b) => a + b, 0) / ms.length)) : 0);

/** The numbers every runtime reports for one scene, from its frame intervals in ms (in recording order). */
export function frameStats(ms: readonly number[]): FrameStats {
  const n = ms.length;
  const sorted = [...ms].sort((a, b) => a - b);
  const q = (p: number) => (n ? sorted[Math.min(n - 1, Math.floor(n * p))]! : 0);
  const mean = n ? sorted.reduce((a, b) => a + b, 0) / n : 0;
  const third = Math.floor(n / 3);
  const p99 = q(0.99);
  return {
    frames: n,
    meanFps: fpsOf(sorted),
    meanMs: r1(mean),
    p50Ms: r1(q(0.5)),
    p95Ms: r1(q(0.95)),
    p99Ms: r1(p99),
    low1Fps: p99 > 0 ? Math.round(1000 / p99) : 0,
    worstMs: r1(sorted[n - 1] ?? 0),
    slow33: sorted.filter((x) => x > WD_CONTRACT.slowMs).length,
    fpsFirst: fpsOf(ms.slice(0, third)),
    fpsLast: fpsOf(ms.slice(n - third)),
  };
}

/** One matched row (the same columns from every runtime). */
export interface MatchedRow {
  device: string;
  /** e.g. «web Safari», «web Chrome», «Godot macOS», «Godot iOS». */
  runtime: string;
  /** What actually rendered: e.g. «WebGL2 · Apple GPU», «metal · mobile · Apple M2»; FALLBACK is said here. */
  backend: string;
  build: string;
  quality: string;
  scene: string;
  secs: number;
  /** Internal render resolution (px). */
  res: string;
  stats: FrameStats;
  draws: number;
  tris: number;
  texMB: number | '';
  memMB: number | '';
  thermal: string;
  note: string;
}

export const MATCHED_HEADER =
  '| Device | Runtime | Backend (actual) | Build | Quality | Scene | Sec | Internal res | Mean FPS | p50 ms | p95 ms | p99 ms | 1% low | >33 ms | FPS 1st→3rd | Draws | Tris | Tex MB | Mem MB | Thermal | Note |';

export function matchedRow(r: MatchedRow): string {
  const s = r.stats;
  return `| ${r.device} | ${r.runtime} | ${r.backend} | ${r.build} | ${r.quality} | ${r.scene} | ${r.secs} | ${r.res} | ${s.meanFps} | ${s.p50Ms} | ${s.p95Ms} | ${s.p99Ms} | ${s.low1Fps} | ${s.slow33} | ${s.fpsFirst}->${s.fpsLast} | ${r.draws} | ${r.tris} | ${r.texMB} | ${r.memMB} | ${r.thermal} | ${r.note} |`;
}

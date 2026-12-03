import type { Game } from '@shared/index.ts';
import type * as THREE from 'three';
import type { Q } from './quality';
import type { GpuMem } from './gpu-mem';

/**
 * G1 `?bench=1`: fixed 5-point flight (camp, forest, lake shore, village, viewpoint hill), 3 s per point,
 * once per tier (low, medium, high). Results land in `window.__tfBench` and on screen as JSON.
 * Frame times from a software renderer (SwiftShader) say nothing about a phone; draw calls and triangles do.
 */
export interface BenchPointResult {
  name: string;
  frames: number;
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
  programs: number;
  meanMs: number;
  p95Ms: number;
  /** P1: GPU memory at the end of the point (MB): GL textures, GL buffers, scene textures (deduped, estimated). */
  mem?: { glTexMB: number; glBufMB: number; rbMB: number; sceneTexMB: number; sceneGeoMB: number; sceneTextures: number };
}
export interface BenchTier {
  tier: Q;
  points: BenchPointResult[];
  meanMs: number;
  p95Ms: number;
  maxCalls: number;
  maxTriangles: number;
}
export interface BenchReport {
  done: boolean;
  build: string;
  renderer: string;
  viewport: string;
  dpr: number;
  tiers: BenchTier[];
}

export interface Spot {
  name: string;
  px: number;
  pz: number;
  heading: number;
}

const SETTLE_MS = 700;
const POINT_MS = 3000;
const WARM_MS = 3500;

export function benchRequested(): boolean {
  return new URLSearchParams(location.search).has('bench');
}

export function pickSpots(game: Game): Spot[] {
  const st = game.state;
  const camp = st.camp;
  const lake = st.lake;
  const toward = (ax: number, az: number, bx: number, bz: number) => Math.atan2(bx - ax, bz - az);

  // Forest: the 30 m cell around camp with the most trees, seen from its camp side
  const cell = new Map<string, { n: number; x: number; z: number }>();
  for (const r of st.resources) {
    if (r.kind !== 'tree' || r.hp <= 0) continue;
    if (Math.hypot(r.x - camp.x, r.z - camp.z) > 160 || Math.hypot(r.x - camp.x, r.z - camp.z) < 25) continue;
    const key = `${Math.floor(r.x / 30)},${Math.floor(r.z / 30)}`;
    const c = cell.get(key) ?? { n: 0, x: 0, z: 0 };
    c.n++;
    c.x += r.x;
    c.z += r.z;
    cell.set(key, c);
  }
  let best = { n: 0, x: camp.x + 40, z: camp.z + 40 };
  for (const c of cell.values()) if (c.n > best.n) best = { n: c.n, x: c.x / c.n, z: c.z / c.n };
  const fHead = toward(camp.x, camp.z, best.x, best.z);

  const lHead = toward(camp.x, camp.z, lake.x, lake.z);
  const shore = { x: lake.x - Math.sin(lHead) * 86, z: lake.z - Math.cos(lHead) * 86 };

  const v = st.villages?.[0]?.center ?? { x: camp.x + 70, z: camp.z - 70 };

  let hill = { x: camp.x, z: camp.z, y: -1e9 };
  for (let dx = -260; dx <= 260; dx += 10) {
    for (let dz = -260; dz <= 260; dz += 10) {
      const x = camp.x + dx;
      const z = camp.z + dz;
      if (Math.hypot(x - lake.x, z - lake.z) < 100) continue;
      const y = game.heightAt(x, z);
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

/** Hero on the spot, camera 6.5 m behind and 3.6 m above looking down the heading (also used for the G1 screenshots). */
export function placeOnSpot(game: Game, s: Spot, cam: THREE.PerspectiveCamera): void {
  const p = game.state.player;
  p.position.x = s.px;
  p.position.z = s.pz;
  p.position.y = game.heightAt(s.px, s.pz) + 1;
  p.yaw = s.heading;
  p.pitch = -0.1;
  const dx = Math.sin(s.heading);
  const dz = Math.cos(s.heading);
  const gy = game.heightAt(s.px, s.pz);
  cam.position.set(s.px - dx * 6.5, gy + 3.6, s.pz - dz * 6.5);
  const ly = game.heightAt(s.px + dx * 18, s.pz + dz * 18);
  cam.lookAt(s.px + dx * 18, Math.max(gy + 1.2, ly + 1.2), s.pz + dz * 18);
  cam.updateMatrixWorld();
}

export class Bench {
  active = true;
  readonly report: BenchReport;
  private readonly game: Game;
  private readonly setTier: (q: Q) => void;
  private readonly mem?: () => GpuMem;
  private readonly tiers: Q[] = ['low', 'medium', 'high'];
  private tierIx = 0;
  private spots: Spot[] = [];
  private spotIx = -1;
  private phaseAt = 0;
  private phase: 'warm' | 'settle' | 'record' | 'done' = 'warm';
  private ms: number[] = [];
  private calls = 0;
  private live = { triangles: 0, geometries: 0, textures: 0, programs: 0 };
  private lastNow = 0;
  private cur: BenchTier;
  private out: HTMLPreElement;

  constructor(game: Game, setTier: (q: Q) => void, meta: { build: string; renderer: string; mem?: () => GpuMem }) {
    this.game = game;
    this.setTier = setTier;
    this.mem = meta.mem;
    this.report = {
      done: false,
      build: meta.build,
      renderer: meta.renderer,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      dpr: window.devicePixelRatio,
      tiers: [],
    };
    this.cur = this.newTier(this.tiers[0]!);
    this.out = document.createElement('pre');
    this.out.id = 'benchOut';
    this.out.style.cssText =
      'position:fixed;left:6px;top:6px;z-index:99999;margin:0;padding:6px 8px;max-width:92vw;max-height:60vh;overflow:auto;font:11px/1.25 monospace;color:#fff;background:rgba(0,0,0,.72);border-radius:6px;pointer-events:none';
    document.body.appendChild(this.out);
    (window as unknown as { __tfBench: BenchReport }).__tfBench = this.report;
    setTier(this.tiers[0]!);
  }

  private newTier(tier: Q): BenchTier {
    return { tier, points: [], meanMs: 0, p95Ms: 0, maxCalls: 0, maxTriangles: 0 };
  }

  /** Before render: pin the world (noon, clear sky), put the hero and the camera on the current spot. */
  update(now: number, cam: THREE.PerspectiveCamera): void {
    if (!this.active) return;
    const st = this.game.state;
    st.timeOfDay = 0.38;
    st.weather = 'clear';
    if (this.phase === 'warm') {
      // P1 measure-load: hold the flight until every texture is in (window.__tfBenchHold set by the script)
      if ((window as unknown as { __tfBenchHold?: boolean }).__tfBenchHold) {
        this.phaseAt = now;
        return;
      }
      if (!this.phaseAt) this.phaseAt = now;
      if (now - this.phaseAt > WARM_MS) this.next(now);
    } else if (this.phase === 'settle' && now - this.phaseAt > SETTLE_MS) {
      this.phase = 'record';
      this.phaseAt = now;
      this.ms = [];
      this.calls = 0;
      this.live = { triangles: 0, geometries: 0, textures: 0, programs: 0 };
    } else if (this.phase === 'record' && now - this.phaseAt > POINT_MS) {
      this.next(now);
    }
    const s = this.spots[Math.max(0, this.spotIx)];
    if (!s || this.phase === 'done') return;
    placeOnSpot(this.game, s, cam);
  }

  /** After render: collect this frame. */
  sample(now: number, info: THREE.WebGLInfo): void {
    if (!this.active) return;
    const dt = this.lastNow ? now - this.lastNow : 0;
    this.lastNow = now;
    if (this.phase !== 'record') return;
    if (dt > 0) this.ms.push(dt);
    this.calls = Math.max(this.calls, info.render.calls);
    this.live = {
      triangles: Math.max(this.live.triangles, info.render.triangles),
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs?.length ?? 0,
    };
  }

  private finishPoint(): void {
    const sorted = [...this.ms].sort((a, b) => a - b);
    const mean = sorted.length ? sorted.reduce((a, b) => a + b, 0) / sorted.length : 0;
    const p95 = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))]! : 0;
    const live = this.live;
    this.cur.points.push({
      name: this.spots[this.spotIx]!.name,
      frames: sorted.length,
      calls: this.calls,
      triangles: live.triangles,
      geometries: live.geometries,
      textures: live.textures,
      programs: live.programs,
      meanMs: Math.round(mean * 10) / 10,
      p95Ms: Math.round(p95 * 10) / 10,
      mem: this.memPoint(),
    });
  }

  private memPoint(): BenchPointResult['mem'] {
    if (!this.mem) return undefined;
    const m = this.mem();
    const r = (b: number) => Math.round((b / 1048576) * 10) / 10;
    return {
      glTexMB: r(m.gl?.textureBytes ?? 0),
      glBufMB: r(m.gl?.bufferBytes ?? 0),
      rbMB: r(m.gl?.renderbufferBytes ?? 0),
      sceneTexMB: r(m.scene.textureBytes),
      sceneGeoMB: r(m.scene.geometryBytes),
      sceneTextures: m.scene.textures,
    };
  }

  private closeTier(): void {
    const pts = this.cur.points;
    this.cur.meanMs = Math.round((pts.reduce((a, p) => a + p.meanMs, 0) / Math.max(1, pts.length)) * 10) / 10;
    this.cur.p95Ms = Math.max(0, ...pts.map((p) => p.p95Ms));
    this.cur.maxCalls = Math.max(0, ...pts.map((p) => p.calls));
    this.cur.maxTriangles = Math.max(0, ...pts.map((p) => p.triangles));
    this.report.tiers.push(this.cur);
  }

  private next(now: number): void {
    if (this.phase === 'record') this.finishPoint();
    this.spotIx++;
    if (!this.spots.length) this.spots = pickSpots(this.game);
    if (this.spotIx >= this.spots.length) {
      this.closeTier();
      this.tierIx++;
      this.spotIx = -1;
      if (this.tierIx >= this.tiers.length) {
        this.phase = 'done';
        this.report.done = true;
        this.active = false;
        this.show();
        console.log('TF_BENCH ' + JSON.stringify(this.report));
        return;
      }
      this.cur = this.newTier(this.tiers[this.tierIx]!);
      this.setTier(this.tiers[this.tierIx]!);
      this.phase = 'warm';
      this.phaseAt = now;
      this.spots = [];
      this.show();
      return;
    }
    this.phase = 'settle';
    this.phaseAt = now;
    this.show();
  }

  private show(): void {
    const r = this.report;
    const lines = [`BENCH ${r.done ? 'done' : 'running'} · ${r.renderer} · ${r.viewport} @${r.dpr}x`];
    for (const t of r.tiers) {
      lines.push(`${t.tier}: mean ${t.meanMs} ms · p95 ${t.p95Ms} ms · calls ≤${t.maxCalls} · tris ≤${t.maxTriangles}`);
    }
    this.out.textContent = lines.join('\n');
  }
}

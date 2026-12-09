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
  /** WD-1 (device run): 1 % low = 1000 / p99 frame ms; worst frame; frames slower than 33 ms (a visible hitch); FPS of the first and the last third of the point (throttling shows as a drop). */
  p99Ms?: number;
  low1Fps?: number;
  worstMs?: number;
  slow33?: number;
  fpsFirst?: number;
  fpsLast?: number;
  /** WD-1: JS time of a frame (game update + draw submission), mean / p95 ms, and the verdict: cpu = JS is most of the frame (look at villagers, UI, physics), gpu = the frame waits for the GPU (look at fill rate, shadows, post, overdraw). */
  cpuMs?: number;
  cpuP95Ms?: number;
  bound?: 'cpu' | 'gpu' | 'mixed';
  /** Render pixel ratio at the end of the point (with &dyn=1 it moves; without, it is the tier's fixed ratio). */
  pixelRatio?: number;
  /** Chrome-only JS heap (MB); Safari has no such API, read memory in Web Inspector > Timelines / Xcode. */
  jsHeapMB?: number;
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
  /** WD-1: how this run was set up and on what. */
  setup?: { secs: number; orbit: boolean; ua: string; screen: string; cores: number; deviceMemoryGB: number | null; startedAt: string };
  /** WD-1: one Markdown row per point, ready for docs/perf/DEVICE-2026-12.md. */
  rows?: string[];
}

export interface Spot {
  name: string;
  px: number;
  pz: number;
  heading: number;
}

const SETTLE_MS = 700;
const POINT_MS = 3000;
const fpsOf = (ms: number[]): number => (ms.length ? Math.round(1000 / (ms.reduce((a, b) => a + b, 0) / ms.length)) : 0);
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
  private readonly tiers: Q[];
  private readonly pointMs: number;
  private readonly orbit: boolean;
  private readonly only: string[] | null;
  private rec0 = 0;
  private tierIx = 0;
  private spots: Spot[] = [];
  private spotIx = -1;
  private phaseAt = 0;
  private phase: 'warm' | 'settle' | 'record' | 'done' = 'warm';
  private ms: number[] = [];
  private cpu: number[] = [];
  private pr = 0;
  private calls = 0;
  private live = { triangles: 0, geometries: 0, textures: 0, programs: 0 };
  private lastNow = 0;
  private cur: BenchTier;
  private out: HTMLPreElement;

  constructor(game: Game, setTier: (q: Q) => void, meta: { build: string; renderer: string; mem?: () => GpuMem }) {
    this.game = game;
    this.setTier = setTier;
    this.mem = meta.mem;
    // WD-1 device run: ?bench=1&secs=120&tier=high&spots=camp,village,forest&orbit=1
    const q = new URLSearchParams(location.search);
    const secs = Math.max(0, Number(q.get('secs')) || 0);
    this.pointMs = secs > 0 ? Math.min(600, secs) * 1000 : POINT_MS;
    this.orbit = q.get('orbit') === '1' || secs > 0;
    const tiers = (q.get('tier') ?? '').split(',').filter((x): x is Q => x === 'low' || x === 'medium' || x === 'high' || x === 'ultra');
    this.tiers = tiers.length ? tiers : ['low', 'medium', 'high'];
    const sp = (q.get('spots') ?? '').split(',').filter(Boolean);
    this.only = sp.length ? sp : null;
    this.report = {
      done: false,
      build: meta.build,
      renderer: meta.renderer,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      dpr: window.devicePixelRatio,
      tiers: [],
      setup: { secs: this.pointMs / 1000, orbit: this.orbit, ua: navigator.userAgent, screen: `${screen.width}x${screen.height}`, cores: navigator.hardwareConcurrency || 0, deviceMemoryGB: (navigator as { deviceMemory?: number }).deviceMemory ?? null, startedAt: new Date().toISOString() },
      rows: [],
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
      this.rec0 = now;
      this.ms = [];
      this.cpu = [];
      this.calls = 0;
      this.live = { triangles: 0, geometries: 0, textures: 0, programs: 0 };
    } else if (this.phase === 'record' && now - this.phaseAt > this.pointMs) {
      this.next(now);
    }
    const s0 = this.spots[Math.max(0, this.spotIx)];
    if (!s0 || this.phase === 'done') return;
    // WD-1: a slow full turn while recording, so the view (and the streaming) changes like in play
    const s = this.orbit && this.phase === 'record' ? { ...s0, heading: s0.heading + ((now - this.rec0) / this.pointMs) * Math.PI * 2 } : s0;
    placeOnSpot(this.game, s, cam);
  }

  /** After render: collect this frame. */
  sample(now: number, info: THREE.WebGLInfo, cpuMs = 0, pixelRatio = 0): void {
    this.pr = pixelRatio;
    if (!this.active) return;
    const dt = this.lastNow ? now - this.lastNow : 0;
    this.lastNow = now;
    if (this.phase !== 'record') return;
    if (dt > 0) {
      this.ms.push(dt);
      this.cpu.push(cpuMs);
    }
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
    const p99 = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))]! : 0;
    const third = Math.floor(this.ms.length / 3);
    const cs = [...this.cpu].sort((a, b) => a - b);
    const cpuMean = cs.length ? cs.reduce((a, b) => a + b, 0) / cs.length : 0;
    const share = mean > 0 ? cpuMean / mean : 0;
    const heap = (performance as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize;
    const point = {
      name: this.spots[this.spotIx]!.name,
      frames: sorted.length,
      calls: this.calls,
      triangles: live.triangles,
      geometries: live.geometries,
      textures: live.textures,
      programs: live.programs,
      meanMs: Math.round(mean * 10) / 10,
      p95Ms: Math.round(p95 * 10) / 10,
      p99Ms: Math.round(p99 * 10) / 10,
      low1Fps: p99 > 0 ? Math.round(1000 / p99) : 0,
      worstMs: Math.round((sorted[sorted.length - 1] ?? 0) * 10) / 10,
      slow33: sorted.filter((x) => x > 33.4).length,
      fpsFirst: fpsOf(this.ms.slice(0, third)),
      fpsLast: fpsOf(this.ms.slice(this.ms.length - third)),
      cpuMs: Math.round(cpuMean * 10) / 10,
      cpuP95Ms: Math.round((cs[Math.min(cs.length - 1, Math.floor(cs.length * 0.95))] ?? 0) * 10) / 10,
      pixelRatio: Math.round(this.pr * 100) / 100,
      bound: (share > 0.7 ? 'cpu' : share < 0.4 ? 'gpu' : 'mixed') as 'cpu' | 'gpu' | 'mixed',
      ...(heap ? { jsHeapMB: Math.round(heap / 1048576) } : {}),
      mem: this.memPoint(),
    };
    this.cur.points.push(point);
    const r = this.report;
    const pr = point.mem;
    // | device | build | tier | scene | secs | mean FPS | 1% low | worst ms | >33 ms | first -> last third | draws | tris | GPU tex MB | note |
    r.rows!.push(`| ${r.setup?.screen ?? ''} @${r.dpr}x | ${r.build} | ${this.cur.tier} | ${point.name} | ${r.setup?.secs ?? 0} | ${fpsOf(sorted)} | ${point.low1Fps} | ${point.worstMs} | ${point.slow33} | ${point.fpsFirst}->${point.fpsLast} | ${point.calls} | ${point.triangles} | ${pr ? pr.glTexMB + pr.sceneTexMB : ''} | cpu ${point.cpuMs} ms (${point.bound}) px ${point.pixelRatio} |`);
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
    if (!this.spots.length) {
      this.spots = pickSpots(this.game);
      if (this.only) this.spots = this.spots.filter((x) => this.only!.includes(x.name));
    }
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
    if (r.done) {
      lines.push('', ...(r.rows ?? []));
    }
    this.out.textContent = lines.join('\n');
    if (r.done && !document.getElementById('benchCopy')) this.addButtons();
  }

  /** WD-1: after the run: one tap copies the whole report (JSON + table rows) or shares it (the iPhone share sheet). */
  private addButtons(): void {
    const text = () => `${(this.report.rows ?? []).join('\n')}\n\n${JSON.stringify(this.report)}`;
    const mk = (id: string, label: string, fn: () => void) => {
      const b = document.createElement('button');
      b.id = id;
      b.textContent = label;
      b.style.cssText = 'position:fixed;z-index:100000;bottom:12px;min-width:140px;min-height:48px;padding:0 14px;border-radius:12px;border:1px solid #fff;background:#1d6b3a;color:#fff;font:700 16px system-ui';
      b.onclick = fn;
      document.body.appendChild(b);
      return b;
    };
    const copy = mk('benchCopy', 'Copy report', () => {
      void navigator.clipboard?.writeText(text()).then(() => (copy.textContent = 'Copied ✓'), () => (copy.textContent = 'Copy failed'));
    });
    copy.style.left = '12px';
    const share = mk('benchShare', 'Share', () => {
      const nav = navigator as { share?: (d: { title: string; text: string }) => Promise<void> };
      if (nav.share) void nav.share({ title: 'Trail Frontier bench', text: text() }).catch(() => undefined);
      else share.textContent = 'Share not supported';
    });
    share.style.left = '168px';
  }
}

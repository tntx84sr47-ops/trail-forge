import type { Game } from '@shared/index.ts';
import type * as THREE from 'three';
import type { Q } from './quality';
import type { GpuMem } from './gpu-mem';
import { benchAutoSend, sendBench } from './bench-send.ts'; // ==== PERF-AUTO-1 ====
import { benchCamera, benchSpots, frameStats, matchedRow, MATCHED_HEADER, type BenchSpot } from '@shared/world/bench-contract.ts';
import { goldenSpots } from './world2/golden-mode'; // M1d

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
  /** Frames slower than 250 ms: seconds after the point started recording and their length (a start-up stall shows at ~0 s). */
  hitches?: { at: number; ms: number }[];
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
  /** WD-1b auto test: which cost was switched off in this block (label), and whether it is only the warm-up lap. */
  label?: string;
  off?: string[];
  warm?: boolean;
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
  /** WD-1b auto test result: per switched-off cost, FPS gain against the baselines around it. */
  ab?: { label: string; fps: number; baseFps: number; gain: number; low1: number }[];
  verdict?: string;
  /** WD-1: whether the screen could be kept awake during the run. */
  wakeLock?: 'on' | 'tap' | 'unsupported';
  /** Stage-2 governor events during the run. */
  lite?: { t: number; on: boolean; ms: number }[];
  /** Page was hidden or Battery Saver was on during the run: the numbers are NOT real play (saver = 30 FPS cap, density 1). */
  invalid?: string;
  /** WD-1: how this run was set up and on what. */
  setup?: { secs: number; orbit: boolean; ua: string; screen: string; cores: number; deviceMemoryGB: number | null; startedAt: string };
  /** WD-1: one Markdown row per point, ready for docs/perf/DEVICE-2026-12.md. */
  rows?: string[];
  /** M1a: the same point as a matched row (shared/world/bench-contract.ts: the same columns as the Godot bench). */
  matched?: string[];
}

export interface Spot {
  name: string;
  px: number;
  pz: number;
  heading: number;
}

const SETTLE_MS = 700;
const POINT_MS = 3000;
/** The 3D view's canvas: the biggest one (the map and minimap are smaller). */
function mainCanvas(): HTMLCanvasElement | null {
  let best: HTMLCanvasElement | null = null;
  for (const c of Array.from(document.querySelectorAll('canvas'))) if (!best || c.width * c.height > best.width * best.height) best = c;
  return best;
}

/** M1a: the GPU that really renders (WEBGL_debug_renderer_info on the game's own WebGL2 context; Safari: «Apple GPU»). */
function unmaskedRenderer(fallback: string): string {
  const gl = mainCanvas()?.getContext('webgl2'); // the existing context of that canvas (no new one is made)
  const ext = gl?.getExtension('WEBGL_debug_renderer_info');
  const name = gl && ext ? (gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) as string | null) : null;
  return name || fallback;
}

/** The internal render resolution: the 3D canvas's drawing buffer. */
function drawRes(): string {
  const best = mainCanvas();
  return best ? `${best.width}x${best.height}` : '';
}
const WARM_MS = 3500;

/** A measurement or capture session (?bench, M1c ?golden): main.ts restores no save and autosaves nothing. */
export function benchRequested(): boolean {
  const q = new URLSearchParams(location.search);
  return q.has('bench') || q.has('golden');
}

/** The five bench spots — one picker for the web and the Godot bench (M1a: shared/world/bench-contract.ts). */
export function pickSpots(game: Game): Spot[] {
  const st = game.state;
  return benchSpots(
    {
      camp: st.camp,
      lake: st.lake,
      trees: st.resources.filter((r) => r.kind === 'tree' && r.hp > 0).map((r) => [r.x, r.z] as const),
      villages: (st.villages ?? []).map((v) => v.center),
    },
    (x, z) => game.heightAt(x, z),
  );
}

/** Hero on the spot, camera 6.5 m behind and 3.6 m above looking down the heading (also used for the G1 screenshots). */
export function placeOnSpot(game: Game, s: Spot, cam: THREE.PerspectiveCamera, phase = 0): void {
  const c = benchCamera(s as BenchSpot, phase, (x, z) => game.heightAt(x, z));
  const p = game.state.player;
  p.position.x = s.px;
  p.position.z = s.pz;
  p.position.y = game.heightAt(s.px, s.pz) + 1;
  p.yaw = c.heading;
  p.pitch = -0.1;
  cam.position.set(c.eye[0], c.eye[1], c.eye[2]);
  cam.lookAt(c.at[0], c.at[1], c.at[2]);
  cam.updateMatrixWorld();
}

/**
 * WD-1: a bench run takes minutes and the phone used to fall asleep in the middle (a sleeping tab stops rendering and ruins the run).
 * Screen Wake Lock (Safari 16.4+): requested at start, re-requested when the page comes back, and — because iOS may refuse a request
 * that is not triggered by a touch — a one-line banner "tap once to keep the screen on" turns the first touch into the request.
 * Also set Settings > Display & Brightness > Auto-Lock > Never for the run.
 */
export type WakeState = 'on' | 'tap' | 'unsupported';
export function keepScreenAwake(onState: (s: WakeState) => void): void {
  type Sentinel = { released: boolean; release(): Promise<void>; addEventListener(t: string, f: () => void): void };
  const nav = navigator as { wakeLock?: { request(t: 'screen'): Promise<Sentinel> } };
  if (!nav.wakeLock) { /* no lock API: the video below is the only way */ }
  let lock: Sentinel | null = null;
  let ask = (): void => {
    nav.wakeLock?.request('screen').then(
      (l) => {
        lock = l;
        l.addEventListener('release', () => { lock = null; });
      },
      () => undefined,
    );
  };
  // iOS ignores or drops Screen Wake Lock in some versions (owner 2026-12-09: the screen still went dark with no touches although the banner said it stays on).
  // Fallback that always works on iOS (the NoSleep trick): a 1.5 KB muted black video looping inline keeps the screen awake. It needs one touch to start.
  let vid: HTMLVideoElement | null = null;
  const playVideo = (): void => {
    if (!vid) {
      vid = document.createElement('video');
      vid.setAttribute('playsinline', '');
      vid.setAttribute('muted', '');
      vid.muted = true;
      vid.loop = true;
      vid.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.02;pointer-events:none;z-index:-1';
      vid.src = 'data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAM4bW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAA+gAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAmJ0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAA+gAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAEAAAABAAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAPoAAAAAAABAAAAAAHabWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAAAoAAAAKABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABhW1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAUVzdGJsAAAAuXN0c2QAAAAAAAAAAQAAAKlhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAEAAQABIAAAASAAAAAAAAAABFUxhdmM2MC4zMS4xMDIgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAAL2F2Y0MBQsAK/+EAF2dCwArZBCbARAAAAwAEAAADACg8SJkgAQAFaMuDyyAAAAAQcGFzcAAAAAEAAAABAAAAFGJ0cnQAAAAAAAAVwAAAFcAAAAAYc3R0cwAAAAAAAAABAAAABQAACAAAAAAUc3RzcwAAAAAAAAABAAAAAQAAABxzdHNjAAAAAAAAAAEAAAABAAAABQAAAAEAAAAoc3RzegAAAAAAAAAAAAAABQAAAo8AAAAKAAAACwAAAAoAAAAKAAAAFHN0Y28AAAAAAAAAAQAAA2gAAABidWR0YQAAAFptZXRhAAAAAAAAACFoZGxyAAAAAAAAAABtZGlyYXBwbAAAAAAAAAAAAAAAAC1pbHN0AAAAJal0b28AAAAdZGF0YQAAAAEAAAAATGF2ZjYwLjE2LjEwMAAAAAhmcmVlAAACwG1kYXQAAAJwBgX//2zcRem95tlIt5Ys2CDZI+7veDI2NCAtIGNvcmUgMTY0IHIzMTA4IDMxZTE5ZjkgLSBILjI2NC9NUEVHLTQgQVZDIGNvZGVjIC0gQ29weWxlZnQgMjAwMy0yMDIzIC0gaHR0cDovL3d3dy52aWRlb2xhbi5vcmcveDI2NC5odG1sIC0gb3B0aW9uczogY2FiYWM9MCByZWY9MyBkZWJsb2NrPTE6MDowIGFuYWx5c2U9MHgxOjB4MTExIG1lPWhleCBzdWJtZT03IHBzeT0xIHBzeV9yZD0xLjAwOjAuMDAgbWl4ZWRfcmVmPTEgbWVfcmFuZ2U9MTYgY2hyb21hX21lPTEgdHJlbGxpcz0xIDh4OGRjdD0wIGNxbT0wIGRlYWR6b25lPTIxLDExIGZhc3RfcHNraXA9MSBjaHJvbWFfcXBfb2Zmc2V0PS0yIHRocmVhZHM9MiBsb29rYWhlYWRfdGhyZWFkcz0xIHNsaWNlZF90aHJlYWRzPTAgbnI9MCBkZWNpbWF0ZT0xIGludGVybGFjZWQ9MCBibHVyYXlfY29tcGF0PTAgY29uc3RyYWluZWRfaW50cmE9MCBiZnJhbWVzPTAgd2VpZ2h0cD0wIGtleWludD0yNTAga2V5aW50X21pbj01IHNjZW5lY3V0PTQwIGludHJhX3JlZnJlc2g9MCByY19sb29rYWhlYWQ9NDAgcmM9Y3JmIG1idHJlZT0xIGNyZj0yMy4wIHFjb21wPTAuNjAgcXBtaW49MCBxcG1heD02OSBxcHN0ZXA9NCBpcF9yYXRpbz0xLjQwIGFxPTE6MS4wMACAAAAAF2WIhAR8mKAANiMnJyddddddddddddeAAAAABkGaOAj4RgAAAAdBmlQCPhGAAAAABkGaYBDwjAAAAAZBmoA/wjA=';
      document.body.appendChild(vid);
    }
    void vid.play().then(() => onState('on'), () => onState('tap'));
  };
  const lockAsk = ask;
  ask = (): void => { lockAsk(); playVideo(); };
  onState('tap'); // honest until a touch has started the video
  ask();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (!lock) lockAsk(); if (vid && vid.paused) playVideo(); } });
  const tapAsk = (): void => { if (!lock || !vid || vid.paused) ask(); };
  window.addEventListener('touchend', tapAsk, { passive: true });
  window.addEventListener('pointerup', tapAsk, { passive: true });
}

export class Bench {
  active = true;
  /** M1d: ?bench=1&golden=1 times the three Golden checkpoints (render/world2/golden-mode.ts) instead of the v1 spots. */
  private golden = new URLSearchParams(location.search).has('golden');
  readonly report: BenchReport;
  private readonly game: Game;
  private readonly setTier: (q: Q) => void;
  private readonly mem?: () => GpuMem;
  private readonly plan: { tier: Q; label: string; off: string[]; warm?: boolean }[];
  private readonly setOff?: (off: string[]) => void;
  private readonly renderOnce?: () => { calls: number; triangles: number };
  private readonly applyOff?: () => void;
  private readonly micro: boolean;
  private readonly microN: number;
  private readonly pointMs: number;
  private readonly orbit: boolean;
  private readonly only: string[] | null;
  private rec0 = 0;
  private tierIx = 0;
  private spots: Spot[] = [];
  private spotIx = -1;
  private phaseAt = 0;
  private hitchList: { at: number; ms: number }[] = [];
  private phase: 'warm' | 'settle' | 'record' | 'done' = 'warm';
  private ms: number[] = [];
  private cpu: number[] = [];
  private pr = 0;
  private calls = 0;
  private live = { triangles: 0, geometries: 0, textures: 0, programs: 0 };
  private lastNow = 0;
  private cur: BenchTier;
  private out: HTMLPreElement;

  constructor(game: Game, setTier: (q: Q) => void, meta: { build: string; renderer: string; mem?: () => GpuMem; setOff?: (off: string[]) => void; renderOnce?: () => { calls: number; triangles: number }; applyOff?: () => void }) {
    this.game = game;
    this.setTier = setTier;
    this.mem = meta.mem;
    this.setOff = meta.setOff;
    this.renderOnce = meta.renderOnce;
    this.applyOff = meta.applyOff;
    // WD-1 device run: ?bench=1&secs=120&tier=high&spots=camp,village,forest&orbit=1
    const q = new URLSearchParams(location.search);
    const secs = Math.max(0, Number(q.get('secs')) || 0);
    this.pointMs = secs > 0 ? Math.min(600, secs) * 1000 : POINT_MS;
    this.orbit = q.get('orbit') === '1' || secs > 0;
    const tiers = (q.get('tier') ?? '').split(',').filter((x): x is Q => x === 'low' || x === 'medium' || x === 'high' || x === 'ultra');
    const abMode = q.get('ab');
    const ab = abMode === '1' || abMode === '2' || abMode === '3';
    this.micro = abMode === '3' && !!meta.renderOnce;
    this.microN = Math.max(3, Math.min(120, Number(q.get('n')) || 30));
    // WD-1b AUTO TEST (?bench=1&ab=1): one page, no reloads: warm-up lap, then baseline / one cost off / baseline ... on camp + forest at fixed resolution
    const COSTS: [string, string[]][] = [['shadows', ['shadow']], ['grass+undergrowth', ['grass', 'undergrowth']], ['trees', ['trees']], ['reeds+water', ['reeds', 'water']], ['characters', ['chars']]];
    // ab=2 (round 2, per-pixel costs): render scale, shader-heavy layers, shadow filter — the round-1 result was flat (no single object class won)
    const COSTS2: [string, string[]][] = [['render scale 1.0', ['px1']], ['render scale 1.5', ['px1.5']], ['ground+water shaders', ['groundfx', 'waterfx']], ['fog+atmosphere', ['fog']], ['shadow filter+map', ['shadowlite']]];
    // ab=3 MICRO-BENCH (no vsync): the frame is rendered N times in a row, each waited for with a GL sync, so a small gain is not hidden by the 60 Hz quantisation
    // (a frame that just misses a vblank costs 33 ms, one that just makes it 16 ms: the FPS of rounds 1-2 jumped +-7 for that reason). Every variant 3 times, interleaved with baselines.
    const ALL: [string, string[]][] = [...COSTS, ...COSTS2];
    const pass = (): { tier: Q; label: string; off: string[] }[] => [...ALL.flatMap(([label, off]) => [{ tier: 'high' as Q, label: 'baseline', off: [] as string[] }, { tier: 'high' as Q, label, off }]), { tier: 'high' as Q, label: 'baseline', off: [] as string[] }];
    this.plan = abMode === '3'
      ? [{ tier: 'high' as Q, label: 'warm-up', off: [], warm: true }, ...pass(), ...pass(), ...pass()]
      : ab
      ? [{ tier: 'high' as Q, label: 'warm-up', off: [], warm: true }, ...(abMode === '2' ? COSTS2 : COSTS).flatMap(([label, off]) => [{ tier: 'high' as Q, label: 'baseline', off: [] }, { tier: 'high' as Q, label: label, off }]), { tier: 'high' as Q, label: 'baseline', off: [] }]
      : (tiers.length ? tiers : (['low', 'medium', 'high'] as Q[])).map((t) => ({ tier: t, label: t, off: (q.get('off') ?? '').split(',').filter(Boolean) })); // a manual &off=... list applies to every block
    if (ab) {
      this.pointMs = (secs > 0 ? Math.min(600, secs) : 25) * 1000;
      if (abMode === '3') this.pointMs = 1;
      this.orbit = true;
    }
    const sp = (q.get('spots') ?? '').split(',').filter(Boolean);
    this.only = sp.length ? sp : ab ? ['camp', 'forest'] : null;
    this.report = {
      done: false,
      build: meta.build,
      renderer: meta.renderer,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      dpr: window.devicePixelRatio,
      tiers: [],
      setup: { secs: this.pointMs / 1000, orbit: this.orbit, ua: navigator.userAgent, screen: `${screen.width}x${screen.height}`, cores: navigator.hardwareConcurrency || 0, deviceMemoryGB: (navigator as { deviceMemory?: number }).deviceMemory ?? null, startedAt: new Date().toISOString() },
      rows: [],
      matched: [],
    };
    this.cur = this.newTier(this.plan[0]!);
    this.out = document.createElement('pre');
    if (!q.has('bench')) {
      // M1c ?golden without ?bench: a capture session only, no run, no overlay, the player's quality tier
      this.active = false;
      return;
    }
    this.out.id = 'benchOut';
    this.out.style.cssText =
      'position:fixed;left:6px;top:6px;z-index:99999;margin:0;padding:6px 8px;max-width:92vw;max-height:60vh;overflow:auto;font:11px/1.25 monospace;color:#fff;background:rgba(0,0,0,.72);border-radius:6px;pointer-events:none';
    document.body.appendChild(this.out);
    (window as unknown as { __tfBench: BenchReport }).__tfBench = this.report;
    const wake = document.createElement('div');
    wake.id = 'benchWake';
    wake.style.cssText = 'position:fixed;right:8px;bottom:70px;z-index:99999;padding:4px 10px;border-radius:10px;font:600 12px system-ui;color:#fff;background:rgba(0,0,0,.6)';
    wake.textContent = '☀ …';
    document.body.appendChild(wake);
    keepScreenAwake((st) => {
      this.report.wakeLock = st;
      wake.textContent = st === 'on' ? '☀ screen stays on' : st === 'tap' ? '👆 tap once: keep the screen on (and set Auto-Lock: Never)' : '⚠ cannot keep the screen on: set Auto-Lock: Never';
      wake.style.background = st === 'on' ? 'rgba(20,110,50,.8)' : 'rgba(150,60,0,.9)';
    });
    const flag = (why: string): void => {
      this.report.invalid = why;
      wake.textContent = '⚠ ' + why;
      wake.style.background = 'rgba(170,20,20,.92)';
    };
    document.addEventListener('visibilitychange', () => { if (document.hidden) flag('page was hidden: repeat the run, keep the screen on'); });
    const tf = (window as unknown as { __tf?: { state?: { batterySaver?: boolean } } }).__tf;
    window.setInterval(() => { if (tf?.state?.batterySaver) flag('Battery Saver is on: numbers are capped (30 FPS)'); }, 1000);
    setTier(this.plan[0]!.tier);
    this.setOff?.(this.plan[0]!.off);
  }

  private newTier(it: { tier: Q; label: string; off: string[]; warm?: boolean }): BenchTier {
    return { tier: it.tier, label: it.label, off: it.off, ...(it.warm ? { warm: true } : {}), points: [], meanMs: 0, p95Ms: 0, maxCalls: 0, maxTriangles: 0 };
  }

  /** Before render: pin the world (noon, clear sky), put the hero and the camera on the current spot. */
  update(now: number, cam: THREE.PerspectiveCamera): void {
    if (!this.active) return;
    const st = this.game.state;
    st.timeOfDay = 0.38;
    st.weather = 'clear';
    if (this.phase === 'warm') {
      // P1 measure-load: hold the flight until every texture is in (window.__tfBenchHold set by the script);
      // M1d ?golden: also until the Golden export is loaded
      if ((window as unknown as { __tfBenchHold?: boolean }).__tfBenchHold || (this.golden && !goldenSpots())) {
        this.phaseAt = now;
        return;
      }
      if (!this.phaseAt) this.phaseAt = now;
      if (now - this.phaseAt > WARM_MS) this.next(now);
    } else if (this.phase === 'settle' && this.micro && now - this.phaseAt > 900) {
      this.runMicro(now, cam);
      return;
    } else if (this.phase === 'settle' && now - this.phaseAt > SETTLE_MS) {
      this.phase = 'record';
      this.phaseAt = now;
      this.rec0 = now;
      this.ms = [];
      this.hitchList = [];
      this.cpu = [];
      this.calls = 0;
      this.live = { triangles: 0, geometries: 0, textures: 0, programs: 0 };
    } else if (this.phase === 'record' && now - this.phaseAt > this.pointMs) {
      this.next(now);
    }
    const s0 = this.spots[Math.max(0, this.spotIx)];
    if (!s0 || this.phase === 'done') return;
    // WD-1: a slow full turn while recording, so the view (and the streaming) changes like in play (WD_CONTRACT.orbitTurns)
    placeOnSpot(this.game, s0, cam, this.orbit && this.phase === 'record' ? Math.min(1, (now - this.rec0) / this.pointMs) : 0);
  }

  /** WD-1b micro-bench: the camera on the spot, the variant applied, then N synchronous renders (3 untimed first: shader compile); the middle 60 % of the timings is the sample. */
  private runMicro(now: number, cam: THREE.PerspectiveCamera): void {
    const s = this.spots[Math.max(0, this.spotIx)]!;
    placeOnSpot(this.game, s, cam);
    this.applyOff?.();
    for (let i = 0; i < 3; i++) this.renderOnce!();
    const t: number[] = [];
    let info = { calls: 0, triangles: 0 };
    for (let i = 0; i < this.microN; i++) {
      const t0 = performance.now();
      info = this.renderOnce!();
      t.push(performance.now() - t0);
    }
    t.sort((a, b) => a - b);
    const lo = Math.floor(t.length * 0.2);
    const hi = Math.ceil(t.length * 0.8);
    this.ms = t.slice(lo, hi);
    this.cpu = this.ms.map(() => 0);
    this.calls = info.calls;
    this.live = { triangles: info.triangles, geometries: 0, textures: 0, programs: 0 };
    this.phase = 'record';
    this.next(now);
  }

  /** After render: collect this frame. */
  sample(now: number, info: THREE.WebGLInfo, cpuMs = 0, pixelRatio = 0): void {
    this.pr = pixelRatio;
    if (!this.active) return;
    const dt = this.lastNow ? now - this.lastNow : 0;
    this.lastNow = now;
    if (this.phase !== 'record') return;
    if (dt > 250 && this.hitchList.length < 8) this.hitchList.push({ at: Math.round((now - this.rec0) / 100) / 10, ms: Math.round(dt) });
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
    const fs = frameStats(this.ms); // M1a: the contract's numbers (the Godot bench computes the same)
    const live = this.live;
    const cs = [...this.cpu].sort((a, b) => a - b);
    const cpuMean = cs.length ? cs.reduce((a, b) => a + b, 0) / cs.length : 0;
    const share = fs.meanMs > 0 ? cpuMean / fs.meanMs : 0;
    const heap = (performance as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize;
    const point = {
      name: this.spots[this.spotIx]!.name,
      frames: fs.frames,
      calls: this.calls,
      triangles: live.triangles,
      geometries: live.geometries,
      textures: live.textures,
      programs: live.programs,
      meanMs: fs.meanMs,
      p95Ms: fs.p95Ms,
      p99Ms: fs.p99Ms,
      low1Fps: fs.low1Fps,
      worstMs: fs.worstMs,
      hitches: this.hitchList,
      slow33: fs.slow33,
      fpsFirst: fs.fpsFirst,
      fpsLast: fs.fpsLast,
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
    r.rows!.push(`| ${r.setup?.screen ?? ''} @${r.dpr}x | ${r.build} | ${this.cur.tier} | ${point.name} | ${r.setup?.secs ?? 0} | ${fs.meanFps} | ${point.low1Fps} | ${point.worstMs} | ${point.slow33} | ${point.fpsFirst}->${point.fpsLast} | ${point.calls} | ${point.triangles} | ${pr ? pr.glTexMB + pr.sceneTexMB : ''} | cpu ${point.cpuMs} ms (${point.bound}) px ${point.pixelRatio} |`);
    const ua = navigator.userAgent;
    const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'browser';
    r.matched!.push(
      matchedRow({
        device: `${r.setup?.screen ?? ''} @${r.dpr}x`,
        runtime: `web ${browser}`,
        backend: `WebGL2 · ${unmaskedRenderer(r.renderer)}`,
        build: r.build,
        quality: this.cur.tier,
        scene: point.name,
        secs: r.setup?.secs ?? 0,
        res: drawRes(),
        stats: fs,
        draws: point.calls,
        tris: point.triangles,
        texMB: pr ? Math.round((pr.glTexMB + pr.sceneTexMB) * 10) / 10 : '',
        memMB: point.jsHeapMB ?? '',
        thermal: 'n/a (web)',
        note: `cpu ${point.cpuMs} ms (${point.bound}) px ${point.pixelRatio}`,
      }),
    );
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
      this.spots = (this.golden && goldenSpots()) || pickSpots(this.game);
      if (this.only) this.spots = this.spots.filter((x) => this.only!.includes(x.name));
    }
    if (this.spotIx >= this.spots.length) {
      this.closeTier();
      this.tierIx++;
      this.spotIx = -1;
      if (this.tierIx >= this.plan.length) {
        this.phase = 'done';
        this.setOff?.([]);
        this.summarize();
        this.report.lite = (window as unknown as { __tfDynLite?: { t: number; on: boolean; ms: number }[] }).__tfDynLite ?? []; // stage-2 governor events (when, on/off, how long the switch itself took)
        this.report.done = true;
        this.active = false;
        this.show();
        console.log('TF_BENCH ' + JSON.stringify(this.report));
        return;
      }
      this.cur = this.newTier(this.plan[this.tierIx]!);
      this.setTier(this.plan[this.tierIx]!.tier);
      this.setOff?.(this.plan[this.tierIx]!.off);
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

  /** WD-1b: the FPS gain of switching each cost off, against the mean of the two baselines around it (heat drifts, so a single baseline lies). */
  private summarize(): void {
    const tiers = this.report.tiers;
    if (!tiers.some((t) => t.label && t.label !== t.tier && t.label !== 'warm-up')) return;
    const fps = (t: BenchTier) => (t.meanMs > 0 ? 1000 / t.meanMs : 0);
    const real = tiers.filter((t) => !t.warm);
    const per = new Map<string, number[]>();
    const perFps = new Map<string, number[]>();
    for (let i = 0; i < real.length; i++) {
      const t = real[i]!;
      if (t.label === 'baseline') continue;
      const bases = [real[i - 1], real[i + 1]].filter((x): x is BenchTier => !!x && x.label === 'baseline');
      const baseFps = bases.length ? bases.reduce((a, b) => a + fps(b), 0) / bases.length : 0;
      (per.get(t.label ?? '') ?? per.set(t.label ?? '', []).get(t.label ?? '')!).push(fps(t) - baseFps);
      (perFps.get(t.label ?? '') ?? perFps.set(t.label ?? '', []).get(t.label ?? '')!).push(baseFps);
    }
    const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0;
    const out: NonNullable<BenchReport['ab']> = [...per.entries()].map(([label, gains]) => {
      const baseFps = med(perFps.get(label) ?? [0]);
      const gain = med(gains);
      return { label, fps: Math.round(baseFps + gain), baseFps: Math.round(baseFps), gain: Math.round(gain * 10) / 10, low1: gains.length };
    });
    this.report.ab = out;
    const best = [...out].sort((a, b) => b.gain - a.gain)[0];
    const bs = real.filter((t) => t.label === 'baseline').map((t) => fps(t));
    const noise = bs.length ? Math.round(((Math.max(...bs) - Math.min(...bs)) / (bs.reduce((a, b) => a + b, 0) / bs.length)) * 100) : 0;
    const drift = bs.map((x) => Math.round(x));
    this.report.verdict = best
      ? `BIGGEST WIN: switching off ${best.label} = +${best.gain} FPS (${best.baseFps} -> ${best.fps}), median of ${best.low1} runs. Baseline spread ${noise} %: ${drift.slice(0, 12).join(' / ')}${drift.length > 12 ? ' ...' : ''}.`
      : 'no result';
    const rows = this.report.rows ?? [];
    this.report.rows = [`AUTO A/B: ${this.report.verdict}`, ...out.map((o) => `| ${o.label} | base ${o.baseFps} | off ${o.fps} | gain ${o.gain >= 0 ? '+' : ''}${o.gain} FPS (${o.baseFps ? Math.round((o.gain / o.baseFps) * 100) : 0} %) | runs ${o.low1} |`), '', ...rows];
  }

  private show(): void {
    const r = this.report;
    const lines = [`BENCH ${r.done ? 'done' : 'running'} · ${r.renderer} · ${r.viewport} @${r.dpr}x`];
    for (const t of r.tiers) {
      lines.push(`${t.tier}: mean ${t.meanMs} ms · p95 ${t.p95Ms} ms · calls ≤${t.maxCalls} · tris ≤${t.maxTriangles}`);
    }
    if (r.done) {
      lines.push('', ...(r.rows ?? []), '', MATCHED_HEADER, ...(r.matched ?? []));
    }
    this.out.textContent = lines.join('\n');
    if (r.done && !document.getElementById('benchCopy')) this.addButtons();
  }

  /** WD-1: after the run: one tap copies the whole report (JSON + table rows) or shares it (the iPhone share sheet). */
  private addButtons(): void {
    const text = () => `${(this.report.rows ?? []).join('\n')}\n\n${MATCHED_HEADER}\n${(this.report.matched ?? []).join('\n')}\n\n${JSON.stringify(this.report)}`;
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
    // ==== PERF-AUTO-1 ==== one tap (or `&send=1`: no tap) sends the report to the QA inbox and shows its code
    const send = mk('benchSend', 'Send', () => void doSend());
    send.style.left = '324px';
    const doSend = async () => { send.textContent = 'Sending…'; send.textContent = await sendBench(this.report, MATCHED_HEADER, JSON.stringify(this.report)); };
    if (benchAutoSend()) void doSend();
  }
}

/**
 * LIVEOPS GFX-SHADOW-KEEP. Keep the sun shadows on the iPhone.
 *
 * The draw governor (render/quality.ts DrawGovernor) runs whenever there is no composer, and on a phone (mobileUa)
 * there never is one. It switches ALL shadows off once a frame stays above 146 draw calls for 600 ms. On High the home
 * camp is ~150 calls with ~55 of them in the shadow pass, so measured on the iPhone path (?gpu=1 + iPhone UA) every
 * shadow vanished about 8 s after arriving and stayed off: the trees, the tent and the family stood on flat, unshadowed
 * ground. Switching shadows off also recompiles every material (a hitch).
 *
 * This runs one step earlier, before the governor. When the frame is over the cap, it takes `castShadow` away from the
 * casters nobody misses, one level at a time:
 *   1: resource nodes, rocks, ground cover, small props, NPCs and animals beyond 30 m
 *   2: + NPCs and animals beyond 15 m, buildings beyond 40 m
 *   3: only the family, trees, the tent and buildings within 25 m keep a shadow
 * `castShadow` needs no shader recompile, so there is no hitch. A level is given back only when the calls it saved fit
 * under the cap again, so it does not flicker.
 * At the camp on High the main pass alone is ~140 calls, so even level 3 (~25 shadow calls) cannot get under the cap.
 * There, the frame time decides, as AutoQuality does: while the device draws the frame in ≤ 18 ms on average, the
 * governor is shown the cap instead of the real count, and the shadows stay. On a slow device it acts as before.
 * `?shadowkeep=0` = the old behaviour; `?shadowkeep=hold` fakes fast frames (SwiftShader shots only).
 *
 * The model (category, keep rule, level controller) is pure and root-tested; `applyShadowKeep` does the scene walk.
 */

export const SHADOW_CAP = 146; // the DrawGovernor's threshold
/** mean frame time at or under which shadows are held on past the cap (18 ms ≈ 55 fps) */
export const FAST_MS = 18;
export type ShadowCat = 'family' | 'tree' | 'tent' | 'build' | 'npc' | 'animal' | 'node' | 'rock' | 'cover' | 'prop';

/** Category of a mesh from the names on its parent chain (mesh first) and whether a villager / animal rig holds it. */
export function shadowCategory(names: readonly string[], rig: 'npc' | 'animal' | null): ShadowCat {
  const all = names.join(' ');
  if (/(^|\s)char-|hero-body/.test(all)) return 'family';
  if (/resource-nodes/.test(all)) return 'node';
  if (/glb-rocks|(^|\s)rocks?(\s|$)/.test(all)) return 'rock';
  if (/undergrowth|reeds|grass|habitat/.test(all)) return 'cover';
  if (/camp-tent|(^|\s)tent-/.test(all)) return 'tent';
  if (rig === 'npc' || /(^|\s)npc-|trav:/.test(all)) return 'npc';
  if (rig === 'animal') return 'animal';
  if (/(^|\s)trees(\s|$)|(^|\s)tree-|forest/.test(all)) return 'tree';
  if (/(^|\s)build|glb-building|buildings?(\s|$)/.test(all)) return 'build';
  return 'prop';
}

/** Does a caster of `cat` at `dist` metres from the camera keep its shadow at `level`? */
export function keepsShadow(cat: ShadowCat, dist: number, level: number): boolean {
  if (level <= 0) return true;
  switch (cat) {
    case 'family':
    case 'tree':
    case 'tent':
      return true;
    case 'build':
      return level < 2 || dist <= (level >= 3 ? 25 : 40);
    case 'npc':
    case 'animal':
      return level < 3 && dist <= (level >= 2 ? 15 : 30);
    case 'node':
    case 'rock':
    case 'cover':
    case 'prop':
      return false;
  }
}

/**
 * When to step. Up: the frame has stayed over the cap for `upMs`, which is shorter than the governor's 600 ms.
 * Down: the calls that level saved fit under the cap again with a margin, and have done so for `downMs`.
 */
export class ShadowKeepLevel {
  level = 0;
  private overSince: number | null = null;
  private underSince: number | null = null;
  /** calls saved by each level (measured on the frame after the step) */
  private saved: number[] = [0, 0, 0, 0];
  private pending: { level: number; before: number; at: number } | null = null;
  /** mean frame time (EMA over ~1 s) and how long it has been fed */
  private emaMs = 0;
  private fedMs = 0;
  private readonly upMs: number;
  private readonly downMs: number;
  readonly max: number;
  constructor(upMs = 150, downMs = 4000, max = 3) {
    this.upMs = upMs;
    this.downMs = downMs;
    this.max = max;
  }

  /** Feed one frame's time (ms between frames, capped so a hidden tab does not count). */
  frameTime(ms: number, seenMs = ms): void {
    const m = Math.min(100, Math.max(0, seenMs));
    const w = Math.max(0, ms);
    this.emaMs = this.fedMs === 0 ? m : this.emaMs + (m - this.emaMs) * Math.min(1, w / 1000);
    this.fedMs += w; // real time observed (uncapped): ≥ 1 s before a hold is trusted
  }

  /** Every trim level is used, the frame is still over the cap, and the device draws it fast (≥ ~55 fps for over a
   *  second): the shadows are worth their calls here, so the governor is told the frame sits at the cap. */
  holds(calls: number, shadowsOn: boolean, fast = FAST_MS): boolean {
    return shadowsOn && this.level >= this.max && calls > SHADOW_CAP && this.fedMs >= 1000 && this.emaMs <= fast;
  }

  get frameMs(): number {
    return this.emaMs;
  }

  /** Feed the frame's draw calls; returns true when the level changed. */
  update(now: number, calls: number, shadowsOn: boolean, jump = false): boolean {
    if (this.pending && now - this.pending.at >= 50) {
      this.saved[this.pending.level] = Math.max(0, this.pending.before - calls);
      this.pending = null;
    }
    if (!shadowsOn) {
      this.overSince = this.underSince = null;
      return false;
    }
    if (calls > SHADOW_CAP - 4 && this.level < this.max) {
      this.underSince = null;
      if (this.overSince === null) this.overSince = now;
      if (jump || now - this.overSince >= this.upMs) {
        this.level = jump ? this.max : this.level + 1;
        this.pending = { level: this.level, before: calls, at: now };
        this.overSince = now;
        return true;
      }
      return false;
    }
    this.overSince = null;
    if (this.level > 0 && calls + this.saved[this.level]! < SHADOW_CAP - 8) {
      if (this.underSince === null) this.underSince = now;
      if (now - this.underSince >= this.downMs) {
        this.level--;
        this.underSince = null;
        return true;
      }
    } else this.underSince = null;
    return false;
  }
}

type Obj = {
  name: string;
  parent: Obj | null;
  castShadow: boolean;
  userData: Record<string, unknown>;
  isMesh?: boolean;
  isInstancedMesh?: boolean;
  matrixWorld?: { elements: ArrayLike<number> };
  traverse(cb: (o: Obj) => void): void;
};

const original = new WeakMap<object, boolean>();
const catOf = new WeakMap<object, ShadowCat>();

function categorize(o: Obj): ShadowCat {
  let c = catOf.get(o);
  if (c) return c;
  const names: string[] = [];
  let rig: 'npc' | 'animal' | null = null;
  for (let p: Obj | null = o; p; p = p.parent) {
    if (p.name) names.push(p.name);
    if (!rig && p.userData?.poser) rig = 'npc';
    else if (!rig && p.userData?.motionParts) rig = 'animal';
  }
  c = shadowCategory(names, rig);
  catOf.set(o, c);
  return c;
}

/** Set castShadow on every shadow caster of `root` for `level`, near to `cam`. Returns how many casters are off. */
export function applyShadowKeep(root: Obj, cam: { x: number; y: number; z: number }, level: number): number {
  let off = 0;
  root.traverse((o) => {
    if (!o.isMesh) return;
    let orig = original.get(o);
    if (orig === undefined) {
      if (!o.castShadow) return; // never a caster: leave it alone (and don't remember it, so a later caster is seen)
      orig = true;
      original.set(o, orig);
    }
    let keep = true;
    if (level > 0) {
      const cat = categorize(o);
      let dist = 0;
      const e = o.matrixWorld?.elements;
      if (!o.isInstancedMesh && e && (cat === 'npc' || cat === 'animal' || cat === 'build')) dist = Math.hypot(e[12]! - cam.x, e[13]! - cam.y, e[14]! - cam.z); // world position, last frame's matrices
      keep = keepsShadow(cat, dist, level);
    }
    o.castShadow = keep;
    if (!keep) off++;
  });
  return off;
}

export const shadowKeepOff = (): boolean => {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('shadowkeep') === '0';
  } catch {
    return false;
  }
};

/** What main.ts calls once per frame, before the DrawGovernor. Re-applies every second so new spawns and moved casters follow. */
export function createShadowKeep() {
  const ctl = new ShadowKeepLevel();
  let lastApply = 0;
  let broken = false;
  const stats = { level: 0, off: 0, applies: 0, held: false, frameMs: 0 };
  const forceFast = typeof location !== 'undefined' && /[?&]shadowkeep=hold\b/.test(location.search); // shots on SwiftShader only
  if (typeof window !== 'undefined') (window as unknown as { __tfShadowKeep?: unknown }).__tfShadowKeep = stats;
  return {
    stats,
    /** Returns the draw calls the DrawGovernor should see: the real count, or the cap while the shadows are held. */
    frame(now: number, rawMs: number, calls: number, shadowsOn: boolean, scene: Obj, camPos: { x: number; y: number; z: number }): number {
      if (broken || shadowKeepOff()) return calls;
      try {
        ctl.frameTime(rawMs, forceFast ? 1 : rawMs);
        const held = ctl.holds(calls, shadowsOn);
        stats.held = held;
        stats.frameMs = Math.round(ctl.frameMs * 10) / 10;
        const out = held ? SHADOW_CAP : calls;
        const changed = ctl.update(now, calls, shadowsOn, forceFast);
        if (!changed && ((ctl.level === 0 && stats.off === 0) || now - lastApply < 1000)) return out;
        lastApply = now;
        stats.level = ctl.level;
        stats.off = applyShadowKeep(scene, camPos, ctl.level);
        stats.applies++;
        return out;
      } catch (e) {
        broken = true; // never take the game loop down: switch off and leave the governor as it was
        console.warn('shadow-keep off:', String(e));
        return calls;
      }
    },
  };
}

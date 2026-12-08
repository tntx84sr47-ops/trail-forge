/**
 * C-B2a — what the player sees of a shot (pure math, no three.js: root tests import it).
 *
 * Before this, nothing was drawn between Fire and the hit (only a puff at the hand). Now:
 * - every projectile in `state.projectiles` is drawn along its flight (dart, arrow, bolt, stone, net), nose along the
 *   velocity;
 * - darts / arrows / bolts that end in a tree trunk (rules `fx stick`, ballistics.ts trunkHit) or in the ground stay
 *   stuck there for STUCK_SEC at their flight angle, then fade; nothing ever sticks in a creature in Family / Classic
 *   (a calmed animal walks off clean);
 * - C-B2c, Hardcore only (adults): a shaft that hits a creature, an animal or a boss sticks in its body for BODY_SEC,
 *   moves with it (kept in the creature's own frame) and drops off when it is gone; never in a person;
 * - S-eb13f78: "drops off" is a real fall: after BODY_SEC (or when the creature is gone) the shaft lands nose-down on the
 *   ground under where it was, lies there like a ground shaft, and `drops` lists it for one frame so the renderer plays
 *   a small existing thud (switching Hardcore off still removes body shafts at once, silently);
 * - S-ee7c519: a boss that enters a new phase shakes off every shaft in it at once — they fly SHAKE_FLING m outward
 *   from its body and land nose-down (the same fall and thud as above);
 * - cosmetic only: never fed back into the rules.
 * C-B2b: a shot is drawn on its exact arc (shared ballistics `flight`) from its last sample, so it flies smoothly between
 * samples: local ticks come at 20 Hz against 60 fps, room frames at 4 Hz (a 20 m/s dart used to jump 5 m per frame on
 * a guest's phone).
 */
import { ballisticOf, flight } from '../../../shared/combat/ballistics.ts';
export type ShotKind = 'dart' | 'arrow' | 'bolt' | 'stone' | 'net';

export interface ShotLike {
  id: string;
  kind: 'dart' | 'net';
  sling?: 1;
  tool?: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export interface ShotPose {
  id: string;
  kind: ShotKind;
  x: number;
  y: number;
  z: number;
  /** Heading (atan2(vx, vz)) and climb (radians, + up) of the nose. */
  yaw: number;
  pitch: number;
  /** Seconds in flight (nets spin with it). */
  t: number;
}

export interface Stuck {
  kind: ShotKind;
  /** The nose tip, SINK inside the bark / ground; the shaft runs back from it along (yaw, pitch). */
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  /** Seconds since it stuck; it fades out over the last FADE_SEC. */
  age: number;
  where: 'tree' | 'ground' | 'body';
  /** C-B2c, where = 'body': the creature, and the nose tip / heading in its own frame (forward, right, up; yaw off). */
  uid?: string;
  lf?: number;
  lr?: number;
  ly?: number;
  lyaw?: number;
  /** S-ee7c519: shaken off this frame (falls outward instead of straight down). */
  shake?: 1;
}

/** C-B2c: the creature a shot hit (for a shaft to stick in, Hardcore only). `r` body radius, `h` body height (m). */
export interface Creature {
  uid: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  r: number;
  h: number;
}
/** Seconds a shaft stays in a creature's body before it drops off (shorter than in wood). */
export const BODY_SEC = 5;
/** S-ee7c519: how far (m) a shaken-off shaft lands outward from where it stuck. */
export const SHAKE_FLING = 0.9;

export const STUCK_SEC = 8;
export const FADE_SEC = 1.5;
export const MAX_STUCK = 24;
/** How deep a shaft sinks into the ground / bark (m). */
export const SINK = 0.06;
const STICKS: ReadonlySet<ShotKind> = new Set(['dart', 'arrow', 'bolt']);

export function shotKind(p: Pick<ShotLike, 'kind' | 'sling' | 'tool'>): ShotKind {
  if (p.sling) return 'stone';
  if (p.kind === 'net') return 'net';
  if (p.tool === 'bow') return 'arrow';
  if (p.tool === 'crossbow') return 'bolt';
  return 'dart';
}

/** Shaft length (m) per kind, for the renderer and the "sunk" offset. */
export const SHAFT: Readonly<Record<ShotKind, number>> = { dart: 0.32, arrow: 0.75, bolt: 0.42, stone: 0, net: 0 };

interface Last {
  kind: ShotKind;
  /** Drawn pose (extrapolated). */
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  t: number;
  /** Last sample as received and seconds since it changed. */
  s: { x: number; y: number; z: number; vx: number; vy: number; vz: number };
  age: number;
  tool?: string;
}

/** Never draw a shot further than this past its last sample (a lost frame must not fly it off on its own). */
export const EXTRAPOLATE_MAX = 0.35;

/** A shaft that hit (x, y, z) flying along (yaw, pitch): its nose sinks SINK further in. */
function sunk(kind: ShotKind, x: number, y: number, z: number, yaw: number, pitch: number, where: Stuck['where']): Stuck {
  const c = Math.cos(pitch);
  return { kind, x: x + Math.sin(yaw) * c * SINK, y: y + Math.sin(pitch) * SINK, z: z + Math.cos(yaw) * c * SINK, yaw, pitch, age: 0, where };
}

/**
 * C-B2c: a shaft last drawn at `l` hit creature `c`: its nose goes onto the body (radius r·0.85 from the centre, toward
 * where the shot came in, height kept within the body), SINK deep, and is stored in the creature's frame.
 */
function inBody(kind: ShotKind, l: { x: number; y: number; z: number; yaw: number; pitch: number }, c: Creature): Stuck {
  let dx = l.x - c.x;
  let dz = l.z - c.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-3) {
    // came in dead centre: put it on the side facing the shooter (against the flight)
    dx = -Math.sin(l.yaw);
    dz = -Math.cos(l.yaw);
  } else {
    dx /= d;
    dz /= d;
  }
  const rr = c.r * 0.85 - SINK;
  const wx = dx * rr;
  const wz = dz * rr;
  const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw);
  const ly = Math.max(c.h * 0.3, Math.min(c.h * 0.85, l.y - c.y));
  return {
    kind, x: c.x + wx, y: c.y + ly, z: c.z + wz, yaw: l.yaw, pitch: l.pitch, age: 0, where: 'body', uid: c.uid,
    lf: wx * sn + wz * cs, lr: wx * cs - wz * sn, ly, lyaw: l.yaw - c.yaw,
  };
}

/** For tests / e2e (`__tfB1.shots`): shots seen in flight and shafts left stuck, by place. */
export const shotStats = { flying: 0, flown: 0, tree: 0, ground: 0, body: 0, fell: 0, thuds: 0, shaken: 0, shrugs: 0, drawn: 0, last: null as null | { x: number; y: number; z: number; where: string } };

/** S-6d679bd: creatures that just shook shafts off, for the body shrug (boss-render drains it every frame). */
export const shakeQueue: string[] = [];

export class ShotModel {
  readonly flying: ShotPose[] = [];
  readonly stuck: Stuck[] = [];
  /** S-eb13f78: shafts that fell off a body this frame (where they landed), for the thud. */
  readonly drops: { x: number; y: number; z: number }[] = [];
  private readonly last = new Map<string, Last>();
  private readonly seen = new Set<string>();
  /** Trunk hits from the rules this frame (fx stick), matched to the shot that vanished there. */
  private pending: { x: number; y: number; z: number; ttl: number }[] = [];
  /** S-ee7c519: last seen mode per boss, to catch the step into a new phase. */
  private readonly bossMode = new Map<string, string>();

  /** S-ee7c519: every shaft in creature `uid` falls off on the next update, flung outward. Returns how many. */
  shakeOff(uid: string): number {
    let n = 0;
    for (const s of this.stuck) if (s.where === 'body' && s.uid === uid && !s.shake) (s.shake = 1), n++;
    shotStats.shaken += n;
    if (n > 0) shakeQueue.push(uid); // S-6d679bd: the boss body shrugs (boss-render drains it)
    return n;
  }

  /** S-ee7c519: once per frame with the bosses; a boss that steps into `phase` shakes off its shafts. */
  watchBosses(bosses: readonly { uid: string; mode: string }[]): void {
    const seen = new Set<string>();
    for (const b of bosses) {
      seen.add(b.uid);
      const was = this.bossMode.get(b.uid);
      if (b.mode === 'phase' && was !== undefined && was !== 'phase') this.shakeOff(b.uid);
      this.bossMode.set(b.uid, b.mode);
    }
    for (const uid of this.bossMode.keys()) if (!seen.has(uid)) this.bossMode.delete(uid);
  }

  /** Rules event `fx stick` (a shaft hit a tree trunk at x, y, z). */
  stickAt(x: number, y: number, z: number): void {
    this.pending.push({ x, y, z, ttl: 0.5 });
  }

  /**
   * Once per frame with the live projectiles. `creatureNear(x, z)`: a creature or animal within reach of that spot
   * (the shot hit it), as true or as the Creature itself. `wind`: state.wind (the arc between samples bends like the
   * rules' one). C-B2c: `bodies` (Hardcore) lets a shaft stick in the Creature it hit; `bodyAt(uid)` is where that
   * creature is now (null = gone: the shaft drops).
   */
  update(
    shots: readonly ShotLike[],
    dt: number,
    heightAt: (x: number, z: number) => number,
    creatureNear: (x: number, z: number) => boolean | Creature | null,
    wind = 0,
    bodies = false,
    bodyAt: (uid: string) => Creature | null = () => null,
  ): void {
    this.flying.length = 0;
    this.seen.clear();
    for (const p of shots) {
      const kind = shotKind(p);
      let l = this.last.get(p.id);
      if (!l) {
        l = { kind, x: p.x, y: p.y, z: p.z, yaw: 0, pitch: 0, t: 0, s: { x: p.x, y: p.y, z: p.z, vx: p.vx, vy: p.vy, vz: p.vz }, age: 0, tool: p.tool };
        this.last.set(p.id, l);
        shotStats.flown++;
      } else {
        l.t += dt;
        const s = l.s;
        if (s.x !== p.x || s.y !== p.y || s.z !== p.z) {
          Object.assign(s, { x: p.x, y: p.y, z: p.z, vx: p.vx, vy: p.vy, vz: p.vz });
          l.age = 0;
        } else l.age = Math.min(EXTRAPOLATE_MAX, l.age + dt);
      }
      const b = l.age > 0 ? flight(l.s, ballisticOf(l.tool), wind, l.age) : l.s;
      const g = heightAt(b.x, b.z);
      l.x = b.x;
      l.y = Math.max(b.y, g);
      l.z = b.z;
      l.yaw = Math.atan2(b.vx, b.vz);
      l.pitch = Math.atan2(b.vy, Math.hypot(b.vx, b.vz));
      this.flying.push({ id: p.id, kind, x: l.x, y: l.y, z: l.z, yaw: l.yaw, pitch: l.pitch, t: l.t });
      this.seen.add(p.id);
    }
    shotStats.flying = this.flying.length;
    for (const [id, l] of this.last) {
      if (this.seen.has(id)) continue;
      this.last.delete(id);
      if (!STICKS.has(l.kind)) continue;
      // a trunk hit reported by the rules near where this shot was last drawn (it moves ≤ ~2 m per tick)
      const k = this.pending.findIndex((e) => Math.hypot(e.x - l.x, e.z - l.z) < 2.5);
      if (k >= 0) {
        const e = this.pending.splice(k, 1)[0]!;
        this.add(sunk(l.kind, e.x, e.y, e.z, l.yaw, l.pitch, 'tree'));
        continue;
      }
      const g = heightAt(l.x, l.z);
      const hit = creatureNear(l.x, l.z);
      if (hit && bodies && typeof hit === 'object') {
        this.add(inBody(l.kind, l, hit));
        continue;
      }
      if (l.y - g > 0.9 || hit) continue; // ran out of flight in the air, or hit a creature
      const pitch = Math.min(l.pitch, -0.35); // shafts land nose-down
      this.add(sunk(l.kind, l.x, g, l.z, l.yaw, pitch, 'ground'));
    }
    for (const e of this.pending) e.ttl -= dt;
    this.pending = this.pending.filter((e) => e.ttl > 0);
    for (const s of this.stuck) s.age += dt;
    // C-B2c: shafts in a body follow it; they drop off after BODY_SEC, when it is gone, or once Hardcore is off
    this.drops.length = 0;
    for (let i = this.stuck.length - 1; i >= 0; i--) {
      const s = this.stuck[i]!;
      if (s.where !== 'body') continue;
      if (!bodies) {
        this.stuck.splice(i, 1); // Hardcore switched off: gone at once, no sound
        continue;
      }
      const c = s.age < BODY_SEC && !s.shake ? bodyAt(s.uid!) : null;
      if (!c) {
        if (s.shake) {
          // S-ee7c519: flung outward from the body's centre (straight down if the body is gone)
          const b = bodyAt(s.uid!);
          const dx = b ? s.x - b.x : 0, dz = b ? s.z - b.z : 0;
          const d = Math.hypot(dx, dz);
          if (d > 1e-3) (s.x += (dx / d) * SHAKE_FLING), (s.z += (dz / d) * SHAKE_FLING);
          delete s.shake;
        }
        // S-eb13f78: it falls where it was, nose-down, and keeps its age (so it lies STUCK_SEC − age more, then fades)
        const g = heightAt(s.x, s.z);
        const pitch = Math.min(s.pitch, -0.35);
        Object.assign(s, sunk(s.kind, s.x, g, s.z, s.yaw, pitch, 'ground'), { age: s.age });
        delete s.uid;
        this.drops.push({ x: s.x, y: g, z: s.z });
        shotStats.fell++;
        continue;
      }
      const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw);
      s.x = c.x + s.lf! * sn + s.lr! * cs;
      s.z = c.z + s.lf! * cs - s.lr! * sn;
      s.y = c.y + s.ly!;
      s.yaw = c.yaw + s.lyaw!;
    }
    while (this.stuck.length && this.stuck[0]!.age > STUCK_SEC) this.stuck.shift();
  }

  /** 1 → 0 over the last FADE_SEC of a stuck shaft (a body shaft stays whole: it falls off instead, S-eb13f78). */
  static fade(s: Stuck): number {
    if (s.where === 'body') return 1;
    return Math.max(0, Math.min(1, (STUCK_SEC - s.age) / FADE_SEC));
  }

  private add(s: Stuck): void {
    shotStats[s.where]++;
    shotStats.last = { x: s.x, y: s.y, z: s.z, where: s.where };
    this.stuck.push(s);
    if (this.stuck.length > MAX_STUCK) this.stuck.shift();
  }
}

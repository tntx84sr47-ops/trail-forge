/**
 * C-B2a — what the player sees of a shot (pure math, no three.js: root tests import it).
 *
 * Before this, nothing was drawn between Fire and the hit (only a puff at the hand). Now:
 * - every projectile in `state.projectiles` is drawn along its flight (dart, arrow, bolt, stone, net), nose along the
 *   velocity;
 * - darts / arrows / bolts that end in a tree trunk (rules `fx stick`, ballistics.ts trunkHit) or in the ground stay
 *   stuck there for STUCK_SEC at their flight angle, then fade; nothing ever sticks in a creature (Family stays gentle:
 *   a calmed animal walks off clean);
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
  where: 'tree' | 'ground';
}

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

/** For tests / e2e (`__tfB1.shots`): shots seen in flight and shafts left stuck, by place. */
export const shotStats = { flying: 0, flown: 0, tree: 0, ground: 0, drawn: 0, last: null as null | { x: number; y: number; z: number; where: string } };

export class ShotModel {
  readonly flying: ShotPose[] = [];
  readonly stuck: Stuck[] = [];
  private readonly last = new Map<string, Last>();
  private readonly seen = new Set<string>();
  /** Trunk hits from the rules this frame (fx stick), matched to the shot that vanished there. */
  private pending: { x: number; y: number; z: number; ttl: number }[] = [];

  /** Rules event `fx stick` (a shaft hit a tree trunk at x, y, z). */
  stickAt(x: number, y: number, z: number): void {
    this.pending.push({ x, y, z, ttl: 0.5 });
  }

  /**
   * Once per frame with the live projectiles. `creatureNear(x, z)`: a creature or animal within reach of that spot
   * (the shot hit it: nothing sticks). `wind`: state.wind (the arc between samples bends like the rules' one).
   */
  update(shots: readonly ShotLike[], dt: number, heightAt: (x: number, z: number) => number, creatureNear: (x: number, z: number) => boolean, wind = 0): void {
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
      if (l.y - g > 0.9 || creatureNear(l.x, l.z)) continue; // ran out of flight in the air, or hit a creature
      const pitch = Math.min(l.pitch, -0.35); // shafts land nose-down
      this.add(sunk(l.kind, l.x, g, l.z, l.yaw, pitch, 'ground'));
    }
    for (const e of this.pending) e.ttl -= dt;
    this.pending = this.pending.filter((e) => e.ttl > 0);
    for (const s of this.stuck) s.age += dt;
    while (this.stuck.length && this.stuck[0]!.age > STUCK_SEC) this.stuck.shift();
  }

  /** 1 → 0 over the last FADE_SEC of a stuck shaft. */
  static fade(s: Stuck): number {
    return Math.max(0, Math.min(1, (STUCK_SEC - s.age) / FADE_SEC));
  }

  private add(s: Stuck): void {
    shotStats[s.where]++;
    shotStats.last = { x: s.x, y: s.y, z: s.z, where: s.where };
    this.stuck.push(s);
    if (this.stuck.length > MAX_STUCK) this.stuck.shift();
  }
}

/**
 * COMBAT RANGED-1 R1 — the sling spins (docs/combat/RANGED-1.md §2, §3, §5). Pure + deterministic (audit A).
 *
 * Hold Fire = the stone spins (the `aim` clock of ranged.ts), release = the stone flies. What the release gives:
 * - charge p from the spin time: 0 at 0.4 s, 1 at 1.4 s (before 0.4 s the gate refuses: nothing is spent);
 * - launch speed and spread from p and the member's mastery m of the sling (low m = slow stone, wide cone);
 * - a perfect window once per cord loop after 0.9 s of spin: faster, half the spread;
 * - moving while throwing widens the cone, never blocks it (+35 % Family / Classic, +60 % Hardcore at aiming speed).
 * Mastery m = 0.75 · practice + 0.25 · skill rank (R4, ITEMS; 0 until it exists); practice = points / (points + 40),
 * +1 per stone that lands on a creature, +0.25 per stone thrown. Kept in state.combat (saved, old saves = 0).
 * The cone is sampled from a seeded random (mulberry32 over the world seed and the shot number), so the server, the
 * client prediction and a replay agree.
 */
import rangedJson from '../../data/ranged.json';
import type { GameEvent, GameState } from '../types.ts';
import { ensureCombat } from './mobs.ts';
import { gentle } from './rules.ts';
import { rangedHeld } from './ranged.ts';
import { rangedRank } from '../skills.ts';
import { heldGradeMul } from './gear-grade.ts'; // ITEMS R-I2 (COMBAT asked ITEMS to pass the marksman rank, #287)

export const SLING = rangedJson.charge.sling;
export const MOVE = rangedJson.charge.move;
export const MASTERY = rangedJson.charge.mastery;
/** RANGED-1 R5: how close (m, horizontal) a new stone or arrow must pass a creature's centre to hit it. The old 1.6 m
 *  reach (kept for legacy stones without `pw`) made every shot hit, so the cone and mastery did not matter. */
export const SHOT_R: number = rangedJson.charge.hitRadius;
/** Vertical reach (m) around a creature's chest for new stones and arrows (other shots: 2.2). */
export const SHOT_H: number = rangedJson.charge.hitHeight;
/** Fear an arrow gives an animal it hits (same as a stone: it runs away). */
export const STONE_FEAR_ARROW = 3;

type Practice = Record<string, Record<string, number>>;
const practiceTable = (state: GameState): Practice => {
  const c = ensureCombat(state) as ReturnType<typeof ensureCombat> & { practice?: Practice };
  return (c.practice ??= {});
};

/** Practice points of a member with a tool (0 for old saves). */
export function practiceOf(state: GameState, pid: string, tool: string): number {
  return practiceTable(state)[pid]?.[tool] ?? 0;
}

export function addPractice(state: GameState, pid: string, tool: string, pts: number): void {
  const t = practiceTable(state);
  const row = (t[pid] ??= {});
  row[tool] = (row[tool] ?? 0) + pts;
}

/** Mastery m ∈ [0, 1] of a tool. `rank` = the ITEMS marksman rank 0..5 (R4, shared/skills.ts rangedRank; ITEMS R-I2). */
export function masteryOf(state: GameState, pid: string, tool: string, rank = rangedRank(state, pid, tool)): number {
  const p = practiceOf(state, pid, tool);
  const practice = p / (p + MASTERY.k);
  return Math.min(1, MASTERY.practiceShare * practice + (1 - MASTERY.practiceShare) * (Math.max(0, Math.min(5, rank)) / 5));
}

/** Spin charge p ∈ [0, 1] after `t` seconds of spin (negative t = not spinning = 0). */
export function spinCharge(t: number): number {
  return Math.max(0, Math.min(1, (t - SLING.min) / (SLING.full - SLING.min)));
}

/** Width (s) of the perfect window for mastery m. */
export const perfectWidth = (m: number): number => SLING.w0 + SLING.wm * m;

/** Is a release after `t` s of spin inside a perfect window? (the stone at the front of the loop, once per loop after 0.9 s) */
export function inPerfect(t: number, m: number): boolean {
  if (t < SLING.perfectFrom) return false;
  const phase = (t - SLING.perfectFrom) % SLING.loop;
  return phase < perfectWidth(m);
}

/** Spread multiplier for moving at ground speed v (m/s): 1 standing, up to 1 + pen at aiming speed or faster. */
export function moveSpread(state: GameState, v: number): number {
  const pen = !gentle(state) ? MOVE.hardcore : state.familyMode ? MOVE.family : MOVE.classic;
  return 1 + pen * Math.max(0, Math.min(1, v / MOVE.vAim));
}

export interface SlingRelease {
  /** Spin charge 0..1. */
  p: number;
  m: number;
  perfect: boolean;
  /** Launch speed (m/s). */
  speed: number;
  /** Half-cone of the spread (degrees), movement included. */
  spread: number;
  /** Multiplier of the calm / damage of the hit (table value = HIT_AMOUNT.sling × mul). */
  mul: number;
}

/** What a release after `t` s of spin gives this member, moving at ground speed v. */
export function slingRelease(state: GameState, pid: string, t: number, v = 0): SlingRelease {
  const m = masteryOf(state, pid, 'sling');
  const p = spinCharge(t);
  const perfect = inPerfect(t, m);
  const speed = (SLING.v0 + SLING.dv * p * (0.6 + 0.4 * m)) * (perfect ? SLING.perfSpeed : 1);
  const spread = (SLING.spread0 - SLING.spreadDrop * m) * (perfect ? SLING.perfSpread : 1) * moveSpread(state, v);
  const mul = (0.6 + 0.4 * p) * (0.7 + 0.6 * m) * (state.familyMode ? SLING.familyCalm : 1);
  return { p, m, perfect, speed, spread, mul };
}

/** mulberry32 over a 32-bit seed: deterministic [0, 1) stream. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seed of shot number n in a world (FNV-1a mix of the world seed and n). */
export function shotSeed(worldSeed: number, n: number): number {
  let h = 0x811c9dc5 ^ (worldSeed >>> 0);
  h = Math.imul(h ^ (n >>> 0), 0x01000193);
  h = Math.imul(h ^ (n >>> 16), 0x01000193);
  return h >>> 0;
}

/**
 * Rotate a launch velocity by a random angle inside the cone: the angle off the aim line is Gaussian with σ = half / 2
 * (capped at 2 σ = the half-cone), around the aim line in a uniform direction. Keeps the speed.
 */
export function spreadVelocity(v: { x: number; y: number; z: number }, halfDeg: number, rnd: () => number): { x: number; y: number; z: number } {
  const sp = Math.hypot(v.x, v.y, v.z);
  if (sp < 1e-9 || halfDeg <= 0) return { ...v };
  const sigma = ((halfDeg / 2) * Math.PI) / 180;
  // Box–Muller: radial Gaussian magnitude
  const u1 = Math.max(1e-12, rnd());
  const u2 = rnd();
  const off = Math.min(2 * sigma, sigma * Math.sqrt(-2 * Math.log(u1)));
  const around = 2 * Math.PI * u2;
  // orthonormal basis around the aim direction d
  const d = { x: v.x / sp, y: v.y / sp, z: v.z / sp };
  const up = Math.abs(d.y) < 0.95 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  let a = { x: up.y * d.z - up.z * d.y, y: up.z * d.x - up.x * d.z, z: up.x * d.y - up.y * d.x };
  const al = Math.hypot(a.x, a.y, a.z);
  a = { x: a.x / al, y: a.y / al, z: a.z / al };
  const b = { x: d.y * a.z - d.z * a.y, y: d.z * a.x - d.x * a.z, z: d.x * a.y - d.y * a.x };
  const c = Math.cos(off);
  const s = Math.sin(off);
  const ca = Math.cos(around) * s;
  const sa = Math.sin(around) * s;
  return {
    x: sp * (d.x * c + a.x * ca + b.x * sa),
    y: sp * (d.y * c + a.y * ca + b.y * sa),
    z: sp * (d.z * c + a.z * ca + b.z * sa),
  };
}

/** Next shot number for the world (in state.combat.seq-like counter, saved). */
export function nextShot(state: GameState): number {
  const c = ensureCombat(state) as ReturnType<typeof ensureCombat> & { shots?: number };
  c.shots = (c.shots ?? 0) + 1;
  return c.shots;
}

/** Stones the member carries (any grade). */
export function stonesOf(state: GameState): number {
  let n = 0;
  for (const r of state.inventory) if (r.id === 'stone' && r.uid === undefined) n += r.qty;
  return n;
}

/** Can this member throw now? Family: stones are free (a toddler never gets stuck). Else at least one stone, or a toast. */
export function slingHasStone(state: GameState, events: GameEvent[]): boolean {
  if (state.familyMode || stonesOf(state) > 0) return true;
  events.push({ type: 'toast', key: 'toast.no_stones' });
  return false;
}

/** Spend one stone (plain rows first, then the lowest grade). Family: nothing. */
function spendStone(state: GameState): void {
  if (state.familyMode) return;
  const rows = state.inventory.filter((r) => r.id === 'stone' && r.uid === undefined && r.qty > 0);
  rows.sort((a, b) => (a.g === undefined ? -1 : b.g === undefined ? 1 : (a.g ?? 0) - (b.g ?? 0)));
  const r = rows[0];
  if (!r) return;
  r.qty -= 1;
  if (r.qty <= 0) state.inventory.splice(state.inventory.indexOf(r), 1);
}

/**
 * `fire` with the sling, before the reload clock resets (create-game hook): the release of this spin. Spends a stone,
 * counts the throw as practice and tells the client (fx `sling:release` with p / perfect for the snap sound).
 */
export function slingThrow(state: GameState, events: GameEvent[]): SlingRelease {
  const pid = state.activeId;
  const p = state.player;
  const rel = slingRelease(state, pid, rangedHeld(state), Math.hypot(p.velocity.x, p.velocity.z));
  rel.mul *= heldGradeMul(state, 'sling'); // CQ3: a better sling throws harder (ITEMS grade effect)
  spendStone(state);
  addPractice(state, pid, 'sling', MASTERY.release);
  events.push({ type: 'fx', name: 'sling:release', x: p.position.x, y: p.position.y + 1.6, z: p.position.z, p: Math.round(rel.p * 100) / 100, perfect: rel.perfect ? 1 : 0, pid } as GameEvent);
  return rel;
}

/** After shotFrom: the cone (seeded) on the solved launch velocity. Mutates sf. */
export function slingSpread(state: GameState, sf: { vx: number; vy: number; vz: number }, rel: { spread: number }): void {
  const v = spreadVelocity({ x: sf.vx, y: sf.vy, z: sf.vz }, rel.spread, mulberry32(shotSeed(state.seed ?? 0, nextShot(state))));
  sf.vx = v.x;
  sf.vy = v.y;
  sf.vz = v.z;
}

/**
 * RANGED-1 R5: a fast stone or arrow moves 1.5–2 m per 50 ms tick, more than the hit zone. Test the points along the
 * path flown this tick (from the position dt ago, by its velocity, to now) every 0.25 m; the first point that hits
 * wins. `test` gets each point and returns true on a hit. Without dt (old callers) only the current point is tested.
 */
export function sweepHit(pr: { x: number; y: number; z: number; vx: number; vy: number; vz: number }, dt: number, test: (x: number, y: number, z: number) => boolean): boolean {
  const len = Math.hypot(pr.vx, pr.vy, pr.vz) * Math.max(0, dt);
  const n = Math.max(1, Math.ceil(len / 0.25));
  for (let i = n - 1; i >= 0; i--) {
    const k = (dt * i) / n;
    if (test(pr.x - pr.vx * k, pr.y - pr.vy * k, pr.z - pr.vz * k)) return true;
  }
  return false;
}

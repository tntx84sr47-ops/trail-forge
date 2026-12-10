/**
 * S-fbd6b06 — a straw target at every village, so a Family child can train the sling and the bow with nothing to fight.
 * COMBAT places one per village the first time it is asked (stored in state.combat.straw, so it never moves): on a ring
 * 13-19 m around the village centre, 6 m from every village building and 2.5 m from every built piece, on flat ground,
 * with an open 8 m shooting lane in front of its face (which looks at the centre). A sling stone or an arrow that reaches
 * the straw stops in it and scores 1 / 2 / 3 (outer / inner ring / bull's-eye), says so (toast + fx) and counts as practice
 * for the thrower's mastery, like a hit on a creature. Every mode; nobody is hurt; other shots (darts, nets, bolts)
 * just stop in the straw. Pure and deterministic (audit A).
 */
import type { GameEvent, GameState, Projectile } from '../types.ts';
import { ensureCombat } from './mobs.ts';
import { addPractice, MASTERY, sweepHit } from './sling-spin.ts';

export interface StrawTarget { v: string; x: number; z: number; yaw: number }

/** Geometry (m): the face centre stands faceH above the ground; the bale is a disc of faceR, ±depth thick. */
export const STRAW = { faceH: 1.25, faceR: 0.55, depth: 0.2, bull: 0.18, inner: 0.36, ring: [13, 16, 19], clear: 6, clearPiece: 2.5, lane: [2, 4, 6, 8], laneClear: 1.6, maxSlope: 0.6 } as const;
export const STRAW_TOAST = 'toast.straw_hit';
/** S-d15d60b: ROUND hits at one target make a round; the banner says the score and this person's best. */
export const STRAW_ROUND = 5;
export const STRAW_ROUND_TOAST = 'toast.straw_round';
export const STRAW_BEST_TOAST = 'toast.straw_best';
/** Practice tools: what a target teaches. */
const TEACHES = new Set(['sling', 'bow']);

type HeightAt = (x: number, z: number) => number;

/** Read-only (the client draws these): the stored targets, or the same spots computed without storing them. */
export function strawSpots(state: GameState, heightAt: HeightAt): StrawTarget[] {
  const have = state.combat?.straw;
  if (have && have.length >= (state.villages?.length ?? 0)) return have;
  const out = [...(have ?? [])];
  const ids = new Set(out.map((t) => t.v));
  for (const v of state.villages ?? []) if (!ids.has(v.id)) { const s = placeFor(v, heightAt, state.builds ?? []); if (s) out.push(s); }
  return out;
}

/** One target per village, placed once and kept (villages that have no clear spot get none). */
export function strawTargets(state: GameState, heightAt: HeightAt): StrawTarget[] {
  const c = ensureCombat(state);
  if (c.straw && c.straw.length >= (state.villages?.length ?? 0)) return c.straw;
  const have = new Set((c.straw ?? []).map((t) => t.v));
  const out = [...(c.straw ?? [])];
  for (const v of state.villages ?? []) {
    if (have.has(v.id)) continue;
    const spot = placeFor(v, heightAt, state.builds ?? []);
    if (spot) out.push(spot);
  }
  c.straw = out;
  return out;
}

type Piece = { x: number; z: number };
function placeFor(v: GameState['villages'][number], heightAt: HeightAt, pieces: readonly Piece[]): StrawTarget | null {
  const near = pieces.filter((b) => Math.hypot(b.x - v.center.x, b.z - v.center.z) < 40);
  const free = (x: number, z: number, r: number): boolean => !near.some((b) => Math.hypot(b.x - x, b.z - z) < r);
  for (const r of STRAW.ring) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2 + 0.4;
      const x = v.center.x + Math.cos(a) * r;
      const z = v.center.z + Math.sin(a) * r;
      if (v.buildings.some((b) => Math.hypot(b.x - x, b.z - z) < STRAW.clear)) continue;
      if (!free(x, z, STRAW.clearPiece)) continue;
      // the shooting lane in front of the face (towards the centre) is open ground
      const ux = (v.center.x - x) / r;
      const uz = (v.center.z - z) / r;
      if (!STRAW.lane.every((m) => free(x + ux * m, z + uz * m, STRAW.laneClear) && !v.buildings.some((b) => Math.hypot(b.x - (x + ux * m), b.z - (z + uz * m)) < STRAW.clear - 1))) continue;
      const h = heightAt(x, z);
      if (!Number.isFinite(h)) continue;
      const slope = Math.max(Math.abs(heightAt(x + 1, z) - h), Math.abs(heightAt(x, z + 1) - h));
      if (slope > STRAW.maxSlope) continue;
      // the face looks at the village centre (where a child walks up from)
      return { v: v.id, x: round(x), z: round(z), yaw: round(Math.atan2(v.center.x - x, v.center.z - z)) };
    }
  }
  return null;
}
const round = (n: number): number => Math.round(n * 100) / 100;

/** Points for a hit `d` m from the face centre (0 = missed the straw). */
export const strawPoints = (d: number): number => (d <= STRAW.bull ? 3 : d <= STRAW.inner ? 2 : d <= STRAW.faceR ? 1 : 0);

/** Projectile loop hook: true when the shot stopped in a straw target (remove it). */
export function strawHit(state: GameState, pr: Projectile, dt: number, heightAt: HeightAt, events: GameEvent[]): boolean {
  const c = state.combat;
  const list = c?.straw ?? (state.villages?.length ? strawTargets(state, heightAt) : []);
  if (!list.length) return false;
  const near = list.filter((t) => Math.hypot(t.x - pr.x, t.z - pr.z) < 6);
  if (!near.length) return false;
  let hit: { t: StrawTarget; d: number; x: number; y: number; z: number } | null = null;
  sweepHit(pr, dt, (x, y, z) => {
    for (const t of near) {
      const dx = x - t.x;
      const dy = y - (heightAt(t.x, t.z) + STRAW.faceH);
      const dz = z - t.z;
      // the bale is a disc: inside its thickness, the score is the offset from the centre across the face
      const along = dx * Math.sin(t.yaw) + dz * Math.cos(t.yaw);
      if (Math.abs(along) > STRAW.depth) continue;
      const d = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - along * along));
      if (d <= STRAW.faceR) {
        hit = { t, d, x, y, z };
        return true;
      }
    }
    return false;
  });
  if (!hit) return false;
  const h = hit as { t: StrawTarget; d: number; x: number; y: number; z: number };
  const tool = pr.sling ? 'sling' : pr.tool ?? '';
  const pts = strawPoints(h.d);
  // S-391449a: the fx name carries what stuck in the straw (the client leaves it there a few seconds)
  events.push({ type: 'fx', name: `straw:hit:${tool === 'sling' ? 'stone' : tool === 'bow' ? 'arrow' : 'other'}`, x: h.x, y: h.y, z: h.z, ...(pr.owner ? { pid: pr.owner } : {}) });
  if (TEACHES.has(tool)) {
    if (pr.owner) addPractice(state, pr.owner, tool, MASTERY.hit);
    events.push({ type: 'toast', key: STRAW_TOAST, args: { pts }, ...(pr.owner ? { pid: pr.owner } : {}) });
    if (pr.owner) strawRound(state, pr.owner, h.t.v, pts, events);
  }
  return true;
}

/**
 * S-d15d60b — every ROUND hits at the same target by one person make a round (misses do not count: a child is never
 * told off). After the last hit: «Раунд: 11 из 15 · твой лучший: 12», and a new best is cheered. Per person, per world.
 */
export function strawRound(state: GameState, pid: string, target: string, pts: number, events: GameEvent[]): void {
  const c = ensureCombat(state);
  const rounds = (c.strawRound ??= {});
  let r = rounds[pid];
  if (!r || r.v !== target) r = rounds[pid] = { v: target, n: 0, pts: 0 };
  r.n++;
  r.pts += pts;
  if (r.n < STRAW_ROUND) return;
  const best = (c.strawBest ??= {});
  const was = best[pid] ?? 0;
  const score = r.pts;
  delete rounds[pid];
  if (score > was) best[pid] = score;
  events.push({ type: 'toast', key: score > was && was > 0 ? STRAW_BEST_TOAST : STRAW_ROUND_TOAST, args: { pts: score, max: STRAW_ROUND * 3, best: Math.max(was, score) }, pid });
}

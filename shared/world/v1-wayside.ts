/**
 * WORLD W108 V1-WAYSIDE — the WQ4 roadside sights on the family's v1 world. v1 has no roads but has footpaths (W106
 * v1-paths.ts): beside them, every ~V1_WAYSIDE.spacingM, stands a waymarker post naming the place at each end of the path
 * with the metres along it, and beside the post a spring (drink) or a bench (sit). Same shape as the v2 sights
 * (RoadsideSight), so the WQ4 mesh, chips, drink / rest rules and the travellers' stops all work on them unchanged.
 * Never near the camp fire, inside a village or by another sight; only on flat dry ground off the trodden middle.
 * Pure, cached, the same on every client, never saved. Ids `rs1:<path>:<k>`; ways name 'camp' / 'lake' for those ends.
 */
import type { HeightContext } from '../terrain.ts';
import type { RoadsideSight } from './roadside.ts';
import { hash01 } from './geom.ts';
import { waterAt } from './water.ts';
import { v1Paths, type V1Path, type V1Village } from './v1-paths.ts';

export const V1_WAYSIDE = {
  /** Roughly one sight per this many metres of footpath. */
  spacingM: 55,
  /** Paths shorter than this get none. */
  minLen: 45,
  /** Keep this far from the camp fire, outside village radius + this, and from other sights (m). */
  campClearM: 24,
  villageClearM: 6,
  gapM: 30,
  /** The post stands this far out from the path middle (m), past the frayed edge. */
  sideM: 1.7,
} as const;

/** The far-end name of a path end: a village id, or 'camp' / 'lake'. */
function ends(p: V1Path): [string, string] {
  if (p.id.startsWith('side-')) return p.id.slice(5).split('~') as [string, string];
  if (p.id === 'camp-lake') return ['camp', 'lake'];
  return ['camp', p.id.slice(5)];
}

function flatDry(c: HeightContext, x: number, z: number): boolean {
  if (waterAt(c, x, z, 1.3).kind !== 'dry' || c.heightAt(x, z) < c.waterLevel + 0.4) return false;
  const h = c.heightAt(x, z);
  for (const [dx, dz] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]] as const) if (Math.abs(c.heightAt(x + dx, z + dz) - h) > 0.45) return false;
  return true;
}

const cache = new Map<string, RoadsideSight[]>();

/** The wayside sights of a v1 world (v2: none — those are roadside.ts). */
export function v1Sights(c: HeightContext, seed: number, villages: readonly V1Village[]): RoadsideSight[] {
  if (c.world2) return [];
  const paths = v1Paths(c, seed, villages);
  const key = `${seed}|` + paths.map((p) => `${p.id}:${p.pts.length}`).join('|');
  const hit = cache.get(key);
  if (hit) return hit;
  const out: RoadsideSight[] = [];
  const clear = (x: number, z: number): boolean =>
    Math.hypot(x - c.camp.x, z - c.camp.z) >= V1_WAYSIDE.campClearM &&
    villages.every((v) => Math.hypot(x - v.x, z - v.z) >= v.r + V1_WAYSIDE.villageClearM) &&
    out.every((q) => Math.hypot(q.x - x, q.z - z) >= V1_WAYSIDE.gapM);
  // longest paths first: they need a rest most
  for (const [pi, p] of [...paths].sort((a, b) => b.length - a.length).entries()) {
    if (p.length < V1_WAYSIDE.minLen) continue;
    const n = Math.max(1, Math.round(p.length / V1_WAYSIDE.spacingM) - 1);
    const s0: number[] = [0];
    for (let i = 1; i < p.pts.length; i++) s0.push(s0[i - 1]! + Math.hypot(p.pts[i]!.x - p.pts[i - 1]!.x, p.pts[i]!.z - p.pts[i - 1]!.z));
    const [ea, eb] = ends(p);
    for (let k = 1; k <= n; k++) {
      // try the even spot, then a little either way along the path
      for (const shift of [0, 6, -6, 12, -12]) {
        const sAt = (p.length * k) / (n + 1) + shift;
        let i = 1;
        while (i < p.pts.length - 1 && s0[i]! < sAt) i++;
        const a = p.pts[i - 1]!, b = p.pts[i]!;
        const tx = b.x - a.x, tz = b.z - a.z, tl = Math.hypot(tx, tz) || 1;
        const px = a.x + tx * Math.max(0, Math.min(1, (sAt - s0[i - 1]!) / Math.max(1e-6, s0[i]! - s0[i - 1]!))), pz = a.z + tz * Math.max(0, Math.min(1, (sAt - s0[i - 1]!) / Math.max(1e-6, s0[i]! - s0[i - 1]!)));
        if (!clear(px, pz)) continue;
        let spot: { x: number; z: number; yaw: number } | null = null;
        for (const sg of hash01(pi * 7919 + k, seed + 41) < 0.5 ? [1, -1] : [-1, 1]) {
          const x = px + (tz / tl) * V1_WAYSIDE.sideM * sg, z = pz - (tx / tl) * V1_WAYSIDE.sideM * sg;
          if (flatDry(c, x, z) && flatDry(c, x + (tz / tl) * 1.3 * sg, z - (tx / tl) * 1.3 * sg)) {
            spot = { x, z, yaw: Math.atan2(px - x, pz - z) };
            break;
          }
        }
        if (!spot) continue;
        out.push({
          id: `rs1:${p.id}:${k}`,
          ...spot,
          y: c.heightAt(spot.x, spot.z),
          kind: out.length % 2 === 0 ? 'bench' : 'spring',
          ways: [{ village: ea, m: Math.round(sAt) }, { village: eb, m: Math.round(p.length - sAt) }],
        });
        break;
      }
    }
  }
  if (cache.size >= 8) cache.delete(cache.keys().next().value!);
  cache.set(key, out);
  return out;
}

/** The v1 village list the path model wants, from a game state. */
export function v1VillagesOf(st: { villages?: readonly { id: string; center: { x: number; z: number }; radius: number }[] }): V1Village[] {
  return (st.villages ?? []).map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius }));
}

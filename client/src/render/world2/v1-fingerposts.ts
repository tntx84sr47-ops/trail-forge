/**
 * WORLD W136 V1-FINGERPOSTS — where the footpaths go (pure, no three; on the real ground through shared/world/v1-paths.ts).
 * On the family (v1) world the footpaths run camp → each village, camp → the lake shore and each village → its nearest
 * neighbour. This places the posts that say so, the way a country crossroads does:
 *  - at the camp one fingerpost beside the first path out (clear of the fast-travel post), an arm per path pointing down it: each village, then the lake;
 *  - at each village, where a path leaves it (a few metres past its edge), a one-arm sign naming where it leads: the camp
 *    or the neighbouring village; two exits side by side share one post.
 * Each arm carries the place's name RU/EN and the path length rounded to 10 m. The GPU side is v1-trail-signs.ts, which
 * draws these with the W135 trail signs in the same two meshes. None with ?fingerposts=0.
 */
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { v1Paths, type P2, type V1Path } from '@shared/world/v1-paths.ts';
import { signposts } from '@shared/travel.ts';

export const V1_FINGERPOSTS = {
  /** the post stands this far off the path's side */
  sideM: 1.4,
  /** an arm points at the path point this far along it from the post */
  aheadM: 12,
  /** a village sign stands where the path is this far outside the village radius */
  outM: 3,
  /** distances on the boards are rounded to this */
  roundM: 10,
  /** at most this many arms on the camp post */
  maxArms: 5,
  /** two exit signs of one village closer than this share one post */
  mergeM: 4,
  /** keep this far from the fast-travel signposts (shared/travel.ts) so the two never stand in one another */
  clearM: 4,
} as const;

export const CAMP_NAME: readonly [string, string] = ['Лагерь', 'Camp'];
export const LAKE_NAME: readonly [string, string] = ['Озеро', 'Lake'];

export interface V1Arm { to: string; name: readonly [string, string]; m: number; dir: P2 }
export interface V1Post { id: string; x: number; z: number; arms: V1Arm[] }

export function v1FingerpostsOn(): boolean {
  if (typeof location === 'undefined') return true;
  return new URLSearchParams(location.search).get('fingerposts') !== '0';
}

/** The board text: «Lakeside 120 m» / «Озёрная 120 м». */
export function armText(a: Pick<V1Arm, 'name' | 'm'>, ru: boolean): string {
  return `${ru ? a.name[0] : a.name[1]} ${a.m} ${ru ? 'м' : 'm'}`;
}

const roundM = (m: number) => Math.max(V1_FINGERPOSTS.roundM, Math.round(m / V1_FINGERPOSTS.roundM) * V1_FINGERPOSTS.roundM);
const unit = (a: P2, b: P2): P2 => {
  const L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return { x: (b.x - a.x) / L, z: (b.z - a.z) / L };
};
/** The point `ahead` metres along pts from index i (or the last point). */
function along(pts: readonly P2[], i: number, ahead: number, step: 1 | -1): P2 {
  let s = 0;
  for (let k = i + step; k >= 0 && k < pts.length; k += step) {
    s += Math.hypot(pts[k]!.x - pts[k - step]!.x, pts[k]!.z - pts[k - step]!.z);
    if (s >= ahead) return pts[k]!;
  }
  return pts[step > 0 ? pts.length - 1 : 0]!;
}
/** Beside p, on the right hand of someone facing dir. */
const beside = (p: P2, dir: P2, m: number): P2 => ({ x: p.x - dir.z * m, z: p.z + dir.x * m });

const memo: { key: string; posts: V1Post[] } = { key: '', posts: [] };

export function v1Fingerposts(st: Pick<GameState, 'seed' | 'mapId' | 'camp' | 'villages'>): V1Post[] {
  // the fast-travel posts only read the camp and the villages
  const travel = signposts(st as GameState);
  const clear = (q: P2) => travel.every((t) => Math.hypot(t.x - q.x, t.z - q.z) >= V1_FINGERPOSTS.clearM);
  if (!v1FingerpostsOn()) return [];
  const key = `${st.seed}|${st.mapId}|${st.villages.map((v) => `${v.id}@${Math.round(v.center.x)},${Math.round(v.center.z)}`).join(';')}`;
  if (memo.key === key) return memo.posts;
  const F = V1_FINGERPOSTS;
  const c = createHeightContext(st.seed, st.mapId, 1);
  const villages = st.villages.map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius }));
  const paths = v1Paths(c, st.seed, villages);
  const byId = new Map(st.villages.map((v) => [v.id, v]));
  const nameOf = (id: string): readonly [string, string] => {
    const v = byId.get(id);
    return v ? [v.name.ru, v.name.en] : [id, id];
  };
  const posts: V1Post[] = [];

  // the camp crossroads: the paths that start at the camp, the villages shortest first, then the lake (seen from the camp anyway)
  const fromCamp = paths.filter((p) => p.id.startsWith('camp-') && p.pts.length >= 2)
    .sort((a, b) => Number(a.id === 'camp-lake') - Number(b.id === 'camp-lake') || a.length - b.length).slice(0, F.maxArms);
  if (fromCamp.length) {
    // beside the start of a path out (the nearest village's first), clear of the camp's fast-travel post
    const tries = fromCamp.flatMap((p) => {
      const d = unit(p.pts[0]!, along(p.pts, 0, F.aheadM, 1));
      return [beside(p.pts[0]!, d, -F.sideM), beside(p.pts[0]!, d, F.sideM)];
    });
    const at = tries.find(clear) ?? tries[0]!;
    const arms = fromCamp.map((p): V1Arm => {
      const to = p.id === 'camp-lake' ? 'lake' : p.id.slice('camp-'.length);
      return { to, name: to === 'lake' ? LAKE_NAME : nameOf(to), m: roundM(p.length), dir: unit(at, along(p.pts, 0, F.aheadM, 1)) };
    });
    posts.push({ id: 'post:camp', x: at.x, z: at.z, arms });
  }

  // each village exit: where the path is outM past the village edge, a sign toward the path's other end
  const exitSign = (p: V1Path, vid: string, fromEnd: boolean, to: string, name: readonly [string, string]) => {
    const v = villages.find((q) => q.id === vid);
    if (!v || p.pts.length < 2) return;
    const step: 1 | -1 = fromEnd ? -1 : 1;
    let i = fromEnd ? p.pts.length - 1 : 0;
    while (i + step >= 0 && i + step < p.pts.length && Math.hypot(p.pts[i]!.x - v.x, p.pts[i]!.z - v.z) < v.r + F.outM) i += step;
    const dir = unit(p.pts[i]!, along(p.pts, i, F.aheadM, step));
    const r = beside(p.pts[i]!, dir, F.sideM), l = beside(p.pts[i]!, dir, -F.sideM);
    const at = clear(r) || !clear(l) ? r : l;
    const arm = { to, name, m: roundM(p.length), dir };
    const near = posts.find((q) => q.id.startsWith(`post:${vid}:`) && Math.hypot(q.x - at.x, q.z - at.z) < F.mergeM);
    if (near) near.arms.push(arm);
    else posts.push({ id: `post:${vid}:${p.id}`, x: at.x, z: at.z, arms: [arm] });
  };
  for (const p of paths) {
    if (p.id.startsWith('camp-') && p.id !== 'camp-lake') exitSign(p, p.id.slice('camp-'.length), true, 'camp', CAMP_NAME);
    else if (p.id.startsWith('side-')) {
      const [a, b] = p.id.slice('side-'.length).split('~') as [string, string];
      // the path runs from one village to the other; find which end is which
      const va = villages.find((q) => q.id === a), s = p.pts[0]!;
      const aFirst = !!va && villages.every((q) => Math.hypot(s.x - va.x, s.z - va.z) <= Math.hypot(s.x - q.x, s.z - q.z) + 1e-6);
      const [first, last] = aFirst ? [a, b] : [b, a];
      exitSign(p, first, false, last, nameOf(last));
      exitSign(p, last, true, first, nameOf(first));
    }
  }
  memo.key = key;
  memo.posts = posts;
  return posts;
}

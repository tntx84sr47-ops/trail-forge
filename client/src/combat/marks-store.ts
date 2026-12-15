/**
 * MAP-FIGHT-MARKS (COMBAT): three-free hand-off between the ground-marks layer (boss-marks.ts writes) and the maps
 * (map-lairs.ts draws on the v2 world map, the round minimap and the lair card). A fight site = the fresh marks within
 * SITES.joinM of each other; it fades exactly as its marks do. Pure (root tests import it).
 */
import { markAlpha } from '@shared/combat/boss-marks-model.ts';

export interface FightMark { x: number; z: number; boss: boolean; age: number; hold: number }
export interface FightSite { x: number; z: number; boss: boolean; /** seconds since the freshest blow */ age: number; /** 0..1, the freshest mark's alpha */ a: number; n: number }

/** The live list (rewritten by the marks layer a couple of times a second). */
export const fightMarks: { list: FightMark[] } = { list: [] };

export const SITES = { joinM: 12, max: 8 } as const;

/** Cluster marks into sites (greedy, freshest first), at most SITES.max, freshest first; gone marks (alpha 0) are skipped. */
export function fightSites(list: readonly FightMark[], joinM: number = SITES.joinM, max: number = SITES.max): FightSite[] {
  const live = list.filter((m) => markAlpha(m.age, m.hold) > 0).sort((a, b) => a.age - b.age);
  const out: (FightSite & { sx: number; sz: number })[] = [];
  for (const m of live) {
    const s = out.find((q) => (q.x - m.x) ** 2 + (q.z - m.z) ** 2 <= joinM * joinM);
    if (s) {
      s.sx += m.x; s.sz += m.z; s.n++;
      s.x = s.sx / s.n; s.z = s.sz / s.n;
      s.boss ||= m.boss;
      continue;
    }
    if (out.length >= max) continue;
    out.push({ x: m.x, z: m.z, sx: m.x, sz: m.z, boss: m.boss, age: m.age, a: markAlpha(m.age, m.hold), n: 1 });
  }
  return out.map(({ sx: _x, sz: _z, ...s }) => s);
}

/** Seconds since the freshest blow inside a lair circle (×1.1, like the scars), or null. */
export function lairFoughtAgo(l: { x: number; z: number; radius: number }, list: readonly FightMark[]): number | null {
  let best: number | null = null;
  for (const m of list) {
    if (markAlpha(m.age, m.hold) <= 0) continue;
    if ((m.x - l.x) ** 2 + (m.z - l.z) ** 2 > (l.radius * 1.1) ** 2) continue;
    if (best === null || m.age < best) best = m.age;
  }
  return best;
}

/**
 * «Следы схватки · 3 мин назад» / "Signs of a scuffle · 3 min ago" (under a minute: «только что» / "just now"). Neutral
 * wording: in Family / Classic a boss is calmed, never killed.
 */
export function foughtLine(ago: number, ru: boolean): string {
  const min = Math.floor(ago / 60);
  if (min < 1) return ru ? 'Следы схватки · только что' : 'Signs of a scuffle · just now';
  return ru ? `Следы схватки · ${min} мин назад` : `Signs of a scuffle · ${min} min ago`;
}

/**
 * MAP-FIGHT-MARKS (COMBAT): three-free hand-off between the ground-marks layer (boss-marks.ts writes) and the maps
 * (map-lairs.ts draws on the v2 world map, the round minimap and the lair card). A fight site = the fresh marks within
 * SITES.joinM of each other; it fades exactly as its marks do. Pure (root tests import it).
 */
import { markAlpha } from '@shared/combat/boss-marks-model.ts';
import { BOSS_TITLES } from './boss-encounter';

export interface FightMark { x: number; z: number; boss: boolean; age: number; hold: number; /** boss / mob id that struck (MAP-FIGHT-MARKS-2) */ who?: string }
export interface FightSite { x: number; z: number; boss: boolean; /** the freshest blow's boss / mob id */ who?: string; /** older than SITES.oldS: drawn grey */ old: boolean; /** seconds since the freshest blow */ age: number; /** 0..1, the freshest mark's alpha */ a: number; n: number }

/** The live list (rewritten by the marks layer a couple of times a second). */
export const fightMarks: { list: FightMark[] } = { list: [] };

export const SITES = { joinM: 12, max: 8, oldS: 300 } as const;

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
    out.push({ x: m.x, z: m.z, sx: m.x, sz: m.z, boss: m.boss, who: m.who, old: m.age > SITES.oldS, age: m.age, a: markAlpha(m.age, m.hold), n: 1 });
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

/** MAP-FIGHT-MARKS-2: names of the mobs whose blows leave marks (bosses: BOSS_TITLES). */
export const MOB_NAMES: Record<string, readonly [string, string]> = {
  touched_boar: ['Тронутый кабан', 'Touched boar'],
  touched_wolf: ['Тронутый волк', 'Touched wolf'],
  touched_gator: ['Тронутый аллигатор', 'Touched gator'],
  shadow_leaper: ['Теневой прыгун', 'Shadow leaper'],
  artel_thug: ['Громила Артели', 'Crew thug'],
  murk_guardian: ['Малый страж Хмари', 'Little Murk guardian'],
  murk_mole: ['Хмарный крот', 'Murk mole'],
};

/** Who struck here (a boss title or a creature name), or a neutral fallback. */
export function siteTitle(who: string | undefined, boss: boolean, ru: boolean): string {
  const t = who ? (BOSS_TITLES[who] ?? MOB_NAMES[who]) : undefined;
  if (t) return ru ? t[0] : t[1];
  return boss ? (ru ? 'Схватка с хозяином логова' : 'A lair keeper scuffle') : ru ? 'Стычка' : 'A scuffle';
}

/** The fight-site card: who, and how long ago. */
export function siteCardLines(s: FightSite, ru: boolean): string[] {
  return [siteTitle(s.who, s.boss, ru), foughtLine(s.age, ru)];
}

/**
 * MAP-WILD (COMBAT) — where wild creatures roam, for the world map.
 *
 * Before: the map showed boss lairs and fresh fight sites, but not where wolves, boars or the Crew live, so a family
 * met them only by chance (and a parent could not say «not that way with the little one»).
 *
 * Read-only model (no state is written, no save change):
 * - which zones: the spawn provider's wild zones (v2 positions in v2 worlds), with their day / night tables from
 *   data/mobs.json `zones` (the same tables the spawner uses);
 * - known (fog of war like the lairs): the family reached that region (`region:<id>` in `discovered`) or someone
 *   stands within KNOWN_NEAR m of the zone's edge now;
 * - out now: the day table by day, the night table at night (the spawner's own day/night rule), heaviest first;
 * - Murk nests (chapter 4 burns them): known the same way (near or their region reached), burnt or not.
 * Calm wording in every mode: «roam», never «hunt» or «kill».
 */
import type { GameState } from '../types.ts';
import mobsJson from '../../data/mobs.json';
import { spawnProvider } from './spawn-provider.ts';
import { playersOf } from './mobs.ts';
import { nestBurnt } from './nests.ts';
import { KNOWN_NEAR } from './lair-marks.ts';
import { LEASH } from './ecology.ts';

type Table = [string, number][];
const TABLES: Record<string, { day: Table; night: Table }> = Object.fromEntries(
  ((mobsJson as unknown as { zones?: { zone: string; day: Table; night: Table }[] }).zones ?? []).map((z) => [z.zone, { day: z.day ?? [], night: z.night ?? [] }]),
);

/** The spawner's rule (shared/combat/spawner.ts): night before 0.22 and after 0.78 of the day. */
export const isNight = (timeOfDay: number): boolean => timeOfDay < 0.22 || timeOfDay > 0.78;

/** Zone titles, RU / EN. */
export const WILD_TITLE: Record<string, readonly [string, string]> = {
  forest_fauna: ['Лесные звери', 'Forest creatures'],
  meadow_fauna: ['Звери луга', 'Meadow creatures'],
  lake_fauna: ['Звери у озера', 'Lakeside creatures'],
  ridge_fauna: ['Звери хребта', 'Ridge creatures'],
  coast_fauna: ['Лагерь Артели', 'The Crew camp'],
};

/** Plural names and a map glyph per creature (glyphs are pictures, not words: fine in RU and EN). */
export const WILD_MOB: Record<string, { ru: string; en: string; glyph: string }> = {
  touched_wolf: { ru: 'волки', en: 'wolves', glyph: '🐺' },
  touched_boar: { ru: 'кабаны', en: 'boars', glyph: '🐗' },
  touched_raven: { ru: 'вороны', en: 'ravens', glyph: '🐦' },
  touched_raccoon: { ru: 'еноты', en: 'raccoons', glyph: '🦝' },
  harvestman_spider: { ru: 'сенокосцы', en: 'harvestmen', glyph: '🕷️' },
  murk_mole: { ru: 'кроты Мрака', en: 'Murk moles', glyph: '🐾' },
  murk_slug: { ru: 'слизни Мрака', en: 'Murk slugs', glyph: '🐌' },
  cave_bat: { ru: 'летучие мыши', en: 'bats', glyph: '🦇' },
  artel_scout: { ru: 'люди Артели', en: 'Crew folk', glyph: '⛺' },
  artel_thug: { ru: 'люди Артели', en: 'Crew folk', glyph: '⛺' },
  artel_archer: { ru: 'люди Артели', en: 'Crew folk', glyph: '⛺' },
  artel_arsonist: { ru: 'люди Артели', en: 'Crew folk', glyph: '⛺' },
  artel_drover: { ru: 'люди Артели', en: 'Crew folk', glyph: '⛺' },
};
const mobOf = (id: string) => WILD_MOB[id] ?? { ru: 'звери', en: 'creatures', glyph: '🐾' };

export interface WildZone {
  id: string;
  x: number;
  z: number;
  radius: number;
  region: string;
  /** glyphs of the creatures out now, heaviest first, no repeats, at most 3 */
  glyphs: string[];
  night: boolean;
}

export interface WildNest {
  id: string;
  x: number;
  z: number;
  burnt: boolean;
}

/** Distinct creatures of a table, heaviest first (Crew folk folded into one). */
export function namesOf(table: Table, ru: boolean): string[] {
  const out: string[] = [];
  for (const [id] of [...table].sort((a, b) => b[1] - a[1])) {
    const n = ru ? mobOf(id).ru : mobOf(id).en;
    if (!out.includes(n)) out.push(n);
  }
  return out;
}

export function glyphsOf(table: Table, max = 3): string[] {
  const out: string[] = [];
  for (const [id] of [...table].sort((a, b) => b[1] - a[1])) {
    const g = mobOf(id).glyph;
    if (!out.includes(g)) out.push(g);
    if (out.length >= max) break;
  }
  return out;
}

const knownAt = (state: GameState, region: string | undefined, x: number, z: number, r: number): boolean => {
  if (region && (state.discovered ?? []).includes(`region:${region}`)) return true;
  return playersOf(state).some((p) => Math.hypot(p.pos.x - x, p.pos.z - z) <= r + KNOWN_NEAR);
};

/** The wild zones the family knows, with the creatures out now. */
export function wildZones(state: GameState): WildZone[] {
  const night = isNight(state.timeOfDay ?? 0.5);
  const out: WildZone[] = [];
  for (const z of spawnProvider().zones(state)) {
    const t = TABLES[z.id];
    if (!t) continue;
    if (!knownAt(state, z.region, z.x, z.z, z.radius)) continue;
    out.push({ id: z.id, x: z.x, z: z.z, radius: z.radius, region: z.region ?? '', glyphs: glyphsOf(night ? t.night : t.day), night });
  }
  return out;
}

/** The Murk nests the family knows (a nest's region is the nearest zone's). */
export function wildNests(state: GameState): WildNest[] {
  const zones = spawnProvider().zones(state);
  const out: WildNest[] = [];
  for (const n of spawnProvider().nests(state)) {
    let region: string | undefined;
    let best = Infinity;
    for (const z of zones) {
      const d = Math.hypot(z.x - n.x, z.z - n.z);
      if (d < best) {
        best = d;
        region = z.region;
      }
    }
    if (!knownAt(state, region, n.x, n.z, 0)) continue;
    out.push({ id: n.id, x: n.x, z: n.z, burnt: nestBurnt(state, n.id) });
  }
  return out;
}

/** MAP-WILD-2: the roaming ground of a zone (spawn circle + how far a creature follows before it goes home). */
export const roamR = (z: { radius: number }): number => z.radius + LEASH;

/** MAP-WILD-2: the known zone whose roaming ground holds x, z (nearest centre wins), or null. */
export function zoneAt(state: GameState, x: number, z: number): WildZone | null {
  let best: WildZone | null = null;
  let bd = Infinity;
  for (const w of wildZones(state)) {
    const d = Math.hypot(w.x - x, w.z - z);
    if (d <= roamR(w) && d < bd) {
      bd = d;
      best = w;
    }
  }
  return best;
}

const GONE = new Set(['calmed', 'defeated', 'dissolve']);
/** MAP-WILD-2: live creatures this zone sent out (the spawner tags them), grouped by name, most first. */
export function wildNow(state: GameState, zoneId: string, ru: boolean): { name: string; n: number }[] {
  const by = new Map<string, number>();
  for (const m of state.combat?.mobs ?? []) {
    if (m.zone !== zoneId || GONE.has(m.mode)) continue;
    const name = ru ? mobOf(m.id).ru : mobOf(m.id).en;
    by.set(name, (by.get(name) ?? 0) + 1);
  }
  return [...by].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n);
}

/**
 * MAP-WILD-2: the card's live line — who is out there right now, else the last scuffle's age (`fought` already
 * worded, e.g. «Следы схватки · 3 мин назад»), else «quiet now».
 */
export function liveLine(now: readonly { name: string; n: number }[], ru: boolean, fought: string | null): string {
  if (now.length) return `${ru ? 'Сейчас здесь' : 'Out there now'}: ${now.map((q) => `${q.name} ×${q.n}`).join(', ')}`;
  if (fought) return fought;
  return ru ? 'Сейчас тихо' : 'Quiet now';
}

/** The adult card for a zone: title, by day, at night (the one out now first). */
export function wildCardLines(z: WildZone, ru: boolean, live?: string): string[] {
  const t = TABLES[z.id] ?? { day: [], night: [] };
  const title = WILD_TITLE[z.id]?.[ru ? 0 : 1] ?? (ru ? 'Дикие звери' : 'Wild creatures');
  const day = namesOf(t.day, ru), night = namesOf(t.night, ru);
  const dl = day.length ? `${ru ? 'Днём' : 'By day'}: ${day.join(', ')}` : '';
  const nl = night.length ? `${ru ? 'Ночью' : 'At night'}: ${night.join(', ')}` : '';
  const lines = [title, ...(z.night ? [nl, dl] : [dl, nl]).filter(Boolean)];
  lines.push(z.night ? (ru ? 'Сейчас ночь' : 'Night now') : ru ? 'Сейчас день' : 'Day now');
  if (live) lines.push(live);
  return lines;
}

/** A soft, irregular territory edge: radius factor 0.82..1.12 by angle, stable per zone id. */
export function edgeFactor(id: string, a: number): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  const p1 = (h & 255) / 40, p2 = ((h >> 8) & 255) / 40;
  return 0.97 + 0.09 * Math.sin(3 * a + p1) + 0.06 * Math.sin(5 * a + p2);
}

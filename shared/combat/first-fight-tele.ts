/**
 * S-2b06733 — a person's first fight is a little slower to read: the first FIRST_TELES mob wind-ups ever aimed at a person
 * last FIRST_TELE_MUL × as long (the Family / Hardcore floors still hold underneath). Counted per target pid in the combat
 * state, so in a shared room each person gets their own first fight, and the count survives a save. Pure.
 */
import type { GameState } from '../types.ts';
import { ensureCombat, teleSeconds, type MobDef, type MobState } from './mobs.ts';

export const FIRST_TELES = 6;
export const FIRST_TELE_MUL = 1.2;

/** Wind-ups already aimed at this person (capped at FIRST_TELES). */
export const firstTeles = (state: GameState, pid: string): number => ensureCombat(state).ftele?.[pid] ?? 0;

/** At the start of a wind-up at `pid`: its length (slower in the person's first fight) — and count it. */
export function startTele(state: GameState, m: MobState, def: MobDef, pid: string | null): number {
  const base = teleSeconds(state, def);
  delete m.tl;
  if (!pid) return base;
  const c = ensureCombat(state);
  const n = c.ftele?.[pid] ?? 0;
  if (n >= FIRST_TELES) return base;
  (c.ftele ??= {})[pid] = n + 1;
  m.tl = Math.round(base * FIRST_TELE_MUL * 100) / 100;
  return m.tl;
}

/** How long this mob's current wind-up lasts. */
export const teleOf = (state: GameState, m: MobState, def: MobDef): number => m.tl ?? teleSeconds(state, def);

/**
 * WQ3 H3a — breeding and foals. Two of your own adult horses, a mare and a stallion standing in the same stable, can
 * have a foal: the foal is rolled once at that moment (seeded by the world seed, both parents and the day) and kept in
 * the save, so reloading never rerolls it. It is born a few game days later next to its mother and grows up over the
 * next years (horse-coat.ts draws it small and without tack; it cannot be ridden until it is young).
 *
 * Inheritance, bounded by the breed: breed from one parent (or the shared one), height and build near the parents'
 * mean within the breed's range, coat / marking / temper mostly from a parent with a small chance of something new,
 * sex 50/50. Trained skills are never inherited. Close relatives (parent, grandparent, sibling or half-sibling) do
 * not breed. A mare rests some days after a foal. Seniors are retired from breeding (Family humane care). Numbers are
 * balancing proposals.
 */
import type { GameEvent, GameState, HorseState } from '../types.ts';
import {
  ARCHETYPES,
  HORSE_NAMES,
  MARKS,
  TEMPERS,
  gameDay,
  horseAgeYears,
  horseIdentity,
  horseLife,
  horseStage,
  hashSeed,
  stream,
  studFee,
  type HorseIdentity,
  type Pregnancy,
} from './horse-life.ts';
import { stableGate, stables, stabledHorses } from './stables.ts';
import { acct } from '../market.ts';
import { healthOf } from './horse-care.ts';
import { woBoxPut } from '../contracts.ts';

export type { Pregnancy };

export const BREED = {
  /** Game days from breeding to the foal. */
  gestationDays: 3,
  /** Game days a mare rests after a foal before she can breed again. */
  restDays: 6,
  /** Every care need of both parents at least this (0..100). */
  careMin: 50,
} as const;

/** The breeding command (stable panel). */
export type BreedCommand = { type: 'horseBreed'; mare: string; sire: string };

export type BreedBlock = 'sex' | 'owner' | 'age' | 'related' | 'rest' | 'pregnant' | 'care' | 'stable' | 'mounted' | 'coins';

const parentsOf = (ids: Record<string, HorseIdentity>, id: string): string[] => {
  const x = ids[id];
  return x ? [x.sire, x.dam].filter((p): p is string => typeof p === 'string') : [];
};

/** Parent / child, grandparent / grandchild, siblings and half-siblings. */
export function horsesRelated(state: GameState, a: string, b: string): boolean {
  if (a === b) return true;
  const ids = horseLife(state).ids;
  const pa = parentsOf(ids, a);
  const pb = parentsOf(ids, b);
  if (pa.includes(b) || pb.includes(a)) return true;
  if (pa.some((p) => pb.includes(p))) return true;
  if (pa.some((p) => parentsOf(ids, p).includes(b)) || pb.some((p) => parentsOf(ids, p).includes(a))) return true;
  return false;
}

export function pregnancyOf(state: GameState, mareId: string): Pregnancy | undefined {
  return state.horseLife?.preg?.find((p) => p.mare === mareId);
}

function careLow(state: GameState, h: HorseState): boolean {
  const c = horseIdentity(state, h).care;
  const food = ((h.hunger ?? 100) / Math.max(1, h.maxHunger ?? 100)) * 100;
  // H6a: a hurt horse is not bred until it has healed
  return Math.min(food, c.water, c.groom, c.rest, healthOf(h) * 100) < BREED.careMin;
}

/** Why `mare` × `sire` cannot breed now (null = they can). */
export function breedBlock(state: GameState, mare: HorseState, sire: HorseState): BreedBlock | null {
  const ids = horseLife(state).ids;
  const m = horseIdentity(state, mare);
  const s = horseIdentity(state, sire);
  if (m.sex !== 'mare' || s.sex !== 'stallion') return 'sex';
  // H4b: the mare is yours; the stallion is yours or offered at stud by its owner
  const fee = s.owner === state.activeId ? 0 : studFee(state, sire.id);
  if (!mare.tamed || !sire.tamed || !m.owner || m.owner !== state.activeId || fee === null) return 'owner';
  if (horseStage(horseAgeYears(state, m)) !== 'adult' || horseStage(horseAgeYears(state, s)) !== 'adult') return 'age';
  if (horsesRelated(state, mare.id, sire.id)) return 'related';
  if (pregnancyOf(state, mare.id)) return 'pregnant';
  const last = horseLife(state).bred?.[mare.id];
  if (typeof last === 'number' && gameDay(state) - last < BREED.restDays) return 'rest';
  if (!m.stable || m.stable !== s.stable || !ids[mare.id] || !ids[sire.id]) return 'stable';
  if (mare.mounted || sire.mounted) return 'mounted';
  if (careLow(state, mare) || careLow(state, sire)) return 'care';
  if (fee > 0 && (state.coins ?? 0) < fee) return 'coins';
  return null;
}

/** The foal two parents will have, rolled once (pure: world seed, both ids, the day). */
export function rollFoal(state: GameState, dam: HorseIdentity, sire: HorseIdentity, day: number, foalId: string): HorseIdentity {
  const r = stream(hashSeed(`${dam.id}|${sire.id}|${day}`, state.seed >>> 0));
  const pick = <T>(xs: readonly T[]): T => xs[Math.min(xs.length - 1, Math.floor(r() * xs.length))]!;
  const from = <T>(a: T, b: T, fresh: readonly T[], keep = 0.45): T => {
    const x = r();
    return x < keep ? a : x < keep * 2 ? b : pick(fresh);
  };
  const arch = dam.arch === sire.arch ? dam.arch : r() < 0.5 ? dam.arch : sire.arch;
  const A = ARCHETYPES[arch];
  const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
  const round2 = (x: number) => Math.round(x * 100) / 100;
  const owned = new Set(
    Object.values(horseLife(state).ids)
      .filter((q) => q.owner === dam.owner)
      .map((q) => q.name),
  );
  let name = Math.floor(r() * HORSE_NAMES.length);
  for (let k = 0; k < HORSE_NAMES.length && owned.has(name); k++) name = (name + 1) % HORSE_NAMES.length;
  return {
    id: foalId,
    arch,
    sex: r() < 0.5 ? 'mare' : 'stallion',
    temper: from(dam.temper, sire.temper, TEMPERS, 0.4),
    born: 0, // set at birth
    height: round2(clamp((dam.height + sire.height) / 2 + (r() - 0.5) * 0.08, A.height[0], A.height[1])),
    build: round2(clamp((dam.build + sire.build) / 2 + (r() - 0.5) * 0.16, 0, 1)),
    coat: from(dam.coat, sire.coat, A.coats),
    marking: from(dam.marking, sire.marking, MARKS, 0.4),
    name,
    owner: dam.owner,
    herd: null,
    care: { water: 100, groom: 100, rest: 100 },
    stable: null,
    sire: sire.id,
    dam: dam.id,
  };
}

/** Breed `mare` × `sire` (stable panel). Returns true when the foal is on its way. */
export function breedHorses(state: GameState, events: GameEvent[], mareId: string, sireId: string): boolean {
  const mare = state.horses.find((h) => h.id === mareId);
  const sire = state.horses.find((h) => h.id === sireId);
  if (!mare || !sire) return false;
  const block = breedBlock(state, mare, sire);
  if (block) {
    events.push({ type: 'toast', key: `toast.horse_breed_${block}`, ...(block === 'coins' ? { args: { n: studFee(state, sire.id) ?? 0 } } : {}) });
    return false;
  }
  // H4b stud fee: the mare's owner pays the stallion's owner, in the same step as the breeding
  const sOwner = horseIdentity(state, sire).owner!;
  const fee = sOwner === state.activeId ? 0 : studFee(state, sire.id) ?? 0;
  if (fee > 0) {
    state.coins -= fee;
    const to = acct(state, sOwner);
    if (to) to.coins += fee;
    else woBoxPut(state, sOwner, stables(state).find((q) => q.id === horseIdentity(state, mare).stable)?.villageId ?? '', 'coins', fee);
    events.push({ type: 'toast', key: 'toast.hmarket_stud_paid', args: { n: fee }, pid: sOwner });
  }
  const day = Math.floor(gameDay(state));
  const foalId = `foal-${mare.id}-${day}`;
  const foal = rollFoal(state, horseIdentity(state, mare), horseIdentity(state, sire), day, foalId);
  (horseLife(state).preg ??= []).push({ mare: mare.id, sire: sire.id, due: gameDay(state) + BREED.gestationDays, foal });
  events.push({ type: 'toast', key: 'toast.horse_breed_start', args: { n: BREED.gestationDays } });
  return true;
}

/** Per tick (host): foals are born when due; foals are never ridden. */
export function tickHorseBreed(state: GameState, events: GameEvent[], heightAt: (x: number, z: number) => number): void {
  const life = state.horseLife;
  if (!life) return;
  const today = gameDay(state);
  if (life.preg?.length) {
    for (const p of [...life.preg]) {
      if (p.due > today) continue;
      life.preg.splice(life.preg.indexOf(p), 1);
      const mare = state.horses.find((h) => h.id === p.mare);
      if (!mare || life.ids[p.foal.id]) continue;
      const id: HorseIdentity = { ...p.foal, born: today, care: { ...p.foal.care } };
      life.ids[id.id] = id;
      (life.bred ??= {})[p.mare] = today;
      const s = id.owner && life.ids[p.mare]?.stable ? stables(state).find((q) => q.id === life.ids[p.mare]!.stable) : undefined;
      const x = mare.x + Math.sin(mare.yaw + 1.2) * 1.4;
      const z = mare.z + Math.cos(mare.yaw + 1.2) * 1.4;
      const foal: HorseState = { id: id.id, x, y: heightAt(x, z), z, yaw: mare.yaw, mounted: false, tamed: true, follow: 'stay', summoned: true };
      state.horses.push(foal);
      if (s && stabledHorses(state, s).length < s.cap) id.stable = s.id;
      else if (s) {
        // no free stall: the foal waits at the gate with its mother's owner
        const g = stableGate(s);
        foal.x = g.x;
        foal.z = g.z;
        foal.y = heightAt(g.x, g.z);
      }
      if (id.owner === state.activeId) events.push({ type: 'toast', key: 'toast.horse_foal' });
    }
  }
  for (const h of state.horses) {
    if (!h.mounted) continue;
    const id = life.ids[h.id];
    if (id && horseStage(horseAgeYears(state, id)) === 'foal') {
      h.mounted = false;
      state.player.mounted = false;
      events.push({ type: 'toast', key: 'toast.horse_foal_young' });
    }
  }
}

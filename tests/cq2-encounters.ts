/**
 * CQ2 (coord/QA.md COMBAT CQ2) — the real encounter matrix: every mob pack and every spawnable boss, played by the K5
 * balance simulator (tests/b1-balance-sim.ts: real tickMobs / tickBosses, a child with nets in Family, an adult with
 * an axe in Hardcore). Behaviour is watched in the real game (see `encounter`). What each creature actually DID, not what its data says:
 * notices, wind-ups per attack, strikes that landed, dodges, the modes it went through (flee, stagger, sleep, waiting
 * its turn), how many of a pack wound up at once, and how the encounter ended.
 * Tables: `node scripts/encounters.mjs` → docs/B1-ENCOUNTERS.md; claims pinned in tests/cq2-encounters.test.ts.
 */
import type { GameEvent, GameState } from '../shared/types.ts';
import { createGame } from '../shared/index.ts';
import { BOSS_DEFS, spawnBoss } from '../shared/combat/bosses.ts';
import { MOB_DEFS, ensureCombat, spawnMob } from '../shared/combat/mobs.ts';
import mobsData from '../data/mobs.json';
import { simBoss, simMob, SIM_MOBS, SPAWNABLE_BOSSES, type Cohort, type Mode } from './b1-balance-sim.ts';

export interface Encounter {
  id: string;
  kind: 'mob' | 'boss';
  mode: Mode;
  finished: boolean;
  seconds: number;
  /** Creatures in the encounter (pack size; 1 for a boss). */
  n: number;
  notices: number;
  /** Wind-ups per attack id (boss) or attack shape (mob). */
  telegraphs: Record<string, number>;
  /** Strikes that reached a member (Family: tiredness; Hardcore: health). */
  strikes: number;
  dodges: number;
  rests: number;
  knockouts: number;
  hpLost: number;
  itemsLost: number;
  /** Every mode the creature(s) were seen in, in first-seen order. */
  modes: string[];
  /** Most creatures of the encounter winding up / striking in the same tick. */
  maxBusy: number;
  /** Ticks in which some creature waited its turn (C-B1c). */
  waitTicks: number;
  /** How it ended: the end modes of the creatures, e.g. "calmed×3", "dissolve", "defeated". */
  outcome: string;
  /** Met at night (the creature spawns only at night). */
  night: boolean;
}

/**
 * K3: where the world really meets the creature. Night: the night spawner sends it (`spawn: 'night'`), or the spawn
 * zones list it only at night (murk_slug lives on the lake shore at night: met by day it melted before doing anything).
 */
export function metAtNight(id: string): boolean {
  if (MOB_DEFS[id]?.spawn === 'night') return true;
  const zones = (mobsData as unknown as { zones?: { day?: [string, number][]; night?: [string, number][] }[] }).zones ?? [];
  const day = zones.some((z) => z.day?.some(([m]) => m === id));
  const nightOnly = zones.some((z) => z.night?.some(([m]) => m === id));
  return nightOnly && !day;
}

/** Seconds of real-game play watched per encounter (the player stands still). */
export const WATCH = 20;

export const COHORTS: Record<Mode, Cohort> = {
  family: { level: 1, members: 1, mode: 'family', aim: 0.5, dodge: 0.2, cap: 300, bigPack: true },
  hardcore: { level: 5, members: 1, mode: 'hardcore', dodge: 0.5, cap: 300, bigPack: true },
};

/**
 * One encounter. Behaviour: the REAL game (createGame + tick, 20 Hz) for WATCH seconds — the largest pack (or the
 * boss) spawned 6 m from the player, who stands still; Jacqueline and the pet are sent away so only the creature acts.
 * Outcome and time: the K5 balance simulator (the member calms it / fights back from the start).
 */
export function encounter(id: string, kind: 'mob' | 'boss', mode: Mode): Encounter {
  const modes: string[] = [];
  const tele: Record<string, number> = {};
  let notices = 0;
  let strikes = 0;
  let dodges = 0;
  let maxBusy = 0;
  let waitTicks = 0;
  const night = kind === 'mob' ? metAtNight(id) : false;
  const g = createGame({ seed: 5 });
  const st = g.state;
  st.familyMode = mode === 'family';
  st.parental.hardcoreUnlocked = mode === 'hardcore';
  st.timeOfDay = night ? 0.95 : 0.5;
  st.resources = [];
  const jac = st.companions?.jacqueline as { controller?: string; mode?: string; x: number; z: number } | undefined;
  const p = st.player.position;
  if (jac) Object.assign(jac, { controller: 'ai', mode: 'wait', x: p.x - 60, z: p.z - 60 });
  if (st.pet) (st.pet as { task?: string; x?: number; z?: number }).task = 'idle';
  const c = ensureCombat(st);
  c.mobs = [];
  c.bosses = [];
  const env = { events: [] as GameEvent[], heightAt: g.heightAt };
  const uids = new Set<string>();
  if (kind === 'mob') {
    const def = MOB_DEFS[id]!;
    const n = Math.max(1, def.pack?.[1] ?? 1);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const m = spawnMob(st, id, p.x + 6 * Math.sin(a), p.z + 6 * Math.cos(a), env);
      if (m) uids.add(m.uid);
    }
  } else {
    const b = spawnBoss(st, id, p.x + 8, p.z, env, 0, 1);
    if (b) uids.add(b.uid);
  }
  const atkOf = (e: GameEvent) => (e.type === 'boss' ? e.attack ?? e.shape ?? '?' : e.type === 'mob' ? (e.shape ?? MOB_DEFS[e.mob]?.attack.shape ?? '?') : '?');
  const me = st.activeId;
  for (let t = 0; t < WATCH; t += 0.05) {
    g.tick(0.05);
    // keep the player standing where they are (no walking off, no knock-out drift)
    for (const e of g.drainEvents()) {
      if (e.type === 'fx' && e.name === 'hurt' && (e as { pid?: string }).pid === me) strikes++;
      if (e.type !== 'mob' && e.type !== 'boss') continue;
      if ((e.type === 'mob' ? e.mob : e.boss) !== id) continue;
      if (e.name === 'notice') notices++;
      else if (e.name === 'telegraph') tele[atkOf(e)] = (tele[atkOf(e)] ?? 0) + 1;
      else if (e.name === 'tire') strikes++;
      else if (e.name === 'dodged') dodges++;
    }
    const list: { uid: string; mode: string; wt?: 1 }[] = kind === 'mob' ? c.mobs.filter((m) => uids.has(m.uid)) : (c.bosses ?? []).filter((b) => uids.has(b.uid));
    let busy = 0;
    let waiting = false;
    for (const q of list) {
      if (!modes.includes(q.mode)) modes.push(q.mode);
      if (q.mode === 'telegraph' || q.mode === 'attack') busy++;
      if (q.wt) waiting = true;
    }
    maxBusy = Math.max(maxBusy, busy);
    if (waiting) waitTicks++;
  }
  // outcome: the balance simulator, the member acting from the start
  const ends = new Map<string, number>();
  let tracked: Set<string> | null = null;
  const observe = (s2: GameState) => {
    const all: { uid: string; mode: string }[] = kind === 'mob' ? (s2.combat?.mobs ?? []).filter((m) => m.id === id) : (s2.combat?.bosses ?? []).filter((b) => b.id === id);
    if (!tracked) tracked = new Set(all.map((q) => q.uid));
    for (const q of all) if (tracked.has(q.uid)) lastMode.set(q.uid, q.mode);
  };
  const lastMode = new Map<string, string>();
  const r = kind === 'mob' ? simMob(id, { ...COHORTS[mode], observe, night }) : simBoss(id, { ...COHORTS[mode], observe, night });
  for (const m of lastMode.values()) ends.set(m, (ends.get(m) ?? 0) + 1);
  const outcome = [...ends].map(([m, k]) => (k > 1 ? `${m}×${k}` : m)).join(' + ') || 'gone';
  return {
    id, kind, mode, finished: r.finished, seconds: r.seconds, n: uids.size, notices, telegraphs: tele, strikes, dodges,
    rests: r.rests, knockouts: r.knockouts, hpLost: r.hpLost, itemsLost: r.itemsLost, modes, maxBusy, waitTicks, outcome, night,
  };
}

/** Every creature × both modes. */
export function encounterMatrix(): Encounter[] {
  const out: Encounter[] = [];
  for (const id of SIM_MOBS) for (const m of ['family', 'hardcore'] as const) out.push(encounter(id, 'mob', m));
  for (const id of SPAWNABLE_BOSSES) for (const m of ['family', 'hardcore'] as const) out.push(encounter(id, 'boss', m));
  return out;
}

/** Behaviour fingerprint of a creature (both modes): what tells it apart from the others in play. */
export function fingerprint(f: Encounter, h: Encounter): string {
  const def = f.kind === 'mob' ? MOB_DEFS[f.id] : null;
  const atk = Object.keys({ ...f.telegraphs, ...h.telegraphs }).sort().join('/');
  const extra = ['flee', 'stagger', 'sleep'].filter((m) => f.modes.includes(m) || h.modes.includes(m)).join('/');
  return [f.kind, def?.role ?? (BOSS_DEFS[f.id]?.driver ?? ''), atk, extra, f.n, f.waitTicks + h.waitTicks > 0 ? 'turns' : ''].join('|');
}

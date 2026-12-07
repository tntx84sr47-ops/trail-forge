/**
 * B1 stage 2b C2 — mob tactics on top of the stage-1 state machine (mobs.ts). One tactic per `role` in
 * data/mobs.json. Deterministic, server-authoritative, memory in `m.k` (plain JSON).
 *
 * - flank (wolf): the first wolf of a pack holds the player's eye at 3.5 m, the others run to the sides and bite
 *   from there.
 * - charge (boar): the attack is a real rush along its line (7 m); ending at a tree = stunned 3 s.
 * - CQ2-f daylight temperament (temperament.ts): wolves shadow a group at 10 m; an unhit boar watches until you are close.
 * - steal (raven) / raid (raccoon): a raven pecks one resource out of the bag, a raccoon opens an unlocked crate at
 *   night; both run off and drop the loot where they land (or where they are calmed) — nothing is ever lost.
 * - dig (mole): digs under wooden foundations (Hardcore: damage through applyBuildingDamage; Family: only a mound).
 * - web (spider) / slime (slug): sticky patches that halve walking speed; fire and strong light burn them.
 * - circle (mist wisp), leap (shadow leaper), swoop (bat), fire_seek (light eater).
 * - ambush (pike, CQ2-c): still in the weeds, creeps in, one real lunge, then off to deep water for a while.
 * - skirt (eel, CQ2-c): slides along beside you at arm's length, then a short shock zone; it never lunges.
 * - Rust Crew: scout calls the crew (Family: then sits down sleepy, never attacks), archer keeps 15–25 m, arsonist
 *   goes for walls (Hardcore: burns; Family: soot only), drover leads tamed horses away (calm him → horse stays).
 * Family / Classic never take health from anyone: tactics only change where and when mobs attack.
 */
import type { GameState } from '../types.ts';
import { takeItem } from '../inventory.ts';
import { contentsOf } from '../container.ts';
import { hpOf } from '../building.ts';
import { applyBuildingDamage } from '../rights.ts';
import type { CombatEnv, CombatState, Light, MobDef, MobMode, MobState, Pl } from './mobs.ts';
import { gentle } from './rules.ts';
import { WOLF_SHADOW_R, boarWatches, wolfShy } from './temperament.ts';

export interface TacCtx {
  state: GameState;
  m: MobState;
  def: MobDef;
  env: CombatEnv;
  dt: number;
  awake: Pl[];
  sources: Light[];
  target: Pl | null;
  move: (x: number, z: number, speed: number, away?: boolean) => void;
  mode: (mode: MobMode) => void;
}
export interface Goal {
  x: number;
  z: number;
  speed: number;
  /** true = keep moving, do not start the attack yet. */
  hold: boolean;
  /** Move away from (x, z) instead of towards it (archer backing off). */
  away?: boolean;
}
export interface Tactic {
  /** Before the state machine; return true when the tactic handled this tick. */
  pre?(c: TacCtx): boolean;
  /** Where to go while approaching the target (instead of straight at it). */
  goal?(c: TacCtx, t: Pl, d: number): Goal | null;
  /** Attack window length (s), default 0.35. */
  attackDur?: number;
  /** Every tick of the attack window. */
  attackStep?(c: TacCtx): 'stagger' | 'rammed' | void;
  /** The telegraph just ended (the attack lands now). */
  onStrike?(c: TacCtx): void;
  /** The attack landed on this player. */
  onHit?(c: TacCtx, p: Pl): void;
  /** The mob noticed a player. */
  onNotice?(c: TacCtx): void;
  /** Calmed, dissolved or gone: give back what it carries. */
  onEnd?(state: GameState, m: MobState, env: CombatEnv): void;
}

const hyp = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);
const kNum = (m: MobState, key: string) => (typeof m.k?.[key] === 'number' ? (m.k![key] as number) : 0);
const kStr = (m: MobState, key: string) => (typeof m.k?.[key] === 'string' ? (m.k![key] as string) : '');
const mk = (m: MobState) => (m.k ??= {});
const ev = (c: { env: CombatEnv }, m: MobState, name: string, extra: Record<string, unknown> = {}) =>
  c.env.events.push({ type: 'mob', name, uid: m.uid, mob: m.id, x: m.x, z: m.z, yaw: m.yaw, ...extra } as never);

/** The bag of a member (the active one lives at the top level). */
export function bagOf(state: GameState, pid: string) {
  return pid === state.activeId ? state.inventory : state.slices?.[pid]?.inventory;
}
/** Resources a raven or raccoon may take: never tools, gear or quest items. */
export const STEALABLE = ['wood', 'stone', 'fiber', 'meat', 'hide', 'scrap', 'seed_fiber', 'bread', 'jerky', 'feed', 'flour', 'bone', 'plank', 'rope', 'cloth'];

/** Drops what the mob carries as a ground pile (picked up by walking over it, the usual drop rule). */
export function dropLoot(state: GameState, m: MobState, env: CombatEnv): void {
  const item = kStr(m, 'loot');
  if (!item) return;
  const qty = Math.max(1, kNum(m, 'qty'));
  const y = env.heightAt(m.x, m.z);
  (state.drops ??= []).push({ id: `ml${m.uid}_${state.tickNo ?? 0}`, item, qty, x: m.x, y, z: m.z, fx: m.x, fy: y + 1.5, fz: m.z, t: 0 });
  delete m.k!.loot;
  delete m.k!.qty;
  env.events.push({ type: 'mob', name: 'drop', uid: m.uid, mob: m.id, x: m.x, z: m.z, yaw: m.yaw, how: item });
}

/** Carrying loot: run away from everybody for 8 s, then land and drop it. */
function escape(c: TacCtx): boolean {
  if (!kStr(c.m, 'loot')) return false;
  const k = mk(c.m);
  k.run = kNum(c.m, 'run') + c.dt;
  const from = c.awake.reduce<Pl | null>((b, p) => (!b || hyp(p.pos.x, p.pos.z, c.m.x, c.m.z) < hyp(b.pos.x, b.pos.z, c.m.x, c.m.z) ? p : b), null);
  if (from) c.move(from.pos.x, from.pos.z, c.def.run, true);
  c.mode('approach');
  if ((k.run as number) >= 8) {
    dropLoot(c.state, c.m, c.env);
    k.run = 0;
    c.mode('idle');
  }
  return true;
}

/** Walk to a world object and work at it; returns true while busy with it. */
function seek(c: TacCtx, at: { x: number; z: number } | null, reach: number, work: () => void): boolean {
  if (!at) return false;
  const d = hyp(at.x, at.z, c.m.x, c.m.z);
  if (d > reach) {
    c.move(at.x, at.z, c.def.walk, false);
    c.mode('approach');
    return true;
  }
  c.m.yaw = Math.atan2(at.x - c.m.x, at.z - c.m.z);
  c.mode('attack');
  work();
  return true;
}

/** Players seen by this mob right now (idle roles prefer people over objects). */
const sees = (c: TacCtx) => c.awake.some((p) => hyp(p.pos.x, p.pos.z, c.m.x, c.m.z) < c.def.sight * 0.7);

/** Dash along the aim line during the attack window; a tree at the end = stunned. */
/** K4: a boar that rams a person who stood their ground stops at the body and reels this long (s); a tree stuns 3 s. */
export const RAM_STAGGER = 1;
/** K4: the boar's body (m) plus a person's, plus a hand's breadth: closer than this ahead of it = it hit the person. */
const RAM_REACH = 0.5 + 0.35 + 0.05;

function rush(c: TacCtx, dist: number, trees: boolean): 'stagger' | 'rammed' | void {
  const aim = c.m.aim;
  if (!aim) return;
  const yaw = c.m.yaw;
  const sp = dist / (TACTICS[c.def.role ?? '']?.attackDur ?? 0.35);
  const done = kNum(c.m, 'dash');
  if (done >= dist) return;
  const s = Math.min(sp * c.dt, dist - done);
  c.m.x += Math.sin(yaw) * s;
  c.m.z += Math.cos(yaw) * s;
  c.m.y = c.env.heightAt(c.m.x, c.m.z);
  mk(c.m).dash = done + s;
  if (trees && c.state.resources.some((r) => r.kind === 'tree' && r.hp > 0 && hyp(r.x, r.z, c.m.x, c.m.z) < 1.5)) {
    mk(c.m).dash = 0;
    ev(c, c.m, 'stunned');
    return 'stagger';
  }
  // K4: a charging boar (the tree-stunned rush) that meets a person still in its line hit something solid too
  if (trees) {
    for (const p of c.awake) {
      const dx = p.pos.x - c.m.x;
      const dz = p.pos.z - c.m.z;
      if (Math.hypot(dx, dz) < RAM_REACH && dx * Math.sin(yaw) + dz * Math.cos(yaw) > 0) {
        mk(c.m).dash = 0;
        ev(c, c.m, 'rammed');
        return 'rammed';
      }
    }
  }
}

/** CQ2-c pike: beyond this (m) it lies still or creeps; inside it closes and lunges. */
export const AMBUSH_NEAR = 4;
/** CQ2-c pike: creep speed as a share of its walk (a still fish edging closer). */
export const AMBUSH_CREEP = 0.4;
/** CQ2-c pike: seconds it swims off to deep water after a lunge (no second strike at once). */
export const PIKE_DEEP = 3;
/** CQ2-c pike: lunge length (m). */
export const PIKE_LUNGE = 2.5;
/** CQ2-c eel: it slides beside you at this distance (m) for SKIRT_SEC before the shock. */
export const SKIRT_R = 2.6;
export const SKIRT_SEC = 2.5;

export const TACTICS: Record<string, Tactic> = {
  flank: {
    goal(c, t) {
      // CQ2-f: in daylight wolves shadow a group at 10 m, circling, and never close in
      if (wolfShy(c.state, c.m, t, c.awake)) {
        const a = Math.atan2(c.m.x - t.pos.x, c.m.z - t.pos.z) + c.dt * 0.25;
        return { x: t.pos.x + Math.sin(a) * WOLF_SHADOW_R, z: t.pos.z + Math.cos(a) * WOLF_SHADOW_R, speed: c.def.walk, hold: true };
      }
      const pack = (c.state.combat?.mobs ?? []).filter((o) => o.id === c.m.id && o.target === t.id && o.mode !== 'calmed' && o.mode !== 'flee').sort((a, b) => (a.uid < b.uid ? -1 : 1));
      const i = pack.indexOf(c.m);
      if (pack.length < 2 || i < 0) return null;
      const lead = pack[0]!;
      if (i === 0) {
        // The distractor waits at 3.5 m in front until a flanker is in place (or 4 s pass).
        const ready = pack.slice(1).some((o) => kNum(o, 'flanked') > 0) || c.m.t > 4;
        if (ready) return null;
        const a = Math.atan2(c.m.x - t.pos.x, c.m.z - t.pos.z);
        return { x: t.pos.x + Math.sin(a) * 3.5, z: t.pos.z + Math.cos(a) * 3.5, speed: c.def.walk, hold: true };
      }
      const front = Math.atan2(lead.x - t.pos.x, lead.z - t.pos.z);
      const side = front + (i % 2 ? 1 : -1) * (Math.PI * 0.6);
      const fx = t.pos.x + Math.sin(side) * 2.2;
      const fz = t.pos.z + Math.cos(side) * 2.2;
      if (hyp(fx, fz, c.m.x, c.m.z) < 1.1 || c.m.t > 5) {
        mk(c.m).flanked = 1;
        return null;
      }
      return { x: fx, z: fz, speed: c.def.run, hold: true };
    },
  },
  charge: {
    // CQ2-f: in daylight an unprovoked boar stands its ground and watches until you come within 7 m
    goal: (c, t, d) => (boarWatches(c.state, c.m, d) ? { x: t.pos.x, z: t.pos.z, speed: 0, hold: true } : null),
    attackDur: 0.5,
    attackStep: (c) => rush(c, 7, true),
    onStrike: (c) => void (mk(c.m).dash = 0),
  },
  leap: {
    attackDur: 0.35,
    attackStep: (c) => rush(c, 3.5, false),
    onStrike: (c) => void (mk(c.m).dash = 0),
  },
  swoop: {
    attackDur: 0.35,
    attackStep: (c) => rush(c, 1.5, false),
    onStrike: (c) => void (mk(c.m).dash = 0),
  },
  ambush: {
    attackDur: 0.3,
    pre(c) {
      const left = kNum(c.m, 'deep');
      if (left <= 0 || c.m.mode === 'attack') return false;
      mk(c.m).deep = Math.max(0, left - c.dt);
      if (c.target) c.move(c.target.pos.x, c.target.pos.z, c.def.run, true);
      if (left - c.dt <= 0) {
        c.m.target = null;
        c.mode('idle');
        ev(c, c.m, 'deep');
      }
      return true;
    },
    // Still in the weeds: beyond AMBUSH_NEAR it only edges closer, slowly and facing you
    goal: (c, t, d) => (d > AMBUSH_NEAR ? { x: t.pos.x, z: t.pos.z, speed: c.def.walk * AMBUSH_CREEP, hold: true } : null),
    attackStep: (c) => rush(c, kNum(c.m, 'lunge') || PIKE_LUNGE, false),
    onStrike(c) {
      const k = mk(c.m);
      k.dash = 0;
      k.deep = PIKE_DEEP;
      // the lunge stops at the target (snaps short of you), never through you
      const t = c.target;
      k.lunge = t ? Math.min(PIKE_LUNGE, Math.max(0.5, hyp(t.pos.x, t.pos.z, c.m.x, c.m.z) - 0.6)) : PIKE_LUNGE;
    },
  },
  skirt: {
    goal(c, t, d) {
      if (d > SKIRT_R + 3 || kNum(c.m, 'skirt') > SKIRT_SEC) return null;
      mk(c.m).skirt = kNum(c.m, 'skirt') + c.dt;
      const a = Math.atan2(c.m.x - t.pos.x, c.m.z - t.pos.z) + c.dt * 0.6;
      return { x: t.pos.x + Math.sin(a) * SKIRT_R, z: t.pos.z + Math.cos(a) * SKIRT_R, speed: c.def.walk, hold: true };
    },
    onStrike: (c) => void (mk(c.m).skirt = 0),
  },
  circle: {
    goal(c, t, d) {
      // Orbit at 2.8 m for 2 s before the chill.
      if (d > 5 || kNum(c.m, 'orbit') > 2) return null;
      const k = mk(c.m);
      k.orbit = kNum(c.m, 'orbit') + c.dt;
      const a = Math.atan2(c.m.x - t.pos.x, c.m.z - t.pos.z) + c.dt * 1.4;
      return { x: t.pos.x + Math.sin(a) * 2.8, z: t.pos.z + Math.cos(a) * 2.8, speed: c.def.run, hold: true };
    },
    onStrike: (c) => void (mk(c.m).orbit = 0),
  },
  steal: {
    pre: (c) => escape(c),
    onHit(c, p) {
      if (kStr(c.m, 'loot')) return;
      const bag = bagOf(c.state, p.id);
      const row = bag?.find((r) => STEALABLE.includes(r.id) && r.qty > 0);
      if (!bag || !row || !takeItem(bag, row.id, 1)) return;
      Object.assign(mk(c.m), { loot: row.id, qty: 1, run: 0 });
      c.env.events.push({ type: 'mob', name: 'steal', uid: c.m.uid, mob: c.m.id, x: c.m.x, z: c.m.z, yaw: c.m.yaw, how: row.id, pid: p.id } as never);
    },
    onEnd: dropLoot,
  },
  raid: {
    pre(c) {
      if (escape(c)) return true;
      if (c.m.mode !== 'idle' && c.m.mode !== 'approach' && c.m.mode !== 'attack') return false;
      if (sees(c) || !(c.state.timeOfDay < 0.22 || c.state.timeOfDay > 0.78)) return false;
      const crate = (c.state.builds ?? []).filter((b) => b.id === 'crate' && !b.locked && contentsOf(b).some((r) => STEALABLE.includes(r.id) && r.qty > 0) && hyp(b.x, b.z, c.m.x, c.m.z) < 25).sort((a, b) => hyp(a.x, a.z, c.m.x, c.m.z) - hyp(b.x, b.z, c.m.x, c.m.z))[0];
      if (!crate) return false;
      return seek(c, crate, 1.6, () => {
        const k = mk(c.m);
        k.work = kNum(c.m, 'work') + c.dt;
        if ((k.work as number) < 2) return;
        k.work = 0;
        const rows = contentsOf(crate);
        const row = rows.find((r) => STEALABLE.includes(r.id) && r.qty > 0);
        if (!row || !takeItem(rows, row.id, 1)) return;
        Object.assign(k, { loot: row.id, qty: 1, run: 0 });
        ev(c, c.m, 'steal', { how: row.id });
      });
    },
    onHit(c, p) {
      TACTICS.steal!.onHit!(c, p);
    },
    onEnd: dropLoot,
  },
  dig: {
    pre(c) {
      if (c.m.mode !== 'idle' && c.m.mode !== 'approach' && c.m.mode !== 'attack') return false;
      if (sees(c)) return false;
      const f = (c.state.builds ?? []).filter((b) => b.id === 'foundation' && b.mat === 'wood' && !b.landmark && hyp(b.x, b.z, c.m.x, c.m.z) < 30).sort((a, b) => hyp(a.x, a.z, c.m.x, c.m.z) - hyp(b.x, b.z, c.m.x, c.m.z))[0];
      if (!f) return false;
      return seek(c, f, 1.4, () => {
        const k = mk(c.m);
        k.work = kNum(c.m, 'work') + c.dt;
        if ((k.work as number) < 1) return;
        k.work = 0;
        // Family: only a mound of earth (buildings are never damaged by mobs there). Hardcore: the shared damage rule.
        if (!gentle(c.state)) {
          const box = { hp: hpOf(f), landmark: f.landmark };
          applyBuildingDamage(box, 3, false, 1);
          f.hp = box.hp;
        }
        ev(c, c.m, 'dig', { how: f.uid });
      });
    },
  },
  web: {
    onStrike(c) {
      if (c.m.aim) addPatch(c.state, c.m.aim.x, c.m.aim.z, 'web', 20);
    },
  },
  slime: {
    pre(c) {
      const k = mk(c.m);
      k.trail = kNum(c.m, 'trail') + c.dt;
      if ((k.trail as number) >= 2 && (c.m.mode === 'approach' || c.m.mode === 'idle')) {
        k.trail = 0;
        addPatch(c.state, c.m.x, c.m.z, 'slime', 8);
      }
      return false;
    },
  },
  fire_seek: {
    pre(c) {
      if (c.m.mode !== 'idle' || sees(c)) return false;
      const f = (c.state.builds ?? []).find((b) => b.id === 'campfire' && hyp(b.x, b.z, c.m.x, c.m.z) < 30);
      return seek(c, f ?? null, 2.5, () => undefined);
    },
  },
  scout: {
    onNotice(c) {
      // Calls every idle crew member within 40 m onto the same target.
      for (const o of c.state.combat?.mobs ?? []) {
        if (o === c.m || !o.id.startsWith('artel_') || o.mode !== 'idle' || hyp(o.x, o.z, c.m.x, c.m.z) > 40) continue;
        o.target = c.m.target;
        o.mode = 'notice';
        o.t = 0;
      }
      ev(c, c.m, 'call');
      if (gentle(c.state)) mk(c.m).sleepy = 1;
    },
    pre(c) {
      // Family: after the call the scout sits down, sleepy, and never attacks.
      if (!gentle(c.state) || !kNum(c.m, 'sleepy') || c.m.mode === 'sleep' || c.m.mode === 'idle') return false;
      if (c.m.mode === 'approach' || c.m.mode === 'telegraph' || c.m.mode === 'notice') {
        c.mode('sleep');
        return true;
      }
      return false;
    },
  },
  archer: {
    goal(c, t, d) {
      // Keeps 15–25 m: backs off when closer, closes in when farther, shoots in between.
      if (d < 15) return { x: t.pos.x, z: t.pos.z, speed: c.def.run, hold: true, away: true };
      if (d > 25) return { x: t.pos.x, z: t.pos.z, speed: c.def.run, hold: true };
      return null;
    },
  },
  arsonist: {
    pre(c) {
      if (c.m.mode !== 'idle' && c.m.mode !== 'approach' && c.m.mode !== 'attack') return false;
      if (sees(c)) return false;
      const w = (c.state.builds ?? []).filter((b) => (b.id === 'wall' || b.id === 'door' || b.id === 'gate') && !b.landmark && hyp(b.x, b.z, c.m.home.x, c.m.home.z) < 35).sort((a, b) => hyp(a.x, a.z, c.m.x, c.m.z) - hyp(b.x, b.z, c.m.x, c.m.z))[0];
      if (!w) return false;
      return seek(c, w, 6, () => {
        const k = mk(c.m);
        k.work = kNum(c.m, 'work') + c.dt;
        if ((k.work as number) < 3) return;
        k.work = 0;
        if (!gentle(c.state)) {
          const box = { hp: hpOf(w), landmark: w.landmark };
          applyBuildingDamage(box, 15, false, 1);
          w.hp = box.hp;
        }
        ev(c, c.m, gentle(c.state) ? 'soot' : 'burn', { how: w.uid });
      });
    },
  },
  drover: {
    // CQ2-e2: the lasso loop tangles your feet — a short rope patch (the net kind) halves walking speed for 1.5 s
    onHit: (c, p) => addPatch(c.state, p.pos.x, p.pos.z, 'net', DROVER_TANGLE_SEC),
    pre(c) {
      const k = mk(c.m);
      const hid = kStr(c.m, 'horse');
      const led = hid ? c.state.horses.find((h) => h.id === hid) : undefined;
      if (led) {
        // Lead the horse away from the nearest member.
        const from = c.awake.reduce<Pl | null>((b, p) => (!b || hyp(p.pos.x, p.pos.z, c.m.x, c.m.z) < hyp(b.pos.x, b.pos.z, c.m.x, c.m.z) ? p : b), null);
        if (from && hyp(from.pos.x, from.pos.z, c.m.x, c.m.z) < 40) c.move(from.pos.x, from.pos.z, c.def.walk * 1.2, true);
        led.x = c.m.x - Math.sin(c.m.yaw) * 2;
        led.z = c.m.z - Math.cos(c.m.yaw) * 2;
        led.y = c.env.heightAt(led.x, led.z);
        led.yaw = c.m.yaw;
        c.mode('approach');
        return true;
      }
      if (c.m.mode !== 'idle' && c.m.mode !== 'approach' && c.m.mode !== 'attack') return false;
      if (sees(c)) return false;
      const h = c.state.horses.filter((x) => x.tamed && !x.mounted && hyp(x.x, x.z, c.m.x, c.m.z) < 40).sort((a, b) => hyp(a.x, a.z, c.m.x, c.m.z) - hyp(b.x, b.z, c.m.x, c.m.z))[0];
      if (!h) return false;
      return seek(c, h, 2, () => {
        k.horse = h.id;
        ev(c, c.m, 'horse_taken', { how: h.id });
      });
    },
    onEnd(_state, m, env) {
      const hid = kStr(m, 'horse');
      if (!hid) return;
      delete m.k!.horse;
      env.events.push({ type: 'mob', name: 'horse_back', uid: m.uid, mob: m.id, x: m.x, z: m.z, yaw: m.yaw, how: hid });
    },
  },
  brawler: {},
};

// ── sticky patches (spider webs, slug slime, CQ2-e2 a thrown net) ───────────────────────────
export const PATCH_R = 1.5;
/** CQ2-e2: the drover's lasso tangles for this long (s). */
export const DROVER_TANGLE_SEC = 1.5;
export const PATCH_MAX = 10;
export interface Patch {
  x: number;
  z: number;
  t: number;
  kind: 'web' | 'slime' | 'net';
}
type WithPatches = CombatState & { webs?: Patch[]; last?: Record<string, { x: number; z: number }> };

export function addPatch(state: GameState, x: number, z: number, kind: Patch['kind'], t: number): void {
  const c = state.combat as WithPatches | undefined;
  if (!c) return;
  const list = (c.webs ??= []);
  if (list.some((w) => hyp(w.x, w.z, x, z) < 0.8)) return;
  list.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, t, kind });
  while (list.length > PATCH_MAX) list.shift();
}

/**
 * Patches age out, fire and strong light burn webs (slime just dries), and a member standing in one keeps only
 * half of the step they took this tick (walking speed ×0.5, no change to the movement code).
 */
export function tickPatches(state: GameState, players: readonly Pl[], sources: readonly Light[], dt: number, env: CombatEnv): void {
  const c = state.combat as WithPatches | undefined;
  if (!c) return;
  const last = (c.last ??= {});
  const list = c.webs ?? [];
  for (let i = list.length - 1; i >= 0; i--) {
    const w = list[i]!;
    w.t -= dt;
    const burnt = w.kind === 'web' && sources.some((s) => (s.k ?? 1) >= 1 && hyp(s.x, s.z, w.x, w.z) < s.r * 0.6);
    if (w.t <= 0 || burnt) {
      list.splice(i, 1);
      if (burnt) env.events.push({ type: 'mob', name: 'web_burn', uid: 'web', mob: 'harvestman_spider', x: w.x, z: w.z, yaw: 0 });
    }
  }
  for (const p of players) {
    const prev = last[p.id];
    if (prev && list.some((w) => hyp(w.x, w.z, p.pos.x, p.pos.z) < PATCH_R)) {
      const dx = p.pos.x - prev.x;
      const dz = p.pos.z - prev.z;
      if (Math.hypot(dx, dz) < 2) {
        p.pos.x -= dx * 0.5;
        p.pos.z -= dz * 0.5;
      }
    }
    last[p.id] = { x: p.pos.x, z: p.pos.z };
  }
  if (list.length === 0) delete c.webs;
}

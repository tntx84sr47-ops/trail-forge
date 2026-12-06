/**
 * C-A4 — mob and boss bodies on WORLD's physics adapter (shared/physics/jolt-world.ts) in the room server.
 *
 * The combat rules (mobs.ts, bosses.ts, tactics.ts) decide where a creature wants to go each tick and write its new
 * x/z; before this nothing stopped a wolf from running through a tree trunk, a boulder or a village house. Now, in a
 * room with physics on (RoomSimOpts.mobPhys), after each rules step:
 * - the step's motion of every awake creature becomes a wanted velocity for a Jolt CharacterVirtual capsule, which
 *   slides along trunks, rocks and finished village buildings; the result is written back to x/z (y stays the rules'
 *   ground height, so the drawn creature never floats above a coarse heightfield cell);
 * - budget: at most PHYS_BUDGET bodies, nearest to an online player first; the rest keep the plain rules motion;
 * - sleep: a creature that has not moved for SLEEP_AFTER seconds leaves the world (no cost) and wakes when the rules
 *   move it again; a big jump (respawn, leash snap, spawn) is a teleport, never swept;
 * - the terrain heightfield and the statics live in a WINDOW-metre square around the players and slide with them.
 * Players are swept by WORLD's pass (RoomSimOpts.phys, shared/physics/room-phys.ts). C-A4 stage 3: with Jolt preloaded
 * the room has ONE world — this one — and WORLD's pass sweeps players into it (`physWorld`); characters do not collide
 * with each other (CharacterVirtual, no inner bodies), only with the statics. Mob character ids are `m:<uid>` so they
 * never clash with player ids. Nothing is persisted: the world rebuilds from the state.
 */
import type { GameState } from '../types.ts';
import { createPhysWorld, createPhysWorldSync, joltLoaded, type PhysWorld } from '../physics/jolt-world.ts';
import { villageSolids } from '../world/village-solids.ts';
import { bossesOf } from './bosses.ts';
import { ensureCombat, playersOf } from './mobs.ts';

/** Character id of a creature in a world shared with players. */
const cid = (uid: string) => `m:${uid}`;

export const PHYS_BUDGET = 150;
export const SLEEP_AFTER = 1;
/** Side of the terrain / statics window (m) and its heightfield cell (m). */
export const WINDOW = 128;
export const CELL = 2;
/** Seconds between static re-syncs (trees felled, houses finished) while the window stays put. */
export const RESYNC_SEC = 2;
/** Motion below this (m/s) counts as standing still. */
const STILL_V = 0.05;
/** A move longer than this in one step is a teleport (respawn, leash snap), not a run. */
const TELEPORT = 3;

const MOB_R = 0.4;
const MOB_H = 1.4;
const BOSS_R = 1.1;
const BOSS_H = 3;

interface Mover {
  uid: string;
  x: number;
  z: number;
  boss: boolean;
  /** Ground the creature is not moving on (calmed, captured, finished): never a body. */
  idle: boolean;
}

function movers(state: GameState): Mover[] {
  const out: Mover[] = [];
  for (const m of ensureCombat(state).mobs) out.push({ uid: m.uid, x: m.x, z: m.z, boss: false, idle: m.mode === 'calmed' || m.mode === 'dissolve' || m.mode === 'sleep' });
  for (const b of bossesOf(state)) out.push({ uid: b.uid, x: b.x, z: b.z, boss: true, idle: b.mode === 'calmed' || b.mode === 'defeated' });
  return out;
}

export interface PhysStats {
  bodies: number;
  awake: number;
  asleep: number;
  corrected: number;
  windowMoves: number;
  statics: number;
}

interface Body {
  still: number;
  inWorld: boolean;
  boss: boolean;
}

/** What RoomSim needs from a physics hook (room-sim imports only this type). */
export interface PhysHook {
  readonly stats: PhysStats;
  mark(state: GameState): void;
  apply(state: GameState, dt: number, heightAt: (x: number, z: number) => number): void;
  dispose(): void;
}

export class MobPhysics implements PhysHook {
  readonly stats: PhysStats = { bodies: 0, awake: 0, asleep: 0, corrected: 0, windowMoves: 0, statics: 0 };
  private readonly bodies = new Map<string, Body>();
  private readonly statics = new Map<string, number>();
  private hf = -1;
  private cx = NaN;
  private cz = NaN;
  private before = new Map<string, { x: number; z: number }>();
  private resync = 0;

  private constructor(private readonly world: PhysWorld) {}

  /** C-A4 stage 3: the Jolt world, to share with WORLD's player pass (createRoomPhys(game, { world })). This owns it. */
  get physWorld(): PhysWorld {
    return this.world;
  }

  static async create(): Promise<MobPhysics> {
    return new MobPhysics(await createPhysWorld(2048));
  }

  /** Synchronous when Jolt is already loaded (`await preloadRoomPhys()`), so a room is physical from tick 0; else null. */
  static createSync(): MobPhysics | null {
    return joltLoaded() ? new MobPhysics(createPhysWorldSync(2048)) : null;
  }

  /** Call before a rules step: remembers where each creature stood. */
  mark(state: GameState): void {
    this.before = new Map(movers(state).map((m) => [m.uid, { x: m.x, z: m.z }]));
  }

  /** Call after a rules step of `dt` seconds: sweeps the step's motion through the physics world and writes it back. */
  apply(state: GameState, dt: number, heightAt: (x: number, z: number) => number): void {
    if (this.broken) return;
    try {
      this.applyStep(state, dt, heightAt);
    } catch (e) {
      // Jolt aborted (e.g. its WASM heap is full): stop sweeping, keep the rules' motion; the room never breaks
      this.broken = true;
      console.warn('[mob-physics] disabled for this room:', String((e as Error)?.message ?? e));
    }
  }

  /** True once Jolt failed in this room (rules-only from then on). */
  broken = false;

  private applyStep(state: GameState, dt: number, heightAt: (x: number, z: number) => number): void {
    const players = playersOf(state);
    if (!players.length || dt <= 0) return;
    this.slideWindow(state, players, heightAt);
    // felled trees, quarried stones and newly finished houses: re-sync the statics every RESYNC_SEC
    if ((this.resync += dt) >= RESYNC_SEC) {
      this.resync = 0;
      this.syncStatics(state, heightAt);
    }
    const half = WINDOW / 2 - 4;
    const near = (x: number, z: number) => Math.abs(x - this.cx) < half && Math.abs(z - this.cz) < half;
    const dist = (x: number, z: number) => Math.min(...players.map((p) => Math.hypot(p.pos.x - x, p.pos.z - z)));
    const list = movers(state).filter((m) => !m.idle && near(m.x, m.z));
    list.sort((a, b) => dist(a.x, a.z) - dist(b.x, b.z) || (a.uid < b.uid ? -1 : 1));
    const chosen = list.slice(0, PHYS_BUDGET);
    const keep = new Set(chosen.map((m) => m.uid));
    for (const [uid, b] of this.bodies) if (!keep.has(uid)) this.drop(uid, b);
    const mobs = new Map(ensureCombat(state).mobs.map((m) => [m.uid, m] as const));
    const bosses = new Map(bossesOf(state).map((b) => [b.uid, b] as const));
    let awake = 0;
    let corrected = 0;
    for (const m of chosen) {
      const p0 = this.before.get(m.uid);
      let b = this.bodies.get(m.uid);
      if (!b) this.bodies.set(m.uid, (b = { still: 0, inWorld: false, boss: m.boss }));
      if (!p0) continue; // spawned this step: first tracked next step
      const dx = m.x - p0.x;
      const dz = m.z - p0.z;
      const step = Math.hypot(dx, dz);
      if (step / dt < STILL_V) {
        b.still += dt;
        if (b.inWorld && b.still >= SLEEP_AFTER) {
          this.world.removeCharacter(cid(m.uid));
          b.inWorld = false;
        }
        continue;
      }
      b.still = 0;
      if (step > TELEPORT) {
        if (b.inWorld) this.world.setCharacterPosition(cid(m.uid), m.x, heightAt(m.x, m.z), m.z);
        continue;
      }
      if (!b.inWorld) {
        this.world.addCharacter(cid(m.uid), p0.x, heightAt(p0.x, p0.z) + 0.05, p0.z, b.boss ? BOSS_R : MOB_R, b.boss ? BOSS_H : MOB_H);
        b.inWorld = true;
      }
      const r = this.world.moveCharacter(cid(m.uid), dx / dt, dz / dt, dt);
      awake++;
      const off = Math.hypot(r.x - m.x, r.z - m.z);
      if (off > 0.01) corrected++;
      const o = m.boss ? bosses.get(m.uid) : mobs.get(m.uid);
      if (o) {
        o.x = r.x;
        o.z = r.z;
        o.y = heightAt(r.x, r.z);
      }
      // keep the capsule on the rules' ground so it never drifts off a coarse heightfield cell
      if (Math.abs(r.y - heightAt(r.x, r.z)) > 0.6) this.world.setCharacterPosition(cid(m.uid), r.x, heightAt(r.x, r.z) + 0.05, r.z);
    }
    let inWorld = 0;
    for (const b of this.bodies.values()) if (b.inWorld) inWorld++;
    Object.assign(this.stats, { bodies: inWorld, awake, asleep: this.bodies.size - inWorld, corrected, statics: this.statics.size });
  }

  dispose(): void {
    this.world.dispose();
    this.bodies.clear();
    this.statics.clear();
  }

  private drop(uid: string, b: Body) {
    if (b.inWorld) this.world.removeCharacter(cid(uid));
    this.bodies.delete(uid);
  }

  private slideWindow(state: GameState, players: ReturnType<typeof playersOf>, heightAt: (x: number, z: number) => number) {
    let sx = 0;
    let sz = 0;
    for (const p of players) {
      sx += p.pos.x;
      sz += p.pos.z;
    }
    const mx = sx / players.length;
    const mz = sz / players.length;
    if (Number.isFinite(this.cx) && Math.abs(mx - this.cx) < WINDOW / 4 && Math.abs(mz - this.cz) < WINDOW / 4) return;
    // snap the window to the cell grid so the heightfield samples land on the same spots every time
    this.cx = Math.round(mx / CELL) * CELL;
    this.cz = Math.round(mz / CELL) * CELL;
    if (this.hf >= 0) this.world.removeBody(this.hf);
    this.hf = this.world.addHeightfield(this.cx - WINDOW / 2, this.cz - WINDOW / 2, CELL, WINDOW / CELL + 1, heightAt);
    this.stats.windowMoves++;
    this.syncStatics(state, heightAt);
  }

  /** Trees, stones and finished village buildings inside the window as static bodies (rebuilt when the window moves). */
  private syncStatics(state: GameState, heightAt: (x: number, z: number) => number) {
    const half = WINDOW / 2;
    const inside = (x: number, z: number) => Math.abs(x - this.cx) < half && Math.abs(z - this.cz) < half;
    const want = new Map<string, () => number>();
    for (const r of state.resources ?? []) {
      if (r.hp <= 0 || !inside(r.x, r.z)) continue;
      if (r.kind === 'tree') want.set(`r:${r.id}`, () => this.world.addStaticCylinder(r.x, heightAt(r.x, r.z) - 0.5, r.z, 0.35, 5.5));
      else if (r.kind === 'stone') want.set(`r:${r.id}`, () => this.world.addStaticCylinder(r.x, heightAt(r.x, r.z) - 0.5, r.z, 0.6, 1.5));
    }
    for (const v of state.villages ?? []) {
      if (!inside(v.center.x, v.center.z) && Math.hypot(v.center.x - this.cx, v.center.z - this.cz) > half + v.radius) continue;
      for (const c of villageSolids(v).list) {
        if (!inside(c.x, c.z)) continue;
        want.set(`v:${v.id}:${c.x.toFixed(1)},${c.z.toFixed(1)}`, () => this.world.addStaticCylinder(c.x, heightAt(c.x, c.z) - 0.5, c.z, c.r, 5));
      }
    }
    for (const [k, id] of this.statics) {
      if (want.has(k)) continue;
      this.world.removeBody(id);
      this.statics.delete(k);
    }
    for (const [k, add] of want) if (!this.statics.has(k)) this.statics.set(k, add());
  }
}

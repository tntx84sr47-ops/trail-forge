/**
 * WORLD W-A3 stage c: the hero on Jolt (CharacterVirtual) behind ?phys=1. Three-free logic over shared/physics.
 *
 * The game still moves the hero as before (input, speed, jump, swimming, riding); this pass then sweeps that same
 * step through Jolt and keeps only where the capsule could really go on x / z: walls of finished buildings, tree trunks
 * and rocks now stop the hero (sliding along them) instead of letting them walk through. Height stays the game's
 * (terrain + foot, jumps, water) so nothing else changes. Off (no flag) it does nothing and Jolt is never loaded.
 *
 * Window: a 160 m heightfield (1 m cells) and the static bodies inside it follow the hero, rebuilt when the hero is
 * 50 m from its centre or every 3 s if trees were felled or buildings finished.
 */
import type { Game } from '@shared/index.ts';
import { createPhysWorld, type PhysWorld } from '@shared/physics/jolt-world.ts';
import { SOLID_R } from '@shared/world/village-solids.ts';

const WIN = 160;
const CELL = 1;
const REBUILD_AT = 50;
const STATIC_EVERY = 3;
const TREE_R = 0.32;
const ROCK_R = 0.75;
/** A jump this long (travel, respawn, teleport) re-places the capsule instead of sweeping it. */
const TELEPORT_M = 4;

export interface HeroPhysStats {
  on: boolean;
  ready: boolean;
  bodies: number;
  rebuilds: number;
  /** Mean cost of a hero sweep over the last second, µs. */
  stepUs: number;
  /** Metres of wanted movement Jolt took away (blocked) since start. */
  blockedM: number;
  error: string | null;
}

export interface HeroPhys {
  readonly stats: HeroPhysStats;
  /** Call right after game.tick(dt). */
  update(dt: number): void;
  dispose(): void;
}

export function physFlag(search: string): boolean {
  return /[?&]phys=1\b/.test(search);
}

export function createHeroPhys(game: () => Game, enabled: boolean): HeroPhys {
  const stats: HeroPhysStats = { on: enabled, ready: false, bodies: 0, rebuilds: 0, stepUs: 0, blockedM: 0, error: null };
  if (!enabled) return { stats, update() {}, dispose() {} };
  let world: PhysWorld | null = null;
  let hf = 0;
  let statics: number[] = [];
  let cx = Number.NaN;
  let cz = Number.NaN;
  let staticT = 0;
  let staticSig = '';
  let last: { x: number; z: number } | null = null;
  let usSum = 0;
  let usN = 0;
  let usT = 0;
  let disposed = false;

  createPhysWorld()
    .then((w) => {
      if (disposed) return w.dispose();
      world = w;
      stats.ready = true;
    })
    .catch((e: unknown) => {
      stats.error = String(e);
      console.warn('phys: Jolt failed to load, hand collision stays', e);
    });

  const sig = (g: Game): string => {
    // what the static set depends on: standing trees / rocks and finished buildings in the window
    let s = 0;
    for (const r of g.state.resources) if (r.hp > 0 && Math.abs(r.x - cx) < WIN / 2 && Math.abs(r.z - cz) < WIN / 2) s = (s * 31 + r.x * 7 + r.z) | 0;
    for (const v of g.state.villages) for (const b of v.buildings) if (b.stage === 'done') s = (s * 17 + b.x + b.z * 3) | 0;
    return String(s);
  };

  const buildStatics = (g: Game) => {
    const w = world!;
    for (const id of statics) w.removeBody(id);
    statics = [];
    const inWin = (x: number, z: number) => Math.abs(x - cx) < WIN / 2 && Math.abs(z - cz) < WIN / 2;
    for (const v of g.state.villages) {
      for (const b of v.buildings) {
        const r = SOLID_R[b.type];
        if (b.stage !== 'done' || !r || !inWin(b.x, b.z)) continue;
        statics.push(w.addStaticCylinder(b.x, g.heightAt(b.x, b.z) - 1, b.z, r, 8));
      }
    }
    for (const n of g.state.resources) {
      if (n.hp <= 0 || !inWin(n.x, n.z)) continue;
      if (n.kind === 'tree') statics.push(w.addStaticCylinder(n.x, g.heightAt(n.x, n.z) - 0.5, n.z, TREE_R, 7));
      else if (n.kind === 'stone') statics.push(w.addStaticSphere(n.x, g.heightAt(n.x, n.z), n.z, ROCK_R));
    }
    staticSig = sig(g);
    stats.bodies = w.bodyCount;
  };

  const rebuild = (g: Game, x: number, z: number) => {
    const w = world!;
    if (hf) w.removeBody(hf);
    cx = x;
    cz = z;
    hf = w.addHeightfield(cx - WIN / 2, cz - WIN / 2, CELL, WIN / CELL + 1, g.heightAt);
    buildStatics(g);
    stats.rebuilds++;
  };

  return {
    stats,
    update(dt) {
      if (!world || !(dt > 0)) return;
      const g = game();
      const p = g.state.player;
      const pos = p.position;
      const foot = p.crouching ? 0.7 : 1.0;
      if (!(Math.abs(pos.x - cx) < REBUILD_AT && Math.abs(pos.z - cz) < REBUILD_AT)) {
        rebuild(g, pos.x, pos.z);
        world.addCharacter('hero', pos.x, pos.y - foot + 0.05, pos.z);
        last = { x: pos.x, z: pos.z };
        return;
      }
      staticT += dt;
      if (staticT > STATIC_EVERY) {
        staticT = 0;
        if (sig(g) !== staticSig) buildStatics(g);
      }
      // riding or swimming: the game's own rules; just keep the capsule with the hero
      const free = !p.mounted && !p.swimming && !p.inWater; // a respawn moves the hero > TELEPORT_M: re-placed below
      if (!last || !free || Math.hypot(pos.x - last.x, pos.z - last.z) > TELEPORT_M) {
        world.setCharacterPosition('hero', pos.x, pos.y - foot + 0.05, pos.z);
        last = { x: pos.x, z: pos.z };
        return;
      }
      const wantX = pos.x - last.x;
      const wantZ = pos.z - last.z;
      const t0 = performance.now();
      const s = world.moveCharacter('hero', wantX / dt, wantZ / dt, dt);
      usSum += (performance.now() - t0) * 1000;
      usN++;
      usT += dt;
      if (usT > 1) {
        stats.stepUs = Math.round(usSum / Math.max(1, usN));
        usSum = usN = usT = 0;
      }
      const lost = Math.hypot(wantX, wantZ) - Math.hypot(s.x - last.x, s.z - last.z);
      if (lost > 0) stats.blockedM += lost;
      pos.x = s.x;
      pos.z = s.z;
      // never leave the capsule buried or floating against the game's ground (steep v2 terrain, a jump landing)
      if (Math.abs(s.y - (pos.y - foot)) > 0.8 && p.grounded) world.setCharacterPosition('hero', pos.x, pos.y - foot + 0.05, pos.z);
      last = { x: pos.x, z: pos.z };
    },
    dispose() {
      disposed = true;
      world?.dispose();
      world = null;
    },
  };
}

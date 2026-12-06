/**
 * WORLD W-A3 (Physics P1): the collision pass shared by the web client (hero behind ?phys=1) and the room server.
 *
 * The game still moves every character as before (input, speed, jump, swimming, riding); this pass then sweeps that
 * same step through Jolt and keeps only where the capsule could really go on x / z: walls of finished buildings, tree
 * trunks and rocks stop the character (sliding along them) instead of letting it walk through. Height stays the game's
 * (terrain + foot, jumps, water), so nothing else changes.
 *
 * Each tracked character has its own window: a 160 m heightfield (1 m cells) and the static bodies inside it, rebuilt
 * when the character is 50 m from the window centre, or every 3 s if trees were felled or buildings finished.
 */
import type { Game } from '../index.ts';
import { SOLID_R } from '../world/village-solids.ts';
import type { PhysWorld } from './jolt-world.ts';
import { nudgeSerial } from '../world/unstick.ts';

const WIN = 160;
const CELL = 1;
const REBUILD_AT = 50;
const STATIC_EVERY = 3;
const TREE_R = 0.32;
const ROCK_R = 0.75;
/** A jump this long (travel, respawn, teleport) re-places the capsule instead of sweeping it. */
export const TELEPORT_M = 4;

type Body = Game['state']['player'];

export interface SweepStats {
  bodies: number;
  rebuilds: number;
  /** Mean cost of one character sweep over the last second, µs. */
  stepUs: number;
  /** Metres of wanted movement Jolt took away (blocked) since start, all characters. */
  blockedM: number;
}

interface Track {
  hf: number;
  statics: number[];
  cx: number;
  cz: number;
  staticT: number;
  staticSig: string;
  last: { x: number; z: number } | null;
  /** unstick nudges seen (W-A4): a new one re-places the capsule. */
  nudge: number;
}

export interface Sweeper {
  readonly stats: SweepStats;
  /** Call right after the game moved `body` by one step of dt seconds. Mutates body.position x / z. */
  sweep(g: Game, id: string, body: Body, dt: number): void;
  /** Forget a character (left the room): its capsule and window bodies go. */
  drop(id: string): void;
  readonly tracked: string[];
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export function createSweeper(world: PhysWorld): Sweeper {
  const stats: SweepStats = { bodies: 0, rebuilds: 0, stepUs: 0, blockedM: 0 };
  const tracks = new Map<string, Track>();
  let usSum = 0;
  let usN = 0;
  let usT = 0;

  const inWin = (t: Track, x: number, z: number) => Math.abs(x - t.cx) < WIN / 2 && Math.abs(z - t.cz) < WIN / 2;

  const sig = (g: Game, t: Track): string => {
    // what the static set depends on: standing trees / rocks and finished buildings in the window
    let s = 0;
    for (const r of g.state.resources) if (r.hp > 0 && inWin(t, r.x, r.z)) s = (s * 31 + r.x * 7 + r.z) | 0;
    for (const v of g.state.villages) for (const b of v.buildings) if (b.stage === 'done') s = (s * 17 + b.x + b.z * 3) | 0;
    return String(s);
  };

  const buildStatics = (g: Game, t: Track) => {
    for (const id of t.statics) world.removeBody(id);
    t.statics = [];
    for (const v of g.state.villages) {
      for (const b of v.buildings) {
        const r = SOLID_R[b.type];
        if (b.stage !== 'done' || !r || !inWin(t, b.x, b.z)) continue;
        t.statics.push(world.addStaticCylinder(b.x, g.heightAt(b.x, b.z) - 1, b.z, r, 8));
      }
    }
    for (const n of g.state.resources) {
      if (n.hp <= 0 || !inWin(t, n.x, n.z)) continue;
      if (n.kind === 'tree') t.statics.push(world.addStaticCylinder(n.x, g.heightAt(n.x, n.z) - 0.5, n.z, TREE_R, 7));
      else if (n.kind === 'stone') t.statics.push(world.addStaticSphere(n.x, g.heightAt(n.x, n.z), n.z, ROCK_R));
    }
    t.staticSig = sig(g, t);
    stats.bodies = world.bodyCount;
  };

  const rebuild = (g: Game, t: Track, x: number, z: number) => {
    if (t.hf) world.removeBody(t.hf);
    t.cx = x;
    t.cz = z;
    t.hf = world.addHeightfield(t.cx - WIN / 2, t.cz - WIN / 2, CELL, WIN / CELL + 1, g.heightAt);
    buildStatics(g, t);
    stats.rebuilds++;
  };

  return {
    stats,
    get tracked() {
      return [...tracks.keys()];
    },
    sweep(g, id, p, dt) {
      if (!(dt > 0)) return;
      const pos = p.position;
      const foot = p.crouching ? 0.7 : 1.0;
      let t = tracks.get(id);
      if (!t) {
        t = { hf: 0, statics: [], cx: Number.NaN, cz: Number.NaN, staticT: 0, staticSig: '', last: null, nudge: nudgeSerial(p) };
        tracks.set(id, t);
        world.addCharacter(id, pos.x, pos.y - foot + 0.05, pos.z);
      }
      if (!(Math.abs(pos.x - t.cx) < REBUILD_AT && Math.abs(pos.z - t.cz) < REBUILD_AT)) {
        rebuild(g, t, pos.x, pos.z);
        world.setCharacterPosition(id, pos.x, pos.y - foot + 0.05, pos.z);
        t.last = { x: pos.x, z: pos.z };
        return;
      }
      t.staticT += dt;
      if (t.staticT > STATIC_EVERY) {
        t.staticT = 0;
        if (sig(g, t) !== t.staticSig) buildStatics(g, t);
      }
      // riding or swimming: the game's own rules; just keep the capsule with the character
      const free = !p.mounted && !p.swimming && !p.inWater;
      const last = t.last;
      const nudged = nudgeSerial(p) !== t.nudge;
      t.nudge = nudgeSerial(p);
      if (!last || !free || nudged || Math.hypot(pos.x - last.x, pos.z - last.z) > TELEPORT_M) {
        world.setCharacterPosition(id, pos.x, pos.y - foot + 0.05, pos.z);
        t.last = { x: pos.x, z: pos.z };
        return;
      }
      const wantX = pos.x - last.x;
      const wantZ = pos.z - last.z;
      const t0 = now();
      const s = world.moveCharacter(id, wantX / dt, wantZ / dt, dt);
      usSum += (now() - t0) * 1000;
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
      if (Math.abs(s.y - (pos.y - foot)) > 0.8 && p.grounded) world.setCharacterPosition(id, pos.x, pos.y - foot + 0.05, pos.z);
      t.last = { x: pos.x, z: pos.z };
    },
    drop(id) {
      const t = tracks.get(id);
      if (!t) return;
      for (const b of t.statics) world.removeBody(b);
      if (t.hf) world.removeBody(t.hf);
      world.removeCharacter(id);
      tracks.delete(id);
      stats.bodies = world.bodyCount;
    },
  };
}

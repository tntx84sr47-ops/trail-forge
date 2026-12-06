/**
 * COMBAT RANGED-1 R5 — measured hit rates per mastery in the REAL game (createGame + fire + tick), for
 * docs/combat/RANGED-1.md §10 and tests/r5-ranged-numbers.test.ts. A creature is pinned at `dist` m on the camera
 * ray (dot on it); the member throws / shoots `shots` times with a full spin (sling 1.4 s, outside the perfect window)
 * or a steady bow (1.8 s); a hit = the creature's bar went down. Mastery is set with practice points (the skill rank of
 * R4 does not exist yet, so practice alone tops out at m 0.75).
 */
import { createGame } from '../shared/index.ts';
import { aimCamera } from '../shared/aim.ts';
import { spawnMob } from '../shared/combat/mobs.ts';
import { addPractice, masteryOf } from '../shared/combat/sling-spin.ts';
import { fullDraw } from '../shared/combat/bow-draw.ts';
import type { GameEvent } from '../shared/types.ts';

export interface HitRate {
  tool: 'sling' | 'bow';
  /** How it was released: sling full spin; bow 'quick' = at full draw, 'steady' = held 1.8 s. */
  how: 'spin' | 'quick' | 'steady';
  m: number;
  moving: boolean;
  dist: number;
  shots: number;
  hits: number;
  rate: number;
  /** Mean angle (deg) between the launch and the no-spread launch. */
  meanSpread: number;
}

export function hitRate(tool: 'sling' | 'bow', practice: number, dist: number, moving: boolean, shots = 20, how: 'spin' | 'quick' | 'steady' = tool === 'sling' ? 'spin' : 'steady'): HitRate {
  const g = createGame({ seed: 21 });
  g.command({ type: 'setFamily', on: false });
  const st = g.state;
  st.animals = [];
  st.resources = [];
  if (st.combat) st.combat.mobs = [];
  const jac = st.companions?.jacqueline as { controller?: string; mode?: string; x: number; z: number } | undefined;
  const p = st.player;
  if (jac) Object.assign(jac, { controller: 'ai', mode: 'wait', x: p.position.x - 60, z: p.position.z - 60 });
  st.hotbar[st.hotbarIndex] = tool as never;
  st.inventory.push({ id: 'stone', qty: 999 } as never, { id: 'blunt_arrow', qty: 999 } as never, { id: 'arrow', qty: 999 } as never); // ITEMS R-I1: the quiver is real now
  if (practice > 0) addPractice(st, st.activeId, tool, practice);
  const m = masteryOf(st, st.activeId, tool);
  p.pitch = 0;
  st.wind = 0;
  const cam = aimCamera({ yaw: p.yaw, pitch: 0, x: p.position.x, y: p.position.y, z: p.position.z }, true);
  const tx = cam.x + cam.dir.x * dist;
  const tz = cam.z + cam.dir.z * dist;
  const env = { events: [] as GameEvent[], heightAt: g.heightAt };
  const mob = spawnMob(st, 'touched_boar', tx, tz, env)!;
  const ty = cam.y - 0.6; // its chest on the ray
  const pin = () => {
    mob.x = tx;
    mob.z = tz;
    mob.y = ty;
    mob.mode = 'idle';
    mob.bar = mob.barMax = 1e6;
    p.position.y = Math.max(p.position.y, g.heightAt(p.position.x, p.position.z));
  };
  let hits = 0;
  let spreadSum = 0;
  const hold = how === 'spin' ? 1.4 : how === 'quick' ? Math.ceil(fullDraw(m) / 0.05) * 0.05 : 1.8;
  for (let k = 0; k < shots; k++) {
    pin();
    g.command({ type: 'aim', on: true });
    for (let t = 0; t < hold - 1e-9; t += 0.05) {
      pin();
      g.tick(0.05);
    }
    p.yaw = st.player.yaw; // unchanged
    if (moving) p.velocity = { x: 2.1 * Math.cos(p.yaw), y: 0, z: -2.1 * Math.sin(p.yaw) }; // strafing at aiming speed
    else p.velocity = { x: 0, y: 0, z: 0 };
    const ids = new Set(st.projectiles.map((q) => q.id));
    pin();
    g.command({ type: 'fire' });
    g.command({ type: 'aim', on: false });
    const pr = st.projectiles.find((q) => !ids.has(q.id));
    if (pr) {
      // the no-spread launch goes at the target: compare directions
      const v = Math.hypot(pr.vx, pr.vy, pr.vz);
      const dx = tx - pr.x;
      const dz = tz - pr.z;
      const flat = Math.atan2(pr.vx, pr.vz) - Math.atan2(dx, dz);
      spreadSum += Math.abs(((flat + Math.PI) % (2 * Math.PI)) - Math.PI) * (180 / Math.PI) * (v > 0 ? 1 : 0);
    }
    const before = mob.bar;
    for (let t = 0; t < 2.5 && pr && st.projectiles.includes(pr); t += 0.05) {
      pin();
      mob.bar = before;
      g.tick(0.05);
      if (mob.bar < before) break;
    }
    if (mob.bar < before) hits++;
    for (let t = 0; t < 1; t += 0.05) g.tick(0.05); // reload
    g.drainEvents();
  }
  return { tool, how, m: Math.round(m * 1000) / 1000, moving, dist, shots, hits, rate: hits / shots, meanSpread: Math.round((spreadSum / shots) * 100) / 100 };
}

/** The R5 table: sling (full spin) at 15 / 25 m; bow loosed at full draw at 25 / 35 m and held steady at 35 m; mastery
 *  0 / 0.375 / 0.75 (practice only); standing and strafing at aiming speed. */
export function r5Table(shots = 30): HitRate[] {
  const out: HitRate[] = [];
  const ms = [0, 40, 1e12];
  for (const dist of [15, 25]) for (const pr of ms) for (const mv of [false, true]) out.push(hitRate('sling', pr, dist, mv, shots, 'spin'));
  for (const dist of [25, 35]) for (const pr of ms) for (const mv of [false, true]) out.push(hitRate('bow', pr, dist, mv, shots, 'quick'));
  for (const pr of ms) for (const mv of [false, true]) out.push(hitRate('bow', pr, 35, mv, shots, 'steady'));
  return out;
}

/** Jacqueline companion (AI → player claim) — J1–J3 / A2 presence. */
import { addItem, takeItem } from './inventory.ts';
import { forwardOf, rightOf } from './math.ts';
import type { CharId, GameState } from './types.ts';
import { nearResources } from './world/resource-index.ts'; // W9b: grid lookup (same order as the array)

export type JacController = 'ai' | 'player';
export type JacMode = 'follow' | 'wait' | 'guard'; // B1 K9: guard = stay and keep the spot calm (shared/combat/companions.ts)

export interface JacquelineState {
  /** LEAD J1: false = no companion in this world (solo). Missing = true, so every older save keeps her. The record is never deleted. */
  present?: boolean;
  /** LEAD: hidden by the temporary companion switch (shared/companion-feature.ts), restored when it is on again */
  hiddenByFeature?: boolean;
  /** Seconds into her current gathering pull (timed helper gathering). */
  gatherT?: number;
  /** Set only by a real first login of the child profile (local child login or server claim). */
  claimedBy?: 'child-login' | 'server';
  controller: JacController;
  firstLoginAt: number | null;
  x: number;
  y: number;
  z: number;
  yaw: number;
  mode: JacMode;
  anim: string;
  helping: boolean;
  mountedBehind: boolean;
  /** Player-mode presence: online green ▲ / offline grey sleep. */
  online: boolean;
  /** Offline sleep: invulnerable (P4.6 / A2). */
  invulnerable: boolean;
  /** Parked body HP (synced with vitals when switching bodies). */
  hp: number;
  maxHp: number;
  emotion: string | null;
  emotionUntil: number;
  lantern: boolean;
  /** Soft progress bag for future server sync. */
  progress: { helpedGather: number; joyCaptures: number };
}

export function jacquelineOfflineSleep(j: JacquelineState): boolean {
  return j.controller === 'player' && !j.online;
}

/** HUD presence marker: badge (AI), green ▲ (online body), gray ▲ (offline sleep), hidden while you play her. */
export function jacquelinePresenceKind(
  j: JacquelineState,
  activePlayerId: CharId,
): 'badge' | 'online' | 'offline' | 'hidden' {
  if (j.controller === 'ai') return 'badge';
  if (j.online && activePlayerId !== 'jacqueline') return 'online';
  if (!j.online && j.controller === 'player') return 'offline';
  return 'hidden';
}

export function jacquelineBodyProtected(j: JacquelineState): boolean {
  return jacquelineOfflineSleep(j) && j.invulnerable;
}

export function applyJacquelineBodyDamage(j: JacquelineState, amount: number): boolean {
  if (!jacquelineOfflineSleep(j) || j.invulnerable) return false;
  j.hp = Math.max(0, j.hp - amount);
  return true;
}

/** Simulated hostile attack on sleeping body: damage, loot theft, base capture — blocked when invulnerable. */
export function assaultOfflineJacquelineBody(
  state: GameState,
  amount: number,
): { damaged: boolean; lootStolen: boolean; baseCaptured: boolean } {
  const j = state.companions.jacqueline;
  if (jacquelineBodyProtected(j)) {
    return { damaged: false, lootStolen: false, baseCaptured: false };
  }
  if (!jacquelineOfflineSleep(j)) {
    return { damaged: false, lootStolen: false, baseCaptured: false };
  }
  j.hp = Math.max(0, j.hp - amount);
  let lootStolen = false;
  if (takeItem(state.inventory, 'wood', 1)) lootStolen = true;
  let baseCaptured = false;
  if (
    state.ward.on &&
    Math.hypot(j.x - state.camp.x, j.z - state.camp.z) <= state.ward.radius + 6
  ) {
    state.ward.on = false;
    baseCaptured = true;
  }
  return { damaged: true, lootStolen, baseCaptured };
}

/** Is the optional companion in this world? Missing flag = yes (old saves). */
export function jacPresent(state: { companions: { jacqueline: JacquelineState } }): boolean {
  return state.companions.jacqueline.present !== false;
}

export function defaultJacqueline(camp: { x: number; y: number; z: number }): JacquelineState {
  return {
    controller: 'ai',
    firstLoginAt: null,
    x: camp.x - 1.4,
    y: camp.y,
    z: camp.z + 3.6,
    yaw: 0,
    mode: 'follow',
    anim: 'idle',
    helping: false,
    mountedBehind: false,
    online: false,
    invulnerable: false,
    hp: 100,
    maxHp: 100,
    emotion: null,
    emotionUntil: 0,
    lantern: false,
    progress: { helpedGather: 0, joyCaptures: 0 },
  };
}

/** Prefer follow distance 2–4 m; limp ≈ 0.82× hero walk. Soft TP if >30 m behind. */
export function tickJacquelineAi(
  state: GameState,
  dt: number,
  heightAt: (x: number, z: number) => number,
  hardcore: boolean,
): void {
  const j = state.companions.jacqueline;
  if (j.controller !== 'ai' || j.present === false) return;
  if (j.emotion && Date.now() > j.emotionUntil) {
    j.emotion = null;
  }

  const p = state.player;
  const night = state.timeOfDay < 0.22 || state.timeOfDay > 0.78;
  j.lantern = night;

  // Mount behind hero when player is mounted
  if (p.mounted) {
    const back = forwardOf(p.yaw);
    j.mountedBehind = true;
    j.x = p.position.x - back.x * 0.55;
    j.z = p.position.z - back.z * 0.55;
    j.y = heightAt(j.x, j.z);
    j.yaw = p.yaw;
    j.anim = 'idle';
    j.helping = false;
    return;
  }
  j.mountedBehind = false;

  // Hardcore: hide behind hero (no damage while AI)
  if (hardcore && !state.familyMode) {
    const back = forwardOf(p.yaw);
    j.x = p.position.x - back.x * 1.1;
    j.z = p.position.z - back.z * 1.1;
    j.y = heightAt(j.x, j.z);
    j.yaw = p.yaw;
    j.anim = 'crouch';
    j.helping = false;
    j.invulnerable = true;
    return;
  }
  j.invulnerable = true; // AI companion never takes damage

  if (j.mode === 'wait' || j.mode === 'guard') {
    j.anim = 'idle';
    j.helping = false;
    j.y = heightAt(j.x, j.z);
    // Still soft-recall if hero ran too far
    const dWait = Math.hypot(p.position.x - j.x, p.position.z - j.z);
    if (dWait > 30) softTeleportBehind(j, p, heightAt);
    return;
  }

  const dx = p.position.x - j.x;
  const dz = p.position.z - j.z;
  let dist = Math.hypot(dx, dz);

  if (dist > 30) {
    softTeleportBehind(j, p, heightAt);
    dist = Math.hypot(p.position.x - j.x, p.position.z - j.z);
  }

  // Prefer 2–4 m follow ring
  const targetMin = 2.0;
  const targetMax = 4.0;
  j.yaw = Math.atan2(dx, dz);

  if (p.inWater) {
    // Swim alongside
    const spd = 3.2 * 0.9;
    if (dist > targetMax) {
      j.x += (dx / Math.max(dist, 0.001)) * spd * dt;
      j.z += (dz / Math.max(dist, 0.001)) * spd * dt;
      j.anim = 'swim';
    } else {
      j.anim = 'swim';
    }
    j.y = heightAt(j.x, j.z);
    return;
  }

  if (dist > targetMax) {
    // Limp: slightly slower than Adam; sprint when hero sprints
    const base = p.sprinting ? 5.2 : 3.1;
    const limp = 0.82;
    const spd = base * limp;
    let nx = j.x + (dx / dist) * spd * dt;
    let nz = j.z + (dz / dist) * spd * dt;
    // Simple obstacle sidestep: if next height cliffs, strafe
    const hy = heightAt(nx, nz);
    const cliff = Math.abs(hy - j.y) > 1.8;
    if (cliff) {
      const r = rightOf(j.yaw);
      nx = j.x + r.x * spd * dt;
      nz = j.z + r.z * spd * dt;
    }
    j.x = nx;
    j.z = nz;
    j.anim = p.sprinting ? 'run' : 'walk';
    j.helping = false;
  } else if (dist < targetMin - 0.15) {
    // Ease back a little so she doesn't crowd the hero
    const back = forwardOf(p.yaw);
    j.x -= back.x * 0.6 * dt;
    j.z -= back.z * 0.6 * dt;
    j.anim = 'idle';
  } else if (!j.helping) {
    j.anim = 'idle';
  }

  // Help: gather fiber/berries nearby into player pack
  let helped = false;
  for (const n of nearResources(state.resources, j.x, j.z, 3.5)) {
    if (n.hp <= 0) continue;
    if (n.kind !== 'fiber') continue;
    const d = Math.hypot(n.x - j.x, n.z - j.z);
    if (d > 3.5) continue;
    // Timed like the player's gathering (owner rule): 1 fiber every 1.5 s, the bush doesn't vanish at once
    j.gatherT = (j.gatherT ?? 0) + dt;
    if (j.gatherT >= 1.5) {
      j.gatherT = 0;
      n.hp -= 1;
      if (n.hp <= 0) n.respawn = 30;
      addItem(state.inventory, 'fiber', 1);
      j.progress.helpedGather += 1;
    }
    j.helping = true;
    j.anim = 'help';
    helped = true;
    break;
  }
  if (!helped && j.helping && !['swing_axe', 'swing_pick', 'use_tool'].includes(p.anim)) {
    j.helping = false;
  }

  j.y = heightAt(j.x, j.z);
}

function softTeleportBehind(
  j: JacquelineState,
  p: GameState['player'],
  heightAt: (x: number, z: number) => number,
): void {
  const back = forwardOf(p.yaw);
  j.x = p.position.x - back.x * 2.4;
  j.z = p.position.z - back.z * 2.4;
  j.y = heightAt(j.x, j.z);
  j.yaw = p.yaw;
  j.anim = 'idle';
}

/** First claim: AI → player forever; starter kit + child profile. */
export function claimJacqueline(state: GameState, heightAt: (x: number, z: number) => number): boolean {
  const j = state.companions.jacqueline;
  if (j.firstLoginAt != null) return false;
  j.present = true; // LEAD J1: an explicit claim brings her into the world
  j.controller = 'player';
  j.firstLoginAt = Date.now();
  j.claimedBy = 'child-login';
  j.online = true;
  j.invulnerable = false;
  j.hp = state.vitals.hp;
  j.maxHp = state.vitals.maxHp;
  j.mode = 'follow';
  j.helping = false;
  j.mountedBehind = false;
  j.lantern = false;
  j.emotion = '👋';
  j.emotionUntil = Date.now() + 4000;

  // Same body, same place — player becomes Jacqueline
  state.player.id = 'jacqueline';
  state.player.position.x = j.x;
  state.player.position.z = j.z;
  state.player.position.y = heightAt(j.x, j.z) + 1;
  state.player.yaw = j.yaw;
  state.player.slots = { shirt: '#3a3f45', pants: '#2c3340', hair: '#d8c48a', accent: '#d98aa8' };
  state.parental.profile = 'child';
  state.parental.hardcoreUnlocked = false;
  state.familyMode = true;

  // Starter kit for the daughter
  addItem(state.inventory, 'wood', 8);
  addItem(state.inventory, 'stone', 6);
  addItem(state.inventory, 'fiber', 10);
  addItem(state.inventory, 'meat', 2);
  addItem(state.inventory, 'seed_fiber', 4);
  if (!state.hotbar.includes('axe')) state.hotbar[0] = 'axe';
  if (!state.journal.includes('journal.jac_first')) state.journal.push('journal.jac_first');
  return true;
}

/** Switch active body between hero and claimed Jacqueline. */
export function playAsJacqueline(state: GameState, heightAt: (x: number, z: number) => number): void {
  const j = state.companions.jacqueline;
  if (j.controller !== 'player' || j.firstLoginAt == null) return;
  // Park previous body
  if (state.player.id === 'hero') {
    // Hero stays as companion-less; Jacqueline wakes
    j.online = true;
    j.invulnerable = false;
    state.vitals.hp = j.hp;
    state.player.id = 'jacqueline';
    state.player.position.x = j.x;
    state.player.position.z = j.z;
    state.player.position.y = heightAt(j.x, j.z) + 1;
    state.player.yaw = j.yaw;
    state.player.slots = { shirt: '#3a3f45', pants: '#2c3340', hair: '#d8c48a', accent: '#d98aa8' };
    state.parental.profile = 'child';
  }
}

export function parkJacquelineOffline(state: GameState): void {
  const j = state.companions.jacqueline;
  if (j.controller !== 'player' || j.firstLoginAt == null) return;
  // Freeze her at current player feet when leaving her body
  if (state.player.id === 'jacqueline') {
    j.x = state.player.position.x;
    j.z = state.player.position.z;
    j.y = state.player.position.y - 1;
    j.yaw = state.player.yaw;
  }
  j.hp = state.vitals.hp;
  j.maxHp = state.vitals.maxHp;
  j.online = false;
  j.invulnerable = true;
  j.anim = 'sleep';
}

export function reactCaptureJoy(state: GameState): void {
  const j = state.companions.jacqueline;
  if (j.controller !== 'ai' || j.present === false) return;
  j.emotion = '🎉';
  j.emotionUntil = Date.now() + 3500;
  j.progress.joyCaptures += 1;
}

/**
 * One-time repair (Claude): older builds had a "Jacqueline" button in the Team menu that switched the
 * owner into Jacqueline's body and permanently "claimed" her (also forcing the child profile and family
 * mode). A real first login is marked with claimedBy; any claim without it is accidental → restore the
 * hero (adult profile) and the AI companion that follows him.
 */
export function repairAccidentalJacquelineClaim(
  state: GameState,
  heightAt: (x: number, z: number) => number,
): boolean {
  const j = state.companions.jacqueline;
  if (j.controller !== 'player' || j.claimedBy || j.present === false) return false;
  const p = state.player;
  const fresh = defaultJacqueline({ x: p.position.x + 1.4, y: heightAt(p.position.x, p.position.z), z: p.position.z - 3.6 });
  fresh.progress = j.progress ?? fresh.progress;
  state.companions.jacqueline = fresh;
  if (p.id === 'jacqueline') {
    p.id = 'hero';
    p.slots = { shirt: '#9eb6d4', pants: '#7aa0c8', hair: '#1c1410', accent: '#e8b8c8' };
  }
  state.parental.profile = 'adult';
  return true;
}

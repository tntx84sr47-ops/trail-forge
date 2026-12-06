import type { NpcState } from '@shared/index.ts';

/**
 * WORLD N1 — pure villager style rules (no three.js, safe for root tests): stable per-id variation and the work tool.
 */

/** Small stable hash of a string → [0, 1). */
export function npcHash(id: string, salt = 0): number {
  id = String(id ?? '');
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10007) / 10007;
}

export type NpcTool = 'axe' | 'pick' | 'hammer' | 'sickle' | 'rod' | 'staff' | 'knife' | null;
/** Which tool a villager carries in the right hand while working. */
export function npcTool(n: Pick<NpcState, 'profession' | 'role' | 'taskKind'>): NpcTool {
  if (n.taskKind === 'build') return 'hammer';
  if (n.taskKind === 'farm') return 'sickle';
  switch (n.profession) {
    case 'lumberjack':
      return 'axe';
    case 'mason':
      return 'pick';
    case 'builder':
      return 'hammer';
    case 'farmer':
    case 'forager':
      return 'sickle';
    case 'fisher':
      return 'rod';
    case 'guard':
      return 'staff';
    case 'hunter':
      return 'knife';
    case 'child':
      return null;
    default:
      return 'axe';
  }
}

export const FIDGETS = ['behind', 'around', 'scratch', 'stretch', 'crossed'] as const;
export type Fidget = (typeof FIDGETS)[number];

/** Which idle fidget a villager plays at time t (changes every 7–11 s; the gaps between are plain idle). */
export function fidgetAt(seed: number, t: number): { kind: Fidget | null; w: number } {
  const period = 7 + (seed % 4);
  const k = Math.floor((t + seed) / period);
  const u = (t + seed) / period - k; // 0..1 within this slot
  // play during the middle 55% of the slot, smooth in/out
  const w = u < 0.25 || u > 0.8 ? 0 : Math.sin(((u - 0.25) / 0.55) * Math.PI);
  const pick = Math.abs(Math.sin(k * 12.9898 + seed * 78.233)) * 43758.5453;
  const i = Math.floor((pick - Math.floor(pick)) * (FIDGETS.length + 1));
  return { kind: i < FIDGETS.length ? FIDGETS[i]! : null, w };
}

export type VillagerWork = 'axe' | 'pick' | 'hammer' | 'sickle' | 'fish' | 'guard' | 'skin';

/** N2: which work motion a working villager shows (null when not working). Tasks win over professions. */
export function villagerWork(n: Pick<NpcState, 'anim' | 'profession' | 'taskKind'>): VillagerWork | null {
  if (n.anim === 'build') return 'hammer';
  if (n.anim !== 'work') return null;
  if (n.taskKind === 'build') return 'hammer';
  if (n.taskKind === 'farm') return 'sickle';
  switch (n.profession) {
    case 'lumberjack':
      return 'axe';
    case 'mason':
      return 'pick';
    case 'builder':
      return 'hammer';
    case 'forager':
    case 'farmer':
      return 'sickle';
    case 'fisher':
      return 'fish';
    case 'guard':
      return 'guard';
    case 'hunter':
      return 'skin';
    default:
      return 'axe';
  }
}

/** Shared-Poser clip for a villager. Fishing and guard duty stand (the alive layer moves the arms); the rest swing. */
export function villagerClip(n: Pick<NpcState, 'anim' | 'profession' | 'taskKind' | 'cargo'>): string {
  if (n.anim === 'fight') return 'fight';
  const w = villagerWork(n);
  if (w) return w === 'axe' ? 'chop' : w === 'pick' ? 'mine' : w === 'hammer' ? 'hammer' : w === 'fish' || w === 'guard' ? 'idle' : 'harvest';
  if (n.anim === 'walk') {
    if (n.cargo) return 'carry';
    if (n.profession === 'child') return 'run';
    return 'walk';
  }
  if (n.taskKind === 'trade' || n.taskKind === 'care') return 'talk';
  return 'idle';
}

/** Whether the work tool is in the hand (hidden meshes cost no draw call). */
export function villagerToolShown(n: Pick<NpcState, 'anim' | 'profession' | 'taskKind'>): boolean {
  return villagerWork(n) !== null;
}

/** N3: what the village scene says about villagers this frame (set once per frame by the client). */
export interface VillagerScene {
  /** Villager the player is talking to (dialog open), if any. */
  talkId: string | null;
  /** Night as the combat lane counts it (dark: < 0.22 or > 0.78 of the day). */
  night: boolean;
  /** Deep night (< 0.12 or > 0.9): idle villagers doze. */
  deep: boolean;
}
const scene: VillagerScene = { talkId: null, night: false, deep: false };
export function setVillagerScene(talkId: string | null | undefined, timeOfDay: number): void {
  scene.talkId = talkId ?? null;
  scene.night = timeOfDay < 0.22 || timeOfDay > 0.78;
  scene.deep = timeOfDay < 0.12 || timeOfDay > 0.9;
}
export function villagerScene(): Readonly<VillagerScene> {
  return scene;
}

/**
 * N3 clip with the scene: the one you talk to gestures ('talk'); at night an idle villager sits down by home ('sit'),
 * in the deep night dozes ('sleep'). Work, walking and carrying are never interrupted.
 */
export function villagerClipIn(n: Pick<NpcState, 'id' | 'anim' | 'profession' | 'taskKind' | 'cargo'>, sc: Readonly<VillagerScene> = scene): string {
  if (sc.talkId && n.id === sc.talkId) return 'talk';
  const c = villagerClip(n);
  if (c === 'idle' && !villagerWork(n) && sc.night) return sc.deep ? 'sleep' : 'sit';
  return c;
}

/** N3 greeting: a wave lasting GREET_S when the player first comes within GREET_IN m; re-arms beyond GREET_OUT m. */
export const GREET_IN = 4.5;
export const GREET_OUT = 9;
export const GREET_S = 1.4;
export interface GreetState {
  armed: boolean;
  t: number;
  /** G207: set when a wave just armed; consume via takeGreetStarted. */
  started?: boolean;
}
/** Advance the greeting; returns the wave weight 0..1 for this frame. Only idle or sitting villagers wave. */
export function greetStep(g: GreetState, dist: number, clip: string, dt: number): number {
  if (dist > GREET_OUT) g.armed = true;
  if (g.armed && dist < GREET_IN && (clip === 'idle' || clip === 'sit')) {
    g.armed = false;
    g.t = GREET_S;
    g.started = true;
  }
  if (g.t <= 0) return 0;
  g.t = Math.max(0, g.t - dt);
  const u = 1 - g.t / GREET_S; // 0..1 over the wave
  return Math.min(1, u * 5, (1 - u) * 5);
}

/** G207: one-shot edge when a villager starts waving (for soft greet SFX). */
export function takeGreetStarted(g: GreetState): boolean {
  if (!g.started) return false;
  g.started = false;
  return true;
}

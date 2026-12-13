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

export type VillagerWork = 'axe' | 'pick' | 'hammer' | 'sickle' | 'fish' | 'guard' | 'skin' | 'draw';

/** N2: which work motion a working villager shows (null when not working). Tasks win over professions. */
export function villagerWork(n: Pick<NpcState, 'anim' | 'profession' | 'taskKind'> & { taskTargetId?: string | null }): VillagerWork | null {
  if (n.anim === 'build') return 'hammer';
  // The simulation marks an arrived sentry idle, not work. Preserve duty at night.
  if (n.anim === 'idle' && n.taskKind === 'guard') return 'guard';
  if (n.anim !== 'work') return null;
  if (n.taskKind === 'build') return 'hammer';
  if (n.taskKind === 'farm') return 'sickle';
  if (String(n.taskTargetId ?? '').startsWith('day:water:')) return 'draw'; // WQ2: drawing water at the well, empty hands
  const yard = villagerYardProp(n);
  if (yard) return yard === 'tree' ? 'axe' : yard === 'stone' ? 'pick' : 'sickle'; // N6: the tool fits the pile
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

/** The actual presentation clip takes precedence over background work during conversation.
 * The authoritative simulation task is deliberately not changed. */
export function villagerWorkForClip(
  n: Pick<NpcState, 'anim' | 'profession' | 'taskKind'> & { taskTargetId?: string | null },
  clip: string,
): VillagerWork | null {
  return clip === 'talk' ? null : villagerWork(n);
}

/** Shared-Poser clip for a villager. Fishing and guard duty stand (the alive layer moves the arms); the rest swing. */
export function villagerClip(n: Pick<NpcState, 'anim' | 'profession' | 'taskKind' | 'cargo'> & { taskTargetId?: string | null }): string {
  if (n.anim === 'fight') return 'fight';
  const w = villagerWork(n);
  if (w) return w === 'axe' ? 'chop' : w === 'pick' ? 'mine' : w === 'hammer' ? 'hammer' : w === 'fish' || w === 'guard' ? 'idle' : 'harvest'; // 'draw' bends over the well like 'harvest'
  if (n.anim === 'walk') {
    if (n.cargo) return 'carry';
    if (n.profession === 'child') return 'run';
    return 'walk';
  }
  if (n.taskKind === 'trade' || n.taskKind === 'care') return 'talk';
  return 'idle';
}

/** Whether the work tool is in the hand (hidden meshes cost no draw call). */
export function villagerToolShown(n: Pick<NpcState, 'anim' | 'profession' | 'taskKind'> & { taskTargetId?: string | null }): boolean {
  return villagerToolNow(n) !== null; // WQ2: 'draw' (water at the well) works with empty hands
}

/** N3: what the village scene says about villagers this frame (set once per frame by the client). */
export interface VillagerScene {
  /** Villager the player is talking to (dialog open), if any. */
  talkId: string | null;
  /** Night as the combat lane counts it (dark: < 0.22 or > 0.78 of the day). */
  night: boolean;
  /** Deep night (< 0.12 or > 0.9): idle villagers doze. */
  deep: boolean;
  /** Rain and storm send idle people under the eaves and squint. Omitted means clear. */
  weather?: string;
}
const scene: VillagerScene = { talkId: null, night: false, deep: false, weather: 'clear' };
export function setVillagerScene(talkId: string | null | undefined, timeOfDay: number, weather?: string): void {
  scene.talkId = talkId ?? null;
  scene.night = timeOfDay < 0.22 || timeOfDay > 0.78;
  scene.deep = timeOfDay < 0.12 || timeOfDay > 0.9;
  if (weather) scene.weather = weather;
}
export function villagerScene(): Readonly<VillagerScene> {
  return scene;
}

/**
 * N3 clip with the scene: the one you talk to gestures ('talk'); at night an idle villager sits down by home ('sit'),
 * in the deep night dozes ('sleep'). Work, walking and carrying are never interrupted.
 */
export function villagerClipIn(n: Pick<NpcState, 'id' | 'anim' | 'profession' | 'taskKind' | 'cargo'> & { taskTargetId?: string | null }, sc: Readonly<VillagerScene> = scene): string {
  if (sc.talkId && n.id === sc.talkId) return 'talk';
  const c = villagerClip(n);
  // A roofless resident's bedtime uses the existing supper target at the hearth.
  if (c === 'idle' && !n.cargo && sc.deep && String(n.taskTargetId ?? '').startsWith('day:supper:') && n.anim === 'idle') return 'sleep';
  if (c === 'idle' && villagerAtMeal(n)) return 'sit'; // WQ2: meals and supper are eaten sitting round the hearth
  if (c === 'idle' && villagerResting(n)) return 'sit'; // W-C2c: sat down for a while round the hearth / the middle
  // Standing errands remain standing even during dawn/dusk lighting.
  const target = n.taskTargetId ?? '';
  if (c === 'idle' && n.anim === 'idle' && (target.startsWith('day:eaves:') || target.startsWith('day:water:'))) return 'idle';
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
  // A wave cannot own the arms once the resident talks, walks or works.
  if (clip !== 'idle' && clip !== 'sit') {
    g.t = 0;
    g.started = false;
    return 0;
  }
  if (g.armed && dist < GREET_IN) {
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

/**
 * N6: the pile a yard worker works at — drawn in front of them so nobody swings at thin air. Shown once they are at
 * the yard (working or in the short pause between cycles), not while walking there.
 */
export function villagerYardProp(n: Pick<NpcState, 'anim' | 'taskKind'> & { taskTargetId?: string | null }): 'tree' | 'stone' | 'fiber' | null {
  if (n.taskKind !== 'yard' || (n.anim !== 'idle' && n.anim !== 'work')) return null;
  const t = String(n.taskTargetId ?? '');
  // Only the three real yard resources have a local worksite. Shore fishing is separate.
  if (t === 'yard:tree') return 'tree';
  if (t === 'yard:stone') return 'stone';
  if (t === 'yard:fiber') return 'fiber';
  return null;
}

/** Which tool mesh a villager holds now: the work's tool when working, else their own (npcTool at creation). */
export function villagerToolNow(n: Pick<NpcState, 'anim' | 'profession' | 'taskKind'> & { taskTargetId?: string | null }): NpcTool {
  const w = villagerWork(n);
  if (!w) return null;
  return w === 'axe' ? 'axe' : w === 'pick' ? 'pick' : w === 'hammer' ? 'hammer' : w === 'sickle' ? 'sickle' : w === 'fish' ? 'rod' : w === 'guard' ? 'staff' : w === 'draw' ? null : 'knife';
}

/** Presentation-only hand prop rule, using the same speaker scene as villagerClipIn.
 * Keep villagerToolNow pure for non-dialogue callers and tests. */
export function villagerToolIn(
  n: Parameters<typeof villagerToolNow>[0] & { id?: string },
  sc: Readonly<VillagerScene> = scene,
): NpcTool {
  return sc.talkId && n.id === sc.talkId ? null : villagerToolNow(n);
}

/**
 * N6: which villagers get a mesh. The old rule drew the `cap` nearest every frame, so when two villagers walked past
 * each other at the edge of the set one vanished and another popped up ("teleports"). Now the count stays within `cap`
 * (the frame's 150-call budget, t5-village) but a villager already shown keeps its place until it is past 80 m or a
 * newcomer is nearer by more than SWAP_M (or 35 % of the distance, close up), so ranks shuffling never flicker and
 * the one right in front of you is always drawn.
 */
export const SWAP_M = 4;
export function pickShownVillagers<T extends { id: string; d: number }>(list: readonly T[], shown: ReadonlySet<string>, cap: number): T[] {
  if (!(cap > 0)) return [];
  const near = list.filter((x) => x.d < 80);
  const out = near.filter((x) => shown.has(x.id)).sort((a, b) => a.d - b.d);
  const fresh = near.filter((x) => !shown.has(x.id)).sort((a, b) => a.d - b.d);
  while (out.length > cap) out.pop(); // the budget shrank (pressure): drop the farthest
  for (const c of fresh) {
    if (out.length < cap) {
      out.push(c);
      continue;
    }
    const far = out.reduce((m, x, i) => (x.d > out[m]!.d ? i : m), 0);
    if (c.d + Math.min(SWAP_M, out[far]!.d * 0.35) < out[far]!.d) out[far] = c; // close up the margin shrinks
    else break; // fresh is sorted: nobody further down is nearer
  }
  return out;
}

/** How many villagers get the full animated rig at a render pressure level (0 = full budget). */
export function villagerDrawCap(pressure: number): number {
  return pressure <= 0 ? 3 : pressure === 1 ? 2 : 1; // as before N6, + far one-mesh villagers (npc-look villagerFarCap)
}

/** N6: turn a drawn yaw toward the sim yaw at up to `rate` rad/s (no instant spins on arrival). */
export function turnToward(cur: number, want: number, dt: number, rate = 7): number {
  let d = want - cur;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  const step = rate * Math.max(0, dt);
  return Math.abs(d) <= step ? want : cur + Math.sign(d) * step;
}

/** WQ1: rank for the full rig: working villagers count 5 m nearer, so the one swinging a tool keeps its animation. */
export function villagerRankDist(n: Pick<NpcState, 'anim'>, d: number): number {
  return n.anim === 'work' || n.anim === 'build' ? Math.max(0, d - 5) : d;
}

/** WQ2: seated at the hearth for a meal or supper (the sim's day errand, arrived). */
/** W-C2c: a villager who sat down for a while (shared/villages/sim.ts REST) and reached the seat. */
export function villagerResting(n: Pick<NpcState, 'anim'> & { taskTargetId?: string | null }): boolean {
  return n.anim === 'idle' && String(n.taskTargetId ?? '').startsWith('rest:');
}

export function villagerAtMeal(n: Pick<NpcState, 'anim'> & { taskTargetId?: string | null }): boolean {
  if (n.anim !== 'idle') return false;
  const t = String(n.taskTargetId ?? '');
  return t.startsWith('day:meal:') || t.startsWith('day:supper:');
}

/** Far geometry bakes identity-dependent head, hair, wardrobe and colors.
 * Do not share it between distinct residents based on the length of their IDs.
 * Build-task apron is the only task-dependent part of the rest mesh. */
export function villagerFarLookKey(n: Pick<NpcState, 'id' | 'role' | 'gender' | 'palette' | 'profession' | 'taskKind'>): string {
  return JSON.stringify([n.id, n.role, n.gender, n.palette, n.profession, n.taskKind === 'build']);
}

/** Distant one-mesh walk cue. Stable seed is cached on creation; fade on
 * start/stop instead of snapping. No fake work motion or limb animation. */
export function farWalkCue(previous: number, walking: boolean, t: number, seed: number, dt: number, scale: number): number {
  const ageScale = Math.max(.62, Math.min(1, scale));
  const phase = (Number.isFinite(t) ? t : 0) * (7.6 + seed*.8) + seed*Math.PI*2;
  const target = walking ? Math.abs(Math.sin(phase)) * .045 * ageScale : 0;
  const elapsed = Number.isFinite(dt) ? Math.max(0, Math.min(.1, dt)) : 0;
  const before = Number.isFinite(previous) ? Math.max(0, Math.min(.045, previous)) : 0;
  return before+(target-before)*(1-Math.exp(-elapsed*12));
}

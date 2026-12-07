/**
 * Q1 — the quest engine for chapters 3–16 and the epilogue, plus the optional cast-signatures quest.
 *
 * Data: data/quests.json (steps, goals, rewards) + data/story/*.json (scenes). Texts are never written here.
 * Model: the world emits SIGNALS ("enter:forest", "boss:boss_tinnik", "craft:light_lamp" …); the active step of a
 * quest waits for one of its goals; a finished step queues its dialog scene for the client and pays its reward once.
 * The O1 slice in shared/story.ts (prologue, chapters 1–2) keeps driving itself; Q1 mirrors its result so the chain
 * continues (`mirror` on those quests). Deterministic: no random numbers, no clocks except sim time.
 */
import type { GameEvent, GameState } from './types.ts';
import questsJson from '../data/quests.json';
import { addItem } from './inventory.ts';
import { ITEMS, type ItemId } from './data.ts';

export interface QuestGoal {
  signal: string;
  n?: number;
  scene?: string;
  next?: string;
  flag?: string;
}
export interface QuestReward {
  items?: Record<string, number>;
  coins?: number;
  journal?: string[];
  flags?: string[];
}
export interface QuestStep {
  id: string;
  scene?: string;
  goal?: QuestGoal;
  goals?: QuestGoal[];
  mode?: 'family' | 'hardcore';
  /** Same syntax as the quest `when`: `family|flag:x`. */
  when?: string;
  reward?: QuestReward;
}
export interface QuestDef {
  id: string;
  chapter: number;
  requires: string[];
  steps: QuestStep[];
  reward?: QuestReward;
  side?: boolean;
  mirror?: 'lanternLit' | 'crossing' | 'ilCalmed';
  when?: string;
  village?: string;
  world_once?: string[];
  note?: string;
}

export interface QuestProgress {
  step: string;
  count: number;
  since: number;
}
export interface QuestsState {
  v: 1;
  done: Record<string, number>;
  active: Record<string, QuestProgress>;
  /** World flags: `unlock:*`, `soot_spared`, `title:*`, `companion:*`, `cosmetic:*`. */
  flags: Record<string, true>;
  /** `quest:step` / `quest:done` keys already paid. */
  claimed: Record<string, true>;
  /** Scene ids waiting for the client to show them (oldest first). */
  scenes: string[];
  /** Seconds since the last once-a-second check. */
  t?: number;
  /** Persisted per-world T24 tracker; old saves begin unarmed, never inherit another world. */
  siteNight?: { elapsed:number; phase:'unknown'|'day'|'night'; qualified:boolean };
}

export type QuestCommand = { type: 'questScene'; id: string } | { type: 'questSignal'; key: string; n?: number };

export interface QuestEnv {
  events: GameEvent[];
}

export const QUESTS: QuestDef[] = (questsJson as unknown as { quests: QuestDef[] }).quests;
export const QUEST_POLICY = (questsJson as unknown as { policy: { perStepRewardMax: { coins: number }; perQuestRewardMax: { coins: number; items: number } } }).policy;
const BY_ID: Record<string, QuestDef> = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
export const questDef = (id: string): QuestDef | undefined => BY_ID[id];

const MAX_SCENES = 12;
const VILLAGE_ENTER_R = 1.25;

export function initialQuests(): QuestsState {
  return { v: 1, done: {}, active: {}, flags: {}, claimed: {}, scenes: [] };
}

export function ensureQuests(state: GameState): QuestsState {
  const q = state.quests as Partial<QuestsState> | undefined;
  if (!q || typeof q !== 'object') state.quests = initialQuests();
  else {
    q.v = 1;
    q.done ??= {};
    q.active ??= {};
    q.flags ??= {};
    q.claimed ??= {};
    q.scenes ??= [];
  }
  return state.quests as QuestsState;
}

const toast = (env: QuestEnv, key: string, args?: Record<string, string | number>, pid?: string): void => {
  env.events.push(pid ? { type: 'toast', key, args, pid } : { type: 'toast', key, args });
};

function humans(state: GameState): string[] {
  const on = Object.values(state.players).filter((m) => m.online).map((m) => m.id);
  return on.length ? on : [state.activeId];
}

/** Which steps exist in this world's mode (a Family world never meets a Hardcore-only step and the other way round). */
const stepFits = (state: GameState, s: QuestStep): boolean => (!s.mode || (s.mode === 'family') === state.familyMode) && conditionMet(state, s.when);
const goalsOf = (s: QuestStep): QuestGoal[] => s.goals ?? (s.goal ? [s.goal] : []);

function conditionMet(state: GameState, when: string | undefined): boolean {
  if (!when) return true;
  const q = ensureQuests(state);
  // `companion` (LEAD J1 #13): Jacqueline is in this world (missing flag = present, old saves unchanged).
  return when.split('|').some((c) => (c === 'family' ? state.familyMode : c === 'hardcore' ? !state.familyMode : c === 'companion' ? state.companions?.jacqueline?.present !== false : c.startsWith('flag:') ? !!q.flags[c.slice(5)] : false));
}

function firstStepIndex(state: GameState, def: QuestDef, from = 0): number {
  for (let i = from; i < def.steps.length; i++) if (stepFits(state, def.steps[i]!)) return i;
  return -1;
}

/** The step a quest waits on right now, with its definition. */
export function currentStep(state: GameState, id: string): { def: QuestDef; step: QuestStep; progress: QuestProgress } | null {
  const progress = ensureQuests(state).active[id];
  const def = BY_ID[id];
  if (!progress || !def) return null;
  const step = def.steps.find((s) => s.id === progress.step);
  return step ? { def, step, progress } : null;
}

// ---------- rewards (policy: once per world, shared by everyone online, no weapons) ----------

function pay(state: GameState, key: string, r: QuestReward | undefined, env: QuestEnv): void {
  const q = ensureQuests(state);
  if (!r || q.claimed[key]) return;
  q.claimed[key] = true;
  for (const id of humans(state)) {
    const slice = id === state.activeId ? state : state.slices[id];
    if (!slice) continue;
    const inv = slice.inventory;
    for (const [item, n] of Object.entries(r.items ?? {})) {
      if (item in ITEMS && n > 0) addItem(inv, item as ItemId, Math.floor(n));
    }
    if (r.coins && r.coins > 0) slice.coins += Math.floor(r.coins);
  }
  for (const page of r.journal ?? []) if (!state.journal.includes(page)) state.journal.push(page);
  for (const f of r.flags ?? []) q.flags[f] = true;
  if (r.coins || r.items) toast(env, 'toast.quest_reward', { coins: r.coins ?? 0 });
}

function queueScene(state: GameState, scene: string | undefined): void {
  if (!scene) return;
  const q = ensureQuests(state);
  if (!q.scenes.includes(scene)) q.scenes.push(scene);
  while (q.scenes.length > MAX_SCENES) q.scenes.shift();
}

function finishQuest(state: GameState, def: QuestDef, env: QuestEnv): void {
  const q = ensureQuests(state);
  delete q.active[def.id];
  if (q.done[def.id] !== undefined) return;
  q.done[def.id] = Math.floor(state.simTime / 86400);
  pay(state, `${def.id}:done`, def.reward, env);
  for (const f of def.world_once ?? []) q.flags[f] = true;
  if (!def.mirror && !def.side) toast(env, 'toast.quest_done', { chapter: def.chapter });
  env.events.push({ type: 'story', name: 'quest_done', x: state.player.position.x, z: state.player.position.z });
  activate(state, env);
}

function moveTo(state: GameState, def: QuestDef, step: QuestStep | undefined, env: QuestEnv): void {
  const q = ensureQuests(state);
  if (!step) return finishQuest(state, def, env);
  q.active[def.id] = { step: step.id, count: 0, since: state.simTime };
  // A step whose goal is `scene:<id>` is finished by showing that scene, so the scene must be queued when the step starts.
  for (const g of goalsOf(step)) if (g.signal?.startsWith('scene:')) queueScene(state, g.signal.slice(6));
  if (!def.mirror && !def.side) toast(env, 'toast.quest_step', { chapter: def.chapter });
}

/** Starts every quest whose requirements are met. Side quests start too, they just never block anything. */
export function activate(state: GameState, env: QuestEnv): void {
  const q = ensureQuests(state);
  for (const def of QUESTS) {
    if (q.done[def.id] !== undefined || q.active[def.id]) continue;
    if (!def.requires.every((r) => q.done[r] !== undefined)) continue;
    if (!conditionMet(state, def.when)) continue;
    const i = firstStepIndex(state, def);
    if (i < 0) {
      finishQuest(state, def, env);
      continue;
    }
    q.active[def.id] = { step: def.steps[i]!.id, count: 0, since: state.simTime };
    for (const g of goalsOf(def.steps[i]!)) if (g.signal?.startsWith('scene:')) queueScene(state, g.signal.slice(6));
    if (!def.mirror && !def.side) toast(env, 'toast.quest_start', { chapter: def.chapter });
  }
}

function complete(state: GameState, def: QuestDef, step: QuestStep, goal: QuestGoal, env: QuestEnv): void {
  const q = ensureQuests(state);
  queueScene(state, goal.scene ?? step.scene);
  pay(state, `${def.id}:${step.id}`, step.reward, env);
  if (goal.flag) q.flags[goal.flag] = true;
  if (goal.next === '$end') return finishQuest(state, def, env);
  const at = def.steps.findIndex((s) => s.id === step.id);
  let next: QuestStep | undefined;
  if (goal.next) next = def.steps.find((s) => s.id === goal.next);
  else {
    const i = firstStepIndex(state, def, at + 1);
    next = i < 0 ? undefined : def.steps[i];
  }
  moveTo(state, def, next, env);
}

/** Feeds one signal into every active quest. Unknown keys are harmless. */
export function emitSignal(state: GameState, key: string, env: QuestEnv, n = 1): void {
  const q = ensureQuests(state);
  for (const id of Object.keys(q.active)) {
    const cur = currentStep(state, id);
    if (!cur) continue;
    const goal = goalsOf(cur.step).find((g) => g.signal === key);
    if (!goal) continue;
    cur.progress.count += Math.max(1, Math.floor(n));
    if (cur.progress.count >= (goal.n ?? 1)) complete(state, cur.def, cur.step, goal, env);
  }
}

/** Signals the engine can read straight from the game events (the rest are emitted by the systems that own them). */
export function signalsOf(ev: GameEvent): string[] {
  switch (ev.type) {
    case 'gatherHit':
      return ev.qty > 0 ? [`gather:${ev.item}`] : [];
    case 'craft':
      return [`craft:${ev.item}`];
    case 'interact':
      return ev.targetId && ev.targetId !== 'world' ? [`talk:${ev.targetId}`] : [];
    case 'capture':
      return [`calm:${ev.animalId}`];
    case 'mob':
      return ev.name === 'calmed' || ev.name === 'dissolve' || ev.name === 'gone' ? [`calm:${ev.mob}`] : [];
    case 'boss':
      return ev.name === 'calmed' || ev.name === 'defeated' ? [`boss:${ev.boss}`] : [];
    default:
      return [];
  }
}

export function onGameEvent(state: GameState, ev: GameEvent, env: QuestEnv): void {
  for (const s of signalsOf(ev)) emitSignal(state, s, env);
}

/** The O1 slice runs prologue / chapter 1 / chapter 2; when it reaches their end Q1 records them and opens chapter 3. */
function mirrorStory(state: GameState, env: QuestEnv): void {
  const st = state.story;
  if (!st) return;
  const q = ensureQuests(state);
  const reached: Record<string, boolean> = {
    lanternLit: st.lanternLit,
    crossing: st.bridgeBuilt || st.dealDone,
    ilCalmed: st.il.calmed,
  };
  for (const def of QUESTS) {
    if (!def.mirror || q.done[def.id] !== undefined) continue;
    if (!reached[def.mirror]) continue;
    // Missing predecessors (a save from before Q1) are filled in order.
    for (const r of def.requires) {
      const rd = BY_ID[r];
      if (rd && q.done[r] === undefined && rd.mirror) finishQuest(state, rd, env);
    }
    finishQuest(state, def, env);
  }
}

/** Every sim tick: story mirror, activation, "enter:<village>" signals (once a second). */
export function tickQuests(state: GameState, dt: number, env: QuestEnv): void {
  const q = ensureQuests(state);
  q.t = (q.t ?? 0) + dt;
  if (q.t < 1) return;
  q.t = 0;
  mirrorStory(state, env);
  activate(state, env);
  if (!Object.keys(q.active).length) return;
  for (const id of humans(state)) {
    const pos = id === state.activeId ? state.player.position : state.slices[id]?.player.position;
    if (!pos) continue;
    for (const v of state.villages) {
      if (Math.hypot(pos.x - v.center.x, pos.z - v.center.z) <= v.radius * VILLAGE_ENTER_R) emitSignal(state, `enter:${v.id}`, env);
    }
  }
}

export function questCommand(state: GameState, cmd: { type: string }, env: QuestEnv): boolean {
  const c = cmd as QuestCommand;
  const q = ensureQuests(state);
  if (c.type === 'questScene') {
    const i = q.scenes.indexOf(c.id);
    if (i >= 0) q.scenes.splice(i, 1);
    emitSignal(state, `scene:${c.id}`, env);
    return true;
  }
  if (c.type === 'questSignal') {
    // Only choices and the client-seen beats may arrive from a device; world facts come from the rules themselves.
    if (/^(choice|draw|horse):/.test(c.key)) emitSignal(state, c.key, env, c.n ?? 1);
    return true;
  }
  return false;
}

/** For the HUD: the pin of the main quest (nearest unfinished non-side quest). */
export function mainQuest(state: GameState): { id: string; chapter: number; step: string; village?: string } | null {
  const q = ensureQuests(state);
  let best: QuestDef | null = null;
  for (const id of Object.keys(q.active)) {
    const d = BY_ID[id];
    if (d && !d.side && (!best || d.chapter > best.chapter)) best = d;
  }
  return best ? { id: best.id, chapter: best.chapter, step: q.active[best.id]!.step, village: best.village } : null;
}

export const hasFlag = (state: GameState, flag: string): boolean => !!ensureQuests(state).flags[flag];

/** Saves from before Q1 get a clean state; everything the O1 slice already finished is mirrored on the next tick. */
export function migrateQuests(state: GameState): void {
  ensureQuests(state);
}

/**
 * O1 story slice, built on the existing rules (inventory, journal, goal markers, tap-to-act), no second quest engine.
 * Prologue (Crossroads Lantern, Iva, mistlings, moon fawn) -> chapter 1 "Bridge over the Quiet" (bridge OR deal with
 * Marta) -> chapter 2 "A Net for Il" (boat + net stations, solo, sequential) -> the lake brightens, diary "The Lantern
 * at the Bottom". Texts are i18n keys `story.*`. Deterministic: no random numbers, only state and sim time.
 */
import type { GameEvent, GameState } from './types.ts';
import { ITEMS, type ItemId } from './data.ts';
import { itemQty, takeItem } from './inventory.ts';
import { PROFILES, applyProfile, isProfileId, type ProfileId } from './profiles.ts';

export interface Spot {
  x: number;
  z: number;
}

export interface StorySites {
  lantern: Spot;
  iva: Spot;
  wisps: Spot;
  fawn1: Spot;
  fawn2: Spot;
  stream: { x: number; z: number; dx: number; dz: number; half: number };
  marta: Spot;
  bridge: Spot;
  shore: Spot;
  ivaShore: Spot;
  il: Spot;
  boat: Spot;
  net: Spot;
}

export type StoryStep = 'lantern' | 'iva' | 'wisps' | 'stream' | 'crossing' | 'shore' | 'boat' | 'net' | 'done';
export type CrossingPath = 'bridge' | 'marta';

export interface StoryCard {
  speaker: string;
  lines: string[];
  idx: number;
  choices: { id: string; key: string }[];
  /** Effect run when the last line is dismissed (or a choice made). */
  after: string;
}

export interface StoryState {
  started: boolean;
  chapter: 0 | 1 | 2 | 3;
  step: StoryStep;
  path: CrossingPath | null;
  card: StoryCard | null;
  lanternLit: boolean;
  bridgeBuilt: boolean;
  dealDone: boolean;
  boatPaid: boolean;
  netPaid: boolean;
  il: {
    t0: number;
    owner: string | null;
    working: boolean;
    progress: number;
    calmed: boolean;
    lakeLight: number;
  };
  fawn: { n: 0 | 1 | 2; shown: boolean; until: number };
  profile: ProfileId;
  mini: Record<string, number>;
  /** Family museum journal: slot -> who filled it and on which sim day. */
  museum: Record<string, { by: string; day: number }>;
  sites: StorySites;
}

export type StoryCommand =
  | { type: 'storyAdvance' }
  | { type: 'storyChoice'; id: string }
  | { type: 'setControlProfile'; profile: ProfileId }
  | { type: 'storyMini'; id: string };

export const MUSEUM_SLOTS = [
  { id: 'lantern_spark', icon: '🏮' },
  { id: 'iva_page', icon: '📜' },
  { id: 'mistling', icon: '☁️' },
  { id: 'fawn_print', icon: '🦌' },
  { id: 'bridge_plank', icon: '🌉' },
  { id: 'marta_token', icon: '🪙' },
  { id: 'il_knot', icon: '🕸️' },
  { id: 'lake_shine', icon: '✨' },
  { id: 'fireflies_jar', icon: '🫙' },
  { id: 'garden_sprout', icon: '🌱' },
  { id: 'pet_pawprint', icon: '🐾' },
] as const;
export type MuseumSlotId = (typeof MUSEUM_SLOTS)[number]['id'];

export const MINI_GAMES = ['fireflies', 'garden', 'pet'] as const;
export type MiniGameId = (typeof MINI_GAMES)[number];

const MINI_SLOT: Record<MiniGameId, MuseumSlotId> = {
  fireflies: 'fireflies_jar',
  garden: 'garden_sprout',
  pet: 'pet_pawprint',
};

export const COSTS = {
  bridge: [['plank', 6], ['rope', 2]] as [ItemId, number][],
  deal: [['fiber', 4]] as [ItemId, number][],
  boat: [['plank', 3]] as [ItemId, number][],
  net: [['rope', 3]] as [ItemId, number][],
};

/** Il's rhythm. The telegraph is longer than the Family minimum (1.2 s); no phase ever hurts anyone. */
export const IL_PERIOD = 9;
export const IL_TELEGRAPH = 2.4;
export const IL_ATTACK = 1;
export const IL_WORK_SEC = 10;
export const STATION_R = 4.5;
export const TALK_R = 3.2;

export type IlClip = 'telegraph' | 'attack' | 'open';

export function ilClip(simTime: number, t0: number): { clip: IlClip; t: number } {
  const t = (((simTime - t0) % IL_PERIOD) + IL_PERIOD) % IL_PERIOD;
  if (t < IL_TELEGRAPH) return { clip: 'telegraph', t };
  if (t < IL_TELEGRAPH + IL_ATTACK) return { clip: 'attack', t };
  return { clip: 'open', t };
}

const at = (cx: number, cz: number, ang: number, r: number): Spot => ({ x: cx + Math.sin(ang) * r, z: cz + Math.cos(ang) * r });

export function computeStorySites(
  camp: { x: number; z: number },
  lake: { x: number; z: number },
  heightAt: (x: number, z: number) => number,
  waterLevel: number,
): StorySites {
  const face = Math.atan2(lake.x - camp.x, lake.z - camp.z);
  const lantern = at(camp.x, camp.z, face + 1.15, 11);
  const campfire = { x: camp.x + 2.6, z: camp.z - 1.4 };
  // Shore: walk from the lake centre towards camp until the ground rises above the water.
  const toCamp = Math.atan2(camp.x - lake.x, camp.z - lake.z);
  const total = Math.hypot(camp.x - lake.x, camp.z - lake.z);
  let shoreT = total;
  for (let t = 0; t < total; t += 2) {
    const p = at(lake.x, lake.z, toCamp, t);
    if (heightAt(p.x, p.z) > waterLevel + 0.45) {
      shoreT = t;
      break;
    }
  }
  const shore = at(lake.x, lake.z, toCamp, shoreT);
  const dx = Math.sin(toCamp + Math.PI / 2);
  const dz = Math.cos(toCamp + Math.PI / 2);
  const land = (off: number, along: number): Spot => ({
    x: shore.x + Math.sin(toCamp) * along + dx * off,
    z: shore.z + Math.cos(toCamp) * along + dz * off,
  });
  // Quiet stream: halfway between camp and the shore, across the path.
  const sx = camp.x + (shore.x - camp.x) * 0.5;
  const sz = camp.z + (shore.z - camp.z) * 0.5;
  const toCampDir = { x: Math.sin(toCamp), z: Math.cos(toCamp) };
  return {
    lantern,
    iva: { x: lantern.x + 1.6, z: lantern.z + 0.9 },
    wisps: { x: campfire.x + 1.3, z: campfire.z + 1.0 },
    fawn1: { x: lantern.x - 9, z: lantern.z + 6 },
    fawn2: at(camp.x, camp.z, face - 1.3, 22),
    stream: { x: sx, z: sz, dx, dz, half: 30 },
    marta: { x: sx + toCampDir.x * 3.5 + dx * 4.5, z: sz + toCampDir.z * 3.5 + dz * 4.5 },
    bridge: { x: sx, z: sz },
    shore,
    ivaShore: land(-6, 2.5),
    il: at(lake.x, lake.z, toCamp, Math.max(0, shoreT - 11)),
    boat: land(-3.5, 1.5),
    net: land(4.5, 1.5),
  };
}

export function initialStory(sites: StorySites): StoryState {
  return {
    started: false,
    chapter: 0,
    step: 'lantern',
    path: null,
    card: null,
    lanternLit: false,
    bridgeBuilt: false,
    dealDone: false,
    boatPaid: false,
    netPaid: false,
    il: { t0: 0, owner: null, working: false, progress: 0, calmed: false, lakeLight: 0 },
    fawn: { n: 0, shown: false, until: 0 },
    profile: 'adventurer',
    mini: {},
    museum: {},
    sites,
  };
}

/** Old saves/snapshots have no story: give them a fresh one at the current sites. */
export function ensureStory(state: GameState, sites: StorySites): StoryState {
  if (!state.story) state.story = initialStory(sites);
  else if (!state.story.sites) state.story.sites = sites;
  return state.story;
}

export interface StoryTarget {
  id: 'lantern' | 'iva' | 'wisps' | 'marta' | 'bridge' | 'boat' | 'net';
  x: number;
  z: number;
  r: number;
  prompt: string;
}

/** What can be used right now. The same list drives the prompt, the pin and the action button. */
export function storyTargets(state: GameState): StoryTarget[] {
  const st = state.story;
  if (!st || st.card) return [];
  const s = st.sites;
  switch (st.step) {
    case 'lantern':
      return [{ id: 'lantern', ...s.lantern, r: TALK_R, prompt: 'story.p_light' }];
    case 'iva':
      return [{ id: 'iva', ...s.iva, r: TALK_R, prompt: 'story.p_talk' }];
    case 'wisps':
      return [{ id: 'wisps', ...s.wisps, r: TALK_R, prompt: 'story.p_greet' }];
    case 'stream':
      return [{ id: 'marta', ...s.marta, r: TALK_R, prompt: 'story.p_talk' }];
    case 'crossing':
      return st.path === 'bridge'
        ? [
            { id: 'bridge', ...s.bridge, r: 4, prompt: 'story.p_build' },
            { id: 'marta', ...s.marta, r: TALK_R, prompt: 'story.p_talk' },
          ]
        : [{ id: 'marta', ...s.marta, r: TALK_R, prompt: 'story.p_pay' }];
    case 'shore':
      return [{ id: 'iva', ...s.ivaShore, r: TALK_R + 0.8, prompt: 'story.p_talk' }];
    case 'boat':
      return [{ id: 'boat', ...s.boat, r: STATION_R, prompt: st.il.working ? 'story.p_rowing' : 'story.p_row' }];
    case 'net':
      return [{ id: 'net', ...s.net, r: STATION_R, prompt: st.il.working ? 'story.p_casting' : 'story.p_cast' }];
    default:
      return [];
  }
}

export function storyTargetNear(state: GameState): StoryTarget | null {
  const p = state.player.position;
  let best: StoryTarget | null = null;
  let bestD = Infinity;
  for (const t of storyTargets(state)) {
    const d = Math.hypot(t.x - p.x, t.z - p.z);
    if (d <= t.r && d < bestD) {
      best = t;
      bestD = d;
    }
  }
  return best;
}

const PIN: Record<StoryTarget['id'], { icon: string; ru: string; en: string }> = {
  lantern: { icon: '🏮', ru: 'Фонарь Перекрёстка', en: 'Crossroads Lantern' },
  iva: { icon: '👻', ru: 'Ива', en: 'Iva' },
  wisps: { icon: '☁️', ru: 'Хмарьки', en: 'Mistlings' },
  marta: { icon: '🧶', ru: 'Марта', en: 'Marta' },
  bridge: { icon: '🌉', ru: 'Мост через Тихую', en: 'Bridge over the Quiet' },
  boat: { icon: '🛶', ru: 'Лодка', en: 'Boat' },
  net: { icon: '🕸️', ru: 'Сеть для Ила', en: 'Net for Il' },
};

/** One world pin for the current step. Nothing until the player has touched the story (fresh games show no pins). */
export function storyPin(state: GameState): { id: string; x: number; z: number; icon: string; label: { ru: string; en: string } } | null {
  const st = state.story;
  if (!st || !st.started || st.card || !PROFILES[st.profile].markers) return null;
  const t = storyTargets(state)[0];
  if (!t) return null;
  const meta = PIN[t.id];
  return { id: `story:${t.id}`, x: t.x, z: t.z, icon: meta.icon, label: { ru: meta.ru, en: meta.en } };
}

export interface StoryEnv {
  events: GameEvent[];
  day: number;
}

const toast = (env: StoryEnv, key: string, args?: Record<string, string | number>): void => {
  env.events.push({ type: 'toast', key, args });
};

function openCard(st: StoryState, speaker: string, lines: string[], after = '', choices: { id: string; key: string }[] = []): void {
  st.card = { speaker, lines, idx: 0, choices, after };
}

function fill(state: GameState, slot: MuseumSlotId, env: StoryEnv): void {
  const st = state.story;
  if (st.museum[slot]) return;
  st.museum[slot] = { by: state.activeId, day: env.day };
  toast(env, 'story.toast_slot');
}

function diary(state: GameState, key: string): void {
  if (!state.journal.includes(key)) state.journal.push(key);
}

function missing(state: GameState, cost: [ItemId, number][]): [ItemId, number][] {
  return cost.filter(([id, n]) => itemQty(state.inventory, id) < n);
}

function pay(state: GameState, cost: [ItemId, number][]): boolean {
  if (missing(state, cost).length) return false;
  for (const [id, n] of cost) takeItem(state.inventory, id, n);
  return true;
}

function needToast(state: GameState, cost: [ItemId, number][], env: StoryEnv): void {
  const m = missing(state, cost);
  toast(env, 'story.toast_need', { list: m.map(([id, n]) => `${ITEMS[id]?.icon ?? id} ${itemQty(state.inventory, id)}/${n}`).join(', ') });
}

function showFawn(st: StoryState, n: 1 | 2, simTime: number): void {
  st.fawn = { n, shown: true, until: simTime + 90 };
}

/** The action button (and tap on the prompt) while a story target is in reach. Returns true when it was used. */
export function storyAction(state: GameState, env: StoryEnv): boolean {
  const st = state.story;
  if (!st) return false;
  if (st.card) {
    advanceCard(state, env);
    return true;
  }
  const near = storyTargetNear(state);
  if (!near) return false;
  st.started = true;
  switch (near.id) {
    case 'lantern':
      openCard(st, 'narrator', ['story.lantern_1', 'story.lantern_2'], 'lantern_lit');
      return true;
    case 'iva':
      if (st.step === 'iva') openCard(st, 'iva', ['story.iva_1', 'story.iva_2', 'story.iva_3'], 'iva_page');
      else openCard(st, 'iva', ['story.shore_1', 'story.shore_2', 'story.shore_3'], 'to_boat');
      return true;
    case 'wisps':
      openCard(st, 'narrator', ['story.wisps_1', 'story.wisps_2'], 'wisps_done');
      return true;
    case 'marta':
      if (st.step === 'stream') {
        openCard(st, 'marta', ['story.marta_1', 'story.marta_2'], '', [
          { id: 'bridge', key: 'story.choice_bridge' },
          { id: 'deal', key: 'story.choice_deal' },
        ]);
      } else if (st.path === 'marta') {
        if (!pay(state, COSTS.deal)) needToast(state, COSTS.deal, env);
        else openCard(st, 'marta', ['story.deal_done_1', 'story.deal_done_2'], 'deal_done');
      } else {
        openCard(st, 'marta', ['story.marta_wait'], '');
      }
      return true;
    case 'bridge':
      if (!pay(state, COSTS.bridge)) needToast(state, COSTS.bridge, env);
      else openCard(st, 'narrator', ['story.bridge_done_1', 'story.bridge_done_2'], 'bridge_done');
      return true;
    case 'boat':
    case 'net': {
      const paid = near.id === 'boat' ? st.boatPaid : st.netPaid;
      if (!paid) {
        if (st.path === 'bridge') {
          const cost = near.id === 'boat' ? COSTS.boat : COSTS.net;
          if (!pay(state, cost)) {
            needToast(state, cost, env);
            return true;
          }
        }
        if (near.id === 'boat') st.boatPaid = true;
        else st.netPaid = true;
      }
      if (st.il.owner && st.il.owner !== state.activeId && st.il.working) {
        toast(env, 'story.toast_solo');
        return true;
      }
      if (!st.il.t0) st.il.t0 = state.simTime;
      st.il.owner = state.activeId;
      st.il.working = true;
      env.events.push({ type: 'story', name: near.id === 'boat' ? 'row' : 'cast', x: near.x, z: near.z });
      return true;
    }
  }
  return false;
}

function advanceCard(state: GameState, env: StoryEnv): void {
  const st = state.story;
  const c = st.card;
  if (!c) return;
  if (c.choices.length && c.idx >= c.lines.length - 1) return;
  if (c.idx < c.lines.length - 1) {
    c.idx++;
    return;
  }
  st.card = null;
  finish(state, c.after, env);
}

function finish(state: GameState, after: string, env: StoryEnv): void {
  const st = state.story;
  switch (after) {
    case 'lantern_lit':
      st.lanternLit = true;
      st.step = 'iva';
      diary(state, 'journal.story_lantern');
      fill(state, 'lantern_spark', env);
      showFawn(st, 1, state.simTime);
      env.events.push({ type: 'story', name: 'lantern_lit', x: st.sites.lantern.x, z: st.sites.lantern.z });
      break;
    case 'iva_page':
      st.step = 'wisps';
      diary(state, 'journal.story_iva_page');
      fill(state, 'iva_page', env);
      break;
    case 'wisps_done':
      st.step = 'stream';
      st.chapter = 1;
      diary(state, 'journal.story_mistlings');
      fill(state, 'mistling', env);
      showFawn(st, 2, state.simTime);
      toast(env, 'story.toast_ch1');
      break;
    case 'bridge_pick':
      st.path = 'bridge';
      st.step = 'crossing';
      break;
    case 'deal_pick':
      st.path = 'marta';
      st.step = 'crossing';
      break;
    case 'bridge_done':
      st.bridgeBuilt = true;
      st.step = 'shore';
      st.chapter = 2;
      diary(state, 'journal.story_bridge');
      fill(state, 'bridge_plank', env);
      env.events.push({ type: 'story', name: 'bridge_built', x: st.sites.bridge.x, z: st.sites.bridge.z });
      toast(env, 'story.toast_ch2');
      break;
    case 'deal_done':
      st.dealDone = true;
      st.step = 'shore';
      st.chapter = 2;
      diary(state, 'journal.story_deal');
      fill(state, 'marta_token', env);
      toast(env, 'story.toast_ch2');
      break;
    case 'to_boat':
      st.step = 'boat';
      break;
    case 'il_freed':
      st.step = 'done';
      st.chapter = 3;
      diary(state, 'journal.story_il');
      diary(state, 'journal.story_lantern_deep');
      fill(state, 'il_knot', env);
      break;
  }
}

function pickChoice(state: GameState, id: string): void {
  const st = state.story;
  const c = st.card;
  if (!c || !c.choices.some((x) => x.id === id)) return;
  if (id === 'bridge') openCard(st, 'marta', ['story.pick_bridge'], 'bridge_pick');
  else if (id === 'deal') openCard(st, 'marta', ['story.pick_deal'], 'deal_pick');
}

/** Commands owned by the story. Returns true when the command was one of them. */
export function storyCommand(state: GameState, cmd: { type: string }, env: StoryEnv): boolean {
  const st = state.story;
  if (!st) return false;
  const c = cmd as StoryCommand;
  switch (c.type) {
    case 'storyAdvance':
      advanceCard(state, env);
      return true;
    case 'storyChoice':
      pickChoice(state, c.id);
      return true;
    case 'setControlProfile':
      if (isProfileId(c.profile)) applyProfile(state, c.profile);
      return true;
    case 'storyMini': {
      if (!(MINI_GAMES as readonly string[]).includes(c.id)) return true;
      const n = (st.mini[c.id] ?? 0) + 1;
      st.mini[c.id] = n;
      fill(state, MINI_SLOT[c.id as MiniGameId], env);
      toast(env, 'story.toast_mini', { n });
      return true;
    }
  }
  return false;
}

/** World clock part: Il's lake light and the fawn's timeout. One call per world step. */
export function tickStoryWorld(state: GameState, dt: number): void {
  const st = state.story;
  if (!st) return;
  if (st.il.working && st.il.owner && state.players[st.il.owner] && !state.players[st.il.owner]!.online) st.il.working = false;
  if (st.il.calmed && st.il.lakeLight < 1) st.il.lakeLight = Math.min(1, st.il.lakeLight + dt / 20);
  if (st.fawn.shown && state.simTime > st.fawn.until) st.fawn.shown = false;
}

/** Per-player part: stations and the fawn meeting. Only the owner of the encounter advances it (solo). */
export function tickStoryPlayer(state: GameState, dt: number, env: StoryEnv): void {
  const st = state.story;
  if (!st) return;
  const p = state.player.position;
  if (st.fawn.shown) {
    const s = st.fawn.n === 1 ? st.sites.fawn1 : st.sites.fawn2;
    if (Math.hypot(s.x - p.x, s.z - p.z) < 6) {
      st.fawn.shown = false;
      diary(state, st.fawn.n === 1 ? 'journal.story_fawn_1' : 'journal.story_fawn_2');
      if (st.fawn.n === 2) fill(state, 'fawn_print', env);
      env.events.push({ type: 'story', name: 'fawn_seen', x: s.x, z: s.z });
    }
  }
  if ((st.step === 'boat' || st.step === 'net') && st.il.working && st.il.owner === state.activeId) {
    const s = st.step === 'boat' ? st.sites.boat : st.sites.net;
    if (Math.hypot(s.x - p.x, s.z - p.z) > STATION_R + 1) {
      st.il.working = false;
      toast(env, 'story.toast_left');
      return;
    }
    if (ilClip(state.simTime, st.il.t0).clip === 'open') {
      st.il.progress = Math.min(1, st.il.progress + dt / IL_WORK_SEC);
      if (st.il.progress >= 1) {
        st.il.progress = 0;
        st.il.working = false;
        if (st.step === 'boat') {
          st.step = 'net';
          toast(env, 'story.toast_boat_done');
          env.events.push({ type: 'story', name: 'station_done', x: s.x, z: s.z });
        } else {
          st.il.calmed = true;
          st.il.owner = null;
          openCard(st, 'il', ['story.il_1', 'story.il_2', 'story.il_3', 'story.il_4'], 'il_freed');
          env.events.push({ type: 'story', name: 'il_freed', x: st.sites.il.x, z: st.sites.il.z });
        }
      }
    }
  }
}

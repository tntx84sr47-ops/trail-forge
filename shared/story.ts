/**
 * O1 story slice, built on the existing rules (inventory, journal, goal markers, tap-to-act), no second quest engine.
 * Prologue (Crossroads Lantern, Iva's diary page, mist, moon fawn) -> chapter 1 "Bridge over the Quiet" (bridge OR deal with
 * Marta) -> chapter 2 "A Net for Il" (boat + net stations, solo, sequential) -> the lake brightens, diary "The Lantern
 * at the Bottom". Words come from the story canon (`@canon:` references, see client/src/i18n/canon.ts); the rest are i18n
 * keys `story.*`. Optional side quest "Signatures on Jacqueline's cast" (no timer, `st.cast`). Deterministic: no random numbers, only state and sim time.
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
  /** Player who opened the card: only they drive it, the others nearby read along. */
  by: string;
  at: Spot;
  /** Sim time of the last touch; an idle card is dropped so it can never block the other player. */
  t: number;
}

export type IlStationId = 'boat' | 'net';

/** Progress belongs to the station, not to the person: it never rolls back when someone leaves. */
export interface IlStation {
  owner: string | null;
  progress: number;
  done: boolean;
  /** The companion carries on after the owner dropped off the server. */
  helper: boolean;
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
    boat: IlStation;
    net: IlStation;
    calmed: boolean;
    lakeLight: number;
  };
  fawn: { n: 0 | 1 | 2; shown: boolean; until: number };
  mini: Record<string, number>;
  cast: CastQuest;
  /** Family museum journal: slot -> who filled it and on which sim day. */
  museum: Record<string, { by: string; day: number }>;
  sites: StorySites;
}

/** Optional quest "Signatures on Jacqueline's cast": no timer, any player, any order. Adam's signature is his Little Explorer drawing. */
export interface CastQuest {
  on: boolean;
  marta: boolean;
  fisher: boolean;
  off: boolean;
}

export type StoryCommand =
  | { type: 'storyAdvance' }
  | { type: 'storySkip' }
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
  { id: 'adam_sun', icon: '☀️' },
  { id: 'signed_cast', icon: '🖊️' },
] as const;
export type MuseumSlotId = (typeof MUSEUM_SLOTS)[number]['id'];

export const MINI_GAMES = ['fireflies', 'garden', 'pet', 'draw'] as const;
export type MiniGameId = (typeof MINI_GAMES)[number];

const MINI_SLOT: Record<MiniGameId, MuseumSlotId> = {
  fireflies: 'fireflies_jar',
  garden: 'garden_sprout',
  pet: 'pet_pawprint',
  draw: 'adam_sun',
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
/** A story card nobody touched for this long is closed so it cannot hold up the other player. */
export const CARD_IDLE_SEC = 60;
/** The other player reads a card along when they stand this close to where it was opened. */
export const CARD_WATCH_R = 40;

export type IlClip = 'telegraph' | 'attack' | 'open';

export function ilClip(simTime: number, t0: number): { clip: IlClip; t: number } {
  const t = (((simTime - t0) % IL_PERIOD) + IL_PERIOD) % IL_PERIOD;
  if (t < IL_TELEGRAPH) return { clip: 'telegraph', t };
  if (t < IL_TELEGRAPH + IL_ATTACK) return { clip: 'attack', t };
  return { clip: 'open', t };
}

/** Card lines taken from one canon scene: `ln('ch1_done', 0, 1)` is its first line. */
const ln = (scene: string, from: number, to: number): string[] => Array.from({ length: to - from }, (_, k) => `@canon:line:${scene}:${from + k}`);
const cn = (scene: string, id: string, cost?: string): string => `@canon:choice:${scene}:${id}${cost ? `|${cost}` : ''}`;

/** Every canon scene the story reads and how many lines it uses; a test checks them against data/story/act1-dialog.json. */
export const CANON_SCENES: Record<string, number> = {
  pro_lantern_lit: 5,
  pro_mist: 4,
  pro_fawn: 2,
  pro_cast: 3,
  cast_sign_start: 2,
  cast_sign_marta: 1,
  cast_sign_fisher: 1,
  cast_sign_adam: 2,
  cast_off: 2,
  ch1_marta_meet: 3,
  ch1_choice: 1,
  ch1_build: 2,
  ch1_ferry: 2,
  ch1_done: 1,
  ch2_missing: 2,
  ch2_found: 3,
  ch2_boss_intro: 2,
  ch2_il_calm: 2,
  ch2_lantern_bottom: 4,
};
export const CANON_PAGES = ['iva_01', 'iva_04'];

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

const freshStation = (): IlStation => ({ owner: null, progress: 0, done: false, helper: false });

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
    il: { t0: 0, boat: freshStation(), net: freshStation(), calmed: false, lakeLight: 0 },
    fawn: { n: 0, shown: false, until: 0 },
    mini: {},
    cast: { on: false, marta: false, fisher: false, off: false },
    museum: {},
    sites,
  };
}

/** Old saves/snapshots have no story: give them a fresh one at the current sites. */
export function ensureStory(state: GameState, sites: StorySites): StoryState {
  if (!state.story) state.story = initialStory(sites);
  else if (!state.story.sites) state.story.sites = sites;
  migrateStory(state);
  return state.story;
}

/** Saves from before the two-station Il (single owner/progress) and before the per-phone control profile. */
export function migrateStory(state: GameState): void {
  const st = state.story as unknown as { il: Record<string, unknown>; step: StoryStep; profile?: unknown; card?: Partial<StoryCard> | null } | undefined;
  if (!st) return;
  const legacy = st.profile;
  if (legacy !== undefined) delete st.profile;
  const cast = (st as unknown as { cast?: Partial<CastQuest> }).cast;
  (st as unknown as { cast: CastQuest }).cast = { on: !!cast?.on, marta: !!cast?.marta, fisher: !!cast?.fisher, off: !!cast?.off };
  if (!isProfileId(state.controlProfile)) state.controlProfile = isProfileId(legacy) ? legacy : 'adventurer';
  const il = st.il as { t0: number; calmed: boolean; lakeLight: number; progress?: number; boat?: IlStation; net?: IlStation };
  if (!il.boat || !il.net) {
    const old = typeof il.progress === 'number' ? il.progress : 0;
    const past = st.step === 'net' || st.step === 'done';
    il.boat = { owner: null, progress: st.step === 'boat' ? old : 0, done: past, helper: false };
    il.net = { owner: null, progress: st.step === 'net' ? old : 0, done: st.step === 'done' || il.calmed, helper: false };
    for (const k of ['owner', 'working', 'progress']) delete (il as Record<string, unknown>)[k];
  }
  if (st.card && typeof st.card.by !== 'string') st.card = null;
}

export interface StoryTarget {
  id: 'lantern' | 'iva' | 'wisps' | 'marta' | 'bridge' | 'boat' | 'net' | 'cast_marta' | 'cast_fisher' | 'cast_off';
  x: number;
  z: number;
  r: number;
  prompt: string;
}

/** Members who are connected right now (a single-device game counts one). */
export function onlineHumans(state: GameState): number {
  let n = 0;
  for (const m of Object.values(state.players)) if (m.online) n++;
  return n;
}

export const ilWorking = (st: StoryState): boolean => !!(st.il.boat.owner || st.il.net.owner || st.il.boat.helper || st.il.net.helper);

/** Whole-encounter progress 0..1 for Il's calm meter. */
export function ilProgress(st: StoryState): number {
  const v = (x: IlStation): number => (x.done ? 1 : x.progress);
  return (v(st.il.boat) + v(st.il.net)) / 2;
}

/**
 * The boat always works. The net waits for the boat when one person plays; two players can use both stations at once,
 * and once somebody has started a station the other one is never locked behind it again.
 */
export function stationOpen(state: GameState, which: IlStationId): boolean {
  const st = state.story;
  if (which === 'boat') return true;
  return st.il.boat.done || st.il.boat.progress > 0 || st.il.net.progress > 0 || onlineHumans(state) >= 2;
}

/** Adam's signature is his drawing from Little Explorer (any time, but it only counts once the quest has begun). */
export const castAdam = (st: StoryState): boolean => st.cast.on && (st.mini.draw ?? 0) > 0;

/** True once every signature is on the cast and it can come off. */
export const castReady = (st: StoryState): boolean => st.cast.on && !st.cast.off && st.cast.marta && st.cast.fisher && castAdam(st);

/** Jacqueline's cast is off (the hook for two-handed actions; the combat and role rules are not part of O1). */
export const jacquelineCastOff = (state: GameState): boolean => !!state.story?.cast.off;

/** The optional cast quest: ask Marta or the fisher's wife, then take the cast off at the campfire. Never first in the list. */
function castTargets(state: GameState): StoryTarget[] {
  const st = state.story;
  const c = st.cast;
  if (c.off || st.chapter < 1) return [];
  if (state.companions?.jacqueline?.present === false) return []; // LEAD J1 #13: the cast is hers; a solo world has no cast to sign
  const s = st.sites;
  const out: StoryTarget[] = [];
  if (castReady(st)) {
    out.push({ id: 'cast_off', ...s.wisps, r: TALK_R, prompt: 'story.p_cast_off' });
    return out;
  }
  const ask = c.on ? 'story.p_sign' : 'story.p_sign_ask';
  if (!c.marta) out.push({ id: 'cast_marta', ...s.marta, r: TALK_R, prompt: ask });
  if (st.chapter >= 2 && !c.fisher) out.push({ id: 'cast_fisher', ...s.ivaShore, r: TALK_R + 0.8, prompt: ask });
  return out;
}

/** What can be used right now. The same list drives the prompt, the pin and the action button. */
export function storyTargets(state: GameState): StoryTarget[] {
  const st = state.story;
  if (!st || st.card) return [];
  return [...mainTargets(state), ...castTargets(state)];
}

function mainTargets(state: GameState): StoryTarget[] {
  const st = state.story;
  const s = st.sites;
  switch (st.step) {
    case 'lantern':
      return [{ id: 'lantern', ...s.lantern, r: TALK_R, prompt: 'story.p_light' }];
    case 'iva':
      return [{ id: 'iva', ...s.iva, r: TALK_R, prompt: 'story.p_read' }];
    case 'wisps':
      return [{ id: 'wisps', ...s.wisps, r: TALK_R, prompt: 'story.p_look' }];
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
    case 'net': {
      const out: StoryTarget[] = [];
      if (!st.il.boat.done) out.push({ id: 'boat', ...s.boat, r: STATION_R, prompt: st.il.boat.owner === state.activeId ? 'story.p_rowing' : 'story.p_row' });
      if (!st.il.net.done && stationOpen(state, 'net')) {
        out.push({ id: 'net', ...s.net, r: STATION_R, prompt: st.il.net.owner === state.activeId ? 'story.p_casting' : 'story.p_cast' });
      }
      return out;
    }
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
  iva: { icon: '📜', ru: 'Страница Ивы', en: "Iva's page" },
  wisps: { icon: '☁️', ru: 'Туман у костра', en: 'Mist by the fire' },
  marta: { icon: '🧶', ru: 'Марта', en: 'Marta' },
  bridge: { icon: '🌉', ru: 'Мост через Тихую', en: 'Bridge over the Quiet' },
  boat: { icon: '🛶', ru: 'Лодка', en: 'Boat' },
  net: { icon: '🕸️', ru: 'Сеть для Ила', en: 'Net for Il' },
  cast_marta: { icon: '🖊️', ru: 'Подпись на гипсе: Марта', en: 'Cast signature: Marta' },
  cast_fisher: { icon: '🖊️', ru: 'Подпись на гипсе: рыбак', en: 'Cast signature: the fisher' },
  cast_off: { icon: '🩹', ru: 'Снять гипс Жаклин', en: "Take off Jacqueline's cast" },
};

/** One world pin for the current step. Nothing until the player has touched the story (fresh games show no pins). */
export function storyPin(state: GameState): { id: string; x: number; z: number; icon: string; label: { ru: string; en: string } } | null {
  const st = state.story;
  if (!st || !st.started || st.card || !PROFILES[state.controlProfile ?? 'adventurer'].markers) return null;
  const t = storyTargets(state)[0];
  if (!t) return null;
  const meta = PIN[t.id];
  return { id: `story:${t.id}`, x: t.x, z: t.z, icon: meta.icon, label: { ru: meta.ru, en: meta.en } };
}

export interface StoryEnv {
  events: GameEvent[];
  day: number;
}

/** A toast for the player who acted (the server routes it by `pid`). */
const toast = (env: StoryEnv, key: string, args?: Record<string, string | number>, pid?: string): void => {
  env.events.push(pid ? { type: 'toast', key, args, pid } : { type: 'toast', key, args });
};

/** A toast for every connected member: the whole family sees what one of them achieved. */
function toastAll(state: GameState, env: StoryEnv, key: string, args?: Record<string, string | number>): void {
  const ids = Object.values(state.players).filter((m) => m.online).map((m) => m.id);
  if (!ids.length) toast(env, key, args);
  for (const id of ids) toast(env, key, args, id);
}

function openCard(
  state: GameState,
  speaker: string,
  lines: string[],
  after = '',
  choices: { id: string; key: string }[] = [],
  by: string = state.activeId,
): void {
  const where = by === state.activeId ? state.player.position : (state.slices[by]?.player.position ?? state.player.position);
  state.story.card = { speaker, lines, idx: 0, choices, after, by, at: { x: where.x, z: where.z }, t: state.simTime };
}

/** Only the player who opened a card drives it; on a single device anybody may. */
export function drives(state: GameState, c: StoryCard): boolean {
  return c.by === state.activeId || onlineHumans(state) <= 1 || !state.players[c.by]?.online;
}

function fill(state: GameState, slot: MuseumSlotId, env: StoryEnv): void {
  const st = state.story;
  if (st.museum[slot]) return;
  st.museum[slot] = { by: state.activeId, day: env.day };
  toastAll(state, env, 'story.toast_slot');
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
  toast(env, 'story.toast_need', { list: m.map(([id, n]) => `${ITEMS[id]?.icon ?? id} ${itemQty(state.inventory, id)}/${n}`).join(', ') }, state.activeId);
}

function showFawn(st: StoryState, n: 1 | 2, simTime: number): void {
  st.fawn = { n, shown: true, until: simTime + 90 };
}

/** The action button (and tap on the prompt) while a story target is in reach. Returns true when it was used. */
export function storyAction(state: GameState, env: StoryEnv): boolean {
  const st = state.story;
  if (!st) return false;
  if (st.card) {
    if (!drives(state, st.card)) return false;
    advanceCard(state, env);
    return true;
  }
  const near = storyTargetNear(state);
  if (!near) return false;
  st.started = true;
  switch (near.id) {
    case 'lantern':
      openCard(state, 'narrator', ln('pro_lantern_lit', 0, 3), 'lantern_lit');
      return true;
    case 'iva':
      if (st.step === 'iva') openCard(state, 'jacqueline', [...ln('pro_lantern_lit', 3, 5), '@canon:page:iva_01'], 'iva_page');
      else openCard(state, 'fisher_wife', [...ln('ch2_missing', 0, 2), ...ln('ch2_found', 0, 3), ...ln('ch2_boss_intro', 0, 2)], 'to_boat');
      return true;
    case 'wisps':
      openCard(state, 'jacqueline', [...ln('pro_mist', 0, 4), ...ln('pro_fawn', 0, 2)], 'wisps_done');
      return true;
    case 'marta':
      if (st.step === 'stream') {
        openCard(state, 'marta', [...ln('ch1_marta_meet', 0, 3), ...ln('ch1_choice', 0, 1)], '', [
          { id: 'bridge', key: cn('ch1_choice', 'build', 'story.cost_bridge') },
          { id: 'deal', key: cn('ch1_choice', 'ferry', 'story.cost_ferry') },
        ]);
      } else if (st.path === 'marta') {
        if (!pay(state, COSTS.deal)) needToast(state, COSTS.deal, env);
        else openCard(state, 'marta', ln('ch1_done', 0, 1), 'deal_done');
      } else {
        openCard(state, 'marta', ['story.marta_wait'], '');
      }
      return true;
    case 'cast_marta':
    case 'cast_fisher': {
      const who = near.id === 'cast_marta' ? 'marta' : 'fisher';
      const intro = st.cast.on ? [] : [...ln('pro_cast', 0, 3), ...ln('cast_sign_start', 0, 2)];
      openCard(state, who, [...intro, ...ln(`cast_sign_${who}`, 0, 1)], `cast_sign_${who}`);
      return true;
    }
    case 'cast_off':
      openCard(state, 'jacqueline', ln('cast_off', 0, 2), 'cast_off');
      return true;
    case 'bridge':
      if (!pay(state, COSTS.bridge)) needToast(state, COSTS.bridge, env);
      else openCard(state, 'narrator', ['story.bridge_done_1', 'story.bridge_done_2', ...ln('ch1_done', 0, 1)], 'bridge_done');
      return true;
    case 'boat':
    case 'net': {
      const which: IlStationId = near.id;
      const S = st.il[which];
      const paid = which === 'boat' ? st.boatPaid : st.netPaid;
      if (!paid) {
        if (st.path === 'bridge') {
          const cost = which === 'boat' ? COSTS.boat : COSTS.net;
          if (!pay(state, cost)) {
            needToast(state, cost, env);
            return true;
          }
        }
        if (which === 'boat') st.boatPaid = true;
        else st.netPaid = true;
      }
      if (S.owner && S.owner !== state.activeId && state.players[S.owner]?.online) {
        toast(env, 'story.toast_solo', undefined, state.activeId);
        return true;
      }
      if (!st.il.t0) st.il.t0 = state.simTime;
      const other = st.il[which === 'boat' ? 'net' : 'boat'];
      if (other.owner === state.activeId) other.owner = null;
      S.owner = state.activeId;
      S.helper = false;
      env.events.push({ type: 'story', name: which === 'boat' ? 'row' : 'cast', x: near.x, z: near.z });
      return true;
    }
  }
  return false;
}

function advanceCard(state: GameState, env: StoryEnv): void {
  const st = state.story;
  const c = st.card;
  if (!c || !drives(state, c)) return;
  if (c.choices.length && c.idx >= c.lines.length - 1) return;
  c.t = state.simTime;
  if (c.idx < c.lines.length - 1) {
    c.idx++;
    return;
  }
  st.card = null;
  finish(state, c.after, env);
}

/**
 * One-tap skip: close a plain card (run `after`), or jump to the choice buttons on a
 * mandatory-choice card. Never picks a choice for the player.
 */
function skipCard(state: GameState, env: StoryEnv): void {
  const st = state.story;
  const c = st.card;
  if (!c || !drives(state, c)) return;
  c.t = state.simTime;
  if (c.choices.length) {
    const last = Math.max(0, c.lines.length - 1);
    if (c.idx < last) c.idx = last;
    return;
  }
  st.card = null;
  finish(state, c.after, env);
}

const castCount = (st: StoryState): number => (st.cast.marta ? 1 : 0) + (st.cast.fisher ? 1 : 0) + (castAdam(st) ? 1 : 0);

function castToast(state: GameState, env: StoryEnv): void {
  const n = castCount(state.story);
  toastAll(state, env, n >= 3 ? 'story.toast_cast_ready' : 'story.toast_cast_sign', { n });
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
      toastAll(state, env, 'story.toast_ch1');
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
      toastAll(state, env, 'story.toast_ch2');
      break;
    case 'deal_done':
      st.dealDone = true;
      st.step = 'shore';
      st.chapter = 2;
      diary(state, 'journal.story_deal');
      fill(state, 'marta_token', env);
      toastAll(state, env, 'story.toast_ch2');
      break;
    case 'cast_sign_marta':
    case 'cast_sign_fisher':
      st.cast.on = true;
      if (after === 'cast_sign_marta') st.cast.marta = true;
      else st.cast.fisher = true;
      castToast(state, env);
      break;
    case 'cast_off':
      st.cast.off = true;
      diary(state, 'journal.story_cast_off');
      fill(state, 'signed_cast', env);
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
  if (!c || !drives(state, c) || !c.choices.some((x) => x.id === id)) return;
  if (id === 'bridge') openCard(state, 'hero', ln('ch1_build', 0, 2), 'bridge_pick');
  else if (id === 'deal') openCard(state, 'ferryman', ln('ch1_ferry', 0, 2), 'deal_pick');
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
    case 'storySkip':
      skipCard(state, env);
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
      toast(env, 'story.toast_mini', { n }, state.activeId);
      if (c.id === 'draw' && n === 1 && st.cast.on && !st.cast.off) {
        toast(env, 'story.toast_cast_adam', undefined, state.activeId);
        castToast(state, env);
      }
      return true;
    }
  }
  return false;
}

function completeStation(state: GameState, which: IlStationId, env: StoryEnv, by: string): void {
  const st = state.story;
  const S = st.il[which];
  const s = st.sites[which];
  S.done = true;
  S.progress = 1;
  S.owner = null;
  S.helper = false;
  env.events.push({ type: 'story', name: 'station_done', x: s.x, z: s.z });
  if (which === 'boat') {
    st.step = 'net';
    toastAll(state, env, 'story.toast_boat_done');
  } else {
    toastAll(state, env, 'story.toast_net_done');
  }
  if (st.il.boat.done && st.il.net.done && !st.il.calmed) {
    st.il.calmed = true;
    finish(state, 'il_freed', env);
    openCard(state, 'narrator', ['story.il_1', ...ln('ch2_il_calm', 0, 2), 'story.il_3', ...ln('ch2_lantern_bottom', 0, 4)], '', [], by);
    env.events.push({ type: 'story', name: 'il_freed', x: st.sites.il.x, z: st.sites.il.z });
  }
}

const STATIONS: IlStationId[] = ['boat', 'net'];

/** World clock part: cards, handover when an owner leaves, the companion's help, Il's lake light, the fawn's timeout. */
export function tickStoryWorld(state: GameState, dt: number, env: StoryEnv): void {
  const st = state.story;
  if (!st) return;
  const c = st.card;
  if (c && (!state.players[c.by]?.online || state.simTime - c.t > CARD_IDLE_SEC)) st.card = null;
  const online = Object.values(state.players).filter((m) => m.online);
  const jac = state.companions?.jacqueline;
  for (const which of STATIONS) {
    const S = st.il[which];
    if (S.owner && !state.players[S.owner]?.online) {
      // The leaver's station is free; the progress stays. The companion keeps it going, whoever stays can take it over.
      S.owner = null;
      if (!S.done && S.progress > 0 && jac?.controller === 'ai' && jac.present !== false && online.length) S.helper = true; // LEAD J1: only a companion that is in this world carries on
      if (!S.done && online.length) for (const m of online) toast(env, which === 'boat' ? 'story.toast_free_boat' : 'story.toast_free_net', undefined, m.id);
    }
    if (S.helper && !S.done) {
      if (S.owner) S.helper = false;
      else if (ilClip(state.simTime, st.il.t0).clip === 'open') {
        S.progress = Math.min(1, S.progress + dt / IL_WORK_SEC);
        if (S.progress >= 1) completeStation(state, which, env, online[0]?.id ?? state.activeId);
      }
    }
  }
  if (st.il.calmed && st.il.lakeLight < 1) st.il.lakeLight = Math.min(1, st.il.lakeLight + dt / 20);
  if (st.fawn.shown && state.simTime > st.fawn.until) st.fawn.shown = false;
}

/** Per-player part: the stations this player works and the fawn meeting. */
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
  if (st.step !== 'boat' && st.step !== 'net') return;
  for (const which of STATIONS) {
    const S = st.il[which];
    if (S.owner !== state.activeId || S.done) continue;
    const s = st.sites[which];
    if (Math.hypot(s.x - p.x, s.z - p.z) > STATION_R + 1) {
      S.owner = null;
      toast(env, 'story.toast_left', undefined, state.activeId);
      continue;
    }
    if (ilClip(state.simTime, st.il.t0).clip === 'open') {
      S.progress = Math.min(1, S.progress + dt / IL_WORK_SEC);
      if (S.progress >= 1) completeStation(state, which, env, state.activeId);
    }
  }
}

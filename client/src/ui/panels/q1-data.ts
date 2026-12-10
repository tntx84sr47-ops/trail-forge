/**
 * T-22 — pure helpers for the Q1 client: dialog scenes from data/story, chapter titles, step objectives, who drives a scene.
 * No DOM and no three.js, so the root vitest can import it. Canon texts are read at render time (never copied).
 */
import act1 from '../../../../data/story/act1-dialog.json';
import act1b from '../../../../data/story/act1b-dialog.json';
import act2 from '../../../../data/story/act2-dialog.json';
import act3 from '../../../../data/story/act3-dialog.json';
import act4 from '../../../../data/story/act4-dialog.json';
import type { GameState } from '../../../../shared/types.ts';
import { QUESTS, currentStep, ensureQuests, mainQuest, questDef, type QuestDef, type QuestGoal, type QuestStep } from '../../../../shared/quests.ts';
import { activeSites } from '../../../../shared/quest-sites.ts';

export type Loc = 'ru' | 'en';
export interface Pair {
  ru: string;
  en: string;
}
export interface SceneLine {
  who: string;
  ru: string;
  en: string;
}
export interface SceneChoice extends Pair {
  id: string;
  next?: string;
}
export interface Scene {
  id: string;
  quest?: string;
  step?: string;
  lines: SceneLine[];
  choices?: SceneChoice[];
}

const FILES = [act1, act1b, act2, act3, act4] as unknown as { speakers: Record<string, Pair>; scenes: Scene[] }[];
const SCENES = new Map<string, Scene>();
const SPEAKERS: Record<string, Pair> = {};
for (const f of FILES) {
  Object.assign(SPEAKERS, f.speakers);
  for (const s of f.scenes) SCENES.set(s.id, s);
}

export const sceneById = (id: string): Scene | undefined => SCENES.get(id);
export const allSceneIds = (): string[] => Array.from(SCENES.keys());

export function speakerName(who: string, loc: Loc, heroName?: string): string {
  if (who === 'hero' && heroName) return heroName;
  return SPEAKERS[who]?.[loc] ?? who;
}

export const SPEAKER_ICON: Record<string, string> = {
  hero: '🧔',
  jacqueline: '👧',
  adam: '👶',
  marta: '🧶',
  iva: '📜',
  soot: '🏴‍☠️',
  rosa: '🦩',
  greta: '🌿',
  boris: '⛏️',
  saveliy: '👴',
  scout: '🏴',
  miner: '⛏️',
  villager: '🏘️',
};

/** Hardcore choice buttons → the signal the quest data waits for. Other scene choices are narration only. */
export const CHOICE_SIGNAL: Record<string, Record<string, string>> = {
  ch15_hardcore: { spare: 'choice:soot_spare', not: 'choice:soot_fight' },
};

/** A scene whose choice the quest waits for: closing it without picking would stall the chapter for good. */
export const isMandatoryChoice = (sceneId: string): boolean => !!CHOICE_SIGNAL[sceneId];

/** What the Skip button does on a card: drop the scene, or (mandatory choice) fast-forward to the choice buttons. */
export function skipAction(sceneId: string, lineCount: number, idx: number): { kind: 'close' } | { kind: 'jump'; idx: number } | { kind: 'none' } {
  if (!isMandatoryChoice(sceneId)) return { kind: 'close' };
  const last = Math.max(0, lineCount - 1);
  return idx < last ? { kind: 'jump', idx: last } : { kind: 'none' };
}

export const CHAPTER_TITLES: Record<string, Pair> = {
  prologue: { ru: 'Пролог: огонь на перекрёстке', en: 'Prologue: the crossroads lantern' },
  cast_signatures: { ru: 'Подписи на гипсе', en: 'Signatures on the cast' },
  courier_road: { ru: 'Путь курьера', en: 'The courier road' },
  mentor_apprentice: { ru: 'Научи ученика', en: 'Teach an apprentice' },
  ch1_bridge: { ru: 'Через ручей', en: 'Across the stream' },
  ch2_net: { ru: 'Сеть и озеро', en: 'The net and the lake' },
  ch3_shrine: { ru: 'Лунный грот', en: 'The Moon Grotto' },
  ch4_thorn: { ru: 'Шипы Леса', en: 'Thorns of the Forest' },
  ch5_breakwood: { ru: 'Бурелом', en: 'Breakwood' },
  ch6_roots: { ru: 'Корни', en: 'The roots' },
  ch7_horses: { ru: 'За телегой', en: 'After the cart' },
  ch8_fair: { ru: 'Ночь фонарей', en: 'Night of lanterns' },
  ch9_mines: { ru: 'Шахты', en: 'The mines' },
  ch10_summit: { ru: 'Вершина', en: 'The summit' },
  ch11_hurricane: { ru: 'Сезон ураганов', en: 'Hurricane season' },
  ch12_invasive: { ru: 'Незваные гости', en: 'Uninvited guests' },
  ch13_galleon: { ru: 'Галеон', en: 'The galleon' },
  ch14_lighthouse: { ru: 'Форт и маяк', en: 'The fort and the lighthouse' },
  ch15_sink: { ru: 'Омут', en: 'The sink' },
  ch16_deer: { ru: 'Тёмный олень', en: 'The dark deer' },
  epilogue: { ru: 'Праздник', en: 'The festival' },
};

const PLACES: Record<string, Pair> = {
  moon_grotto: { ru: 'Лунный грот', en: 'Moon Grotto' },
  breakwood_ruins: { ru: 'руины Бурелома', en: 'Breakwood ruins' },
  root_caves: { ru: 'пещеры корней', en: 'root caves' },
  cart_tracks: { ru: 'следы телеги', en: 'cart tracks' },
  summit_trail: { ru: 'тропа на вершину', en: 'summit trail' },
  galleon: { ru: 'галеон', en: 'the galleon' },
  crew_fort: { ru: 'форт Артели', en: 'Crew fort' },
  sink: { ru: 'омут', en: 'the sink' },
  moon_glade: { ru: 'Лунная поляна', en: 'Moon glade' },
  lake: { ru: 'озеро', en: 'lake' },
  forest: { ru: 'лес', en: 'forest' },
  meadow: { ru: 'луг', en: 'meadow' },
  mountain: { ru: 'гора', en: 'mountain' },
  surf: { ru: 'маяк на побережье', en: 'coast lighthouse' },
  moon_plates: { ru: 'лунные плиты', en: 'moon plates' },
  roots_light: { ru: 'свет в корнях', en: 'light in the roots' },
  mine_carts: { ru: 'вагонетки шахты', en: 'mine carts' },
  river_light: { ru: 'подземная река', en: 'underground river' },
  boss_tinnik: { ru: 'Тинник', en: 'Tinnik' },
  boss_breakwood: { ru: 'дух Бурелома', en: 'the Breakwood spirit' },
  boss_thorn_queen: { ru: 'Королева Шипов', en: 'the Thorn Queen' },
  boss_artel_golem: { ru: 'голем Артели', en: 'the Crew golem' },
  boss_python_king: { ru: 'Король питонов', en: 'the Python King' },
  boss_hermit_crab: { ru: 'краб-отшельник', en: 'the hermit crab' },
  boss_captain_soot: { ru: 'Капитан Сажа', en: 'Captain Soot' },
  boss_soot_murk: { ru: 'Сажа и Морок', en: 'Soot and the Murk' },
  boss_dark_deer: { ru: 'Тёмный олень', en: 'the dark deer' },
  /** K10 open-world alternatives (COMBAT): shown on the pin as "…or calm …". */
  boss_murk_guardian: { ru: 'Страж Хмари', en: 'the Murk Guardian' },
  boss_mirror_keeper: { ru: 'Хранитель Зеркал', en: 'the Mirror Keeper' },
  boss_lost_lights_turtle: { ru: 'Черепаха потерянных огней', en: 'the Lost Lights Turtle' },
  boss_white_elk: { ru: 'Белый олень', en: 'the White Elk' },
  boss_squall: { ru: 'Шквал', en: 'Squall' },
  night_of_lanterns: { ru: 'Ночь фонарей', en: 'Night of Lanterns' },
  summit_storm: { ru: 'буря на вершине', en: 'the summit storm' },
  hurricane_survived: { ru: 'ураган', en: 'the hurricane' },
  festival: { ru: 'праздник', en: 'the festival' },
  miner: { ru: 'шахтёр', en: 'the miner' },
  prisoner: { ru: 'пленные', en: 'the prisoners' },
};
const place = (id: string, loc: Loc): string => PLACES[id]?.[loc] ?? id.replace(/_/g, ' ');

export interface ObjectiveCtx {
  loc: Loc;
  /** Item / buildable display name. */
  nameOf: (id: string) => string;
  villageName: (id: string) => string;
}

/** One short line for a goal ("Reach: Moon Grotto"). Scene goals read as "Listen". */
export function goalText(g: QuestGoal, c: ObjectiveCtx): string {
  const [kind, arg = ''] = g.signal.split(':') as [string, string?];
  const ru = c.loc === 'ru';
  const n = g.n && g.n > 1 ? ` ×${g.n}` : '';
  switch (kind) {
    case 'scene':
      return ru ? 'Послушать' : 'Listen';
    case 'poi':
      return (ru ? 'Дойти: ' : 'Reach: ') + place(arg, c.loc);
    case 'enter':
      return (ru ? 'Прийти в ' : 'Arrive at ') + c.villageName(arg);
    case 'lantern':
      return (ru ? 'Зажечь фонарь: ' : 'Light the lantern: ') + place(arg, c.loc);
    case 'puzzle':
      return (ru ? 'Решить: ' : 'Solve: ') + place(arg, c.loc) + n;
    case 'find':
      return (ru ? 'Найти метки Артели' : 'Find the crew marks') + n;
    case 'boss':
      return (ru ? 'Успокоить: ' : 'Calm: ') + place(arg, c.loc);
    case 'rescue':
      return (ru ? 'Спасти: ' : 'Rescue: ') + place(arg, c.loc);
    case 'craft':
      return (ru ? 'Сделать: ' : 'Craft: ') + c.nameOf(arg) + n;
    case 'build':
      return (ru ? 'Построить: ' : 'Build: ') + c.nameOf(arg) + n;
    case 'gather':
      return (ru ? 'Добыть: ' : 'Gather: ') + c.nameOf(arg) + n;
    case 'calm':
      return (ru ? 'Успокоить: ' : 'Calm: ') + (c.nameOf(arg) || arg) + n;
    case 'talk':
      return (ru ? 'Поговорить: ' : 'Talk to: ') + (SPEAKERS[arg]?.[c.loc] ?? arg.replace(/_/g, ' '));
    case 'event':
      return (ru ? 'Пережить: ' : 'Take part in: ') + place(arg, c.loc);
    case 'night':
      return ru ? 'Пережить ночь у села' : 'Survive the night near a village';
    case 'nest':
      return (ru ? 'Сжечь гнёзда' : 'Burn the nests') + n;
    case 'trade':
      return arg === 'delivery' ? (ru ? 'Довезти торговый пак' : 'Deliver a trade pack') : ru ? 'Купить торговый пак' : 'Buy a trade pack';
    case 'courier':
      return arg === 'far' ? (ru ? 'Довезти груз далеко (200+ м)' : 'Deliver far (200+ m)') : arg === 'rank2' ? (ru ? 'Стать Курьером' : 'Become a Courier') : (ru ? 'Доставки' : 'Deliveries') + n;
    case 'horse':
      return ru ? 'Догнать телегу верхом' : 'Chase the cart on horseback';
    case 'prepare':
      return ru ? 'Подготовиться к урагану' : 'Prepare for the hurricane';
    case 'choice':
      return ru ? 'Решить судьбу Сажи' : "Decide Soot's fate";
    case 'mentor':
      return arg === 'rank3' ? (ru ? 'Ученик дорос до 3-го ранга' : 'Your apprentice reaches rank 3') : (ru ? 'Поучить ребёнка у прилавка или верстака' : 'Teach a child at a counter or bench') + n;
    case 'draw':
      return ru ? 'Дать Адаму нарисовать' : 'Let Adam draw';
    default:
      return g.signal;
  }
}

const goalsOf = (s: QuestStep): QuestGoal[] => s.goals ?? (s.goal ? [s.goal] : []);

/** Short alt line for a boss goal after the primary objective (K10). */
function bossAlt(g: QuestGoal, c: ObjectiveCtx): string {
  const id = g.signal.slice('boss:'.length);
  const name = place(id, c.loc);
  return c.loc === 'ru' ? `успокоить ${name}` : `calm ${name}`;
}

/** What the player does now on this step (goals joined with "or"; boss alternatives read as "…or calm X"). */
export function stepText(step: QuestStep, c: ObjectiveCtx): string {
  const gs = goalsOf(step).filter((g) => !g.signal.startsWith('scene:'));
  const use = gs.length ? gs : goalsOf(step);
  const parts: string[] = [];
  const seen = new Set<string>();
  use.forEach((g, i) => {
    const text = i > 0 && g.signal.startsWith('boss:') ? bossAlt(g, c) : goalText(g, c);
    if (seen.has(text)) return;
    seen.add(text);
    parts.push(text);
  });
  return parts.join(c.loc === 'ru' ? ' или ' : ' or ');
}

export const titleOf = (id: string, loc: Loc): string => CHAPTER_TITLES[id]?.[loc] ?? id;

/** Quests the story slice or the O1 mini-games run themselves: the scene player never invents scenes for them. */
export const isMainTrack = (d: QuestDef): boolean => !d.mirror && !d.side;

/**
 * The next scene to show. `scenes[0]` first; then, for the main-track step that waits on `scene:<id>` which nobody queued
 * (the engine queues the scene of a FINISHED step), the waited scene itself — so the chapter keeps moving.
 */
export function pendingScene(state: GameState, seen: ReadonlySet<string> = new Set()): { id: string; virtual: boolean } | null {
  const q = ensureQuests(state);
  const queued = q.scenes[0];
  if (queued) return { id: queued, virtual: false };
  for (const id of Object.keys(q.active)) {
    const cur = currentStep(state, id);
    if (!cur || !isMainTrack(cur.def)) continue;
    for (const g of goalsOf(cur.step)) {
      if (!g.signal.startsWith('scene:')) continue;
      const sid = g.signal.slice(6);
      if (SCENES.has(sid) && !seen.has(`${id}/${cur.step.id}/${sid}`)) return { id: sid, virtual: true };
    }
  }
  return null;
}
export const virtualKey = (state: GameState, sceneId: string): string => {
  for (const id of Object.keys(ensureQuests(state).active)) {
    const cur = currentStep(state, id);
    if (cur && goalsOf(cur.step).some((g) => g.signal === `scene:${sceneId}`)) return `${id}/${cur.step.id}/${sceneId}`;
  }
  return sceneId;
};

interface Body {
  x: number;
  z: number;
}
const bodyOf = (state: GameState, id: string): Body | null => (id === state.activeId ? state.player.position : state.slices[id]?.player.position ?? null);

/** Who sees the scene card: the online member nearest to the quest village (ties: smallest id). Others get a "reading…" chip. */
export function sceneDriver(state: GameState): string {
  const online = Object.values(state.players)
    .filter((m) => m.online)
    .map((m) => m.id);
  const ids = online.length ? online : [state.activeId];
  const mq = mainQuest(state);
  const v = mq?.village ? state.villages.find((x) => x.id === mq.village) : undefined;
  const ref = v ? v.center : bodyOf(state, state.activeId) ?? { x: 0, z: 0 };
  let best = state.activeId;
  let bd = Infinity;
  for (const id of ids.slice().sort()) {
    const b = bodyOf(state, id);
    if (!b) continue;
    const d = Math.hypot(b.x - ref.x, b.z - ref.z);
    if (d < bd - 1e-6) {
      bd = d;
      best = id;
    }
  }
  return best;
}

export interface QuestTarget {
  x: number;
  z: number;
  icon: string;
  radius?: number;
}

/** Where the active main step leads: a quest site, a village, else the chapter village. */
export function mainTarget(state: GameState): { target: QuestTarget | null; def: QuestDef; step: QuestStep } | null {
  const mq = mainQuest(state);
  if (!mq) return null;
  const cur = currentStep(state, mq.id);
  if (!cur) return null;
  const gs = goalsOf(cur.step);
  const sites = activeSites(state);
  for (const g of gs) {
    const me = state.player.position;
    const s = sites.filter((x) => x.signal === g.signal).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
    if (s) return { target: { x: s.x, z: s.z, icon: g.signal.startsWith('lantern') ? '🏮' : '✨', radius: s.radius }, def: cur.def, step: cur.step };
  }
  for (const g of gs) {
    if (g.signal.startsWith('enter:')) {
      const v = state.villages.find((x) => x.id === g.signal.slice(6));
      if (v) return { target: { x: v.center.x, z: v.center.z, icon: '🏘️' }, def: cur.def, step: cur.step };
    }
  }
  const v = cur.def.village ? state.villages.find((x) => x.id === cur.def.village) : undefined;
  return { target: v ? { x: v.center.x, z: v.center.z, icon: '🏘️' } : null, def: cur.def, step: cur.step };
}

export type ChapterState = 'done' | 'active' | 'locked';
export interface ChapterRow {
  id: string;
  chapter: number;
  side: boolean;
  state: ChapterState;
  stepNo: number;
  stepCount: number;
  step?: QuestStep;
}

/** The quests in chapter order with done / active / locked. */
export function chapterRows(state: GameState): ChapterRow[] {
  const q = ensureQuests(state);
  return QUESTS.map((d) => {
    const done = q.done[d.id] !== undefined;
    const act = q.active[d.id];
    const idx = act ? Math.max(0, d.steps.findIndex((s) => s.id === act.step)) : 0;
    return {
      id: d.id,
      chapter: d.chapter,
      side: !!d.side,
      state: done ? 'done' : act ? 'active' : 'locked',
      stepNo: act ? idx + 1 : done ? d.steps.length : 0,
      stepCount: d.steps.length,
      step: act ? d.steps[idx] : undefined,
    } satisfies ChapterRow;
  }).sort((a, b) => a.chapter - b.chapter || Number(a.side) - Number(b.side));
}

export { questDef };

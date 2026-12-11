import { WEATHER_KINDS, type WeatherKind } from './g6/weather-model';

export type BaseState = 'clear' | 'rain' | 'storm' | 'fog';

/** Maps the authoritative sim weather to the G6 visual kind. The sim never produces snow/autumn/hurricane yet. */
export function kindForState(w: string): { kind: WeatherKind; intensity: number } {
  switch (w) {
    case 'rain':
      return { kind: 'rain', intensity: 1 };
    case 'storm':
      return { kind: 'storm', intensity: 1 };
    case 'fog':
      return { kind: 'morning_fog', intensity: 0.85 };
    default:
      return { kind: 'clear', intensity: 0 };
  }
}

/** `?wx=snow&wi=0.8` visual-only override for QA and labs; never touches game state. */
export function parseWeatherOverride(search: string): { kind: WeatherKind; intensity: number } | null {
  const q = new URLSearchParams(search);
  const k = q.get('wx');
  if (!k || !(WEATHER_KINDS as readonly string[]).includes(k)) return null;
  const i = Number(q.get('wi') ?? 1);
  return { kind: k as WeatherKind, intensity: Number.isFinite(i) ? Math.max(0, Math.min(1, i)) : 1 };
}

export type G6Theme = 'moontrail' | 'florida' | 'dungeon' | 'lakeside' | 'forest' | 'meadow' | 'ridge' | 'florida-coast' | 'home';
export type G6Part = 'day' | 'evening' | 'night';

export interface MusicInput {
  mapId: string;
  timeOfDay: number;
  weather: string;
  nearWater: boolean;
  nearCamp: boolean;
}

export function dayPart(t: number): G6Part {
  return t < 0.22 || t > 0.78 ? 'night' : t > 0.68 || t < 0.3 ? 'evening' : 'day';
}

/** Which of the 9 shipped stem sets plays where. Intensity only rises with weather/night: no combat signal is read here. */
export function musicFor(i: MusicInput): { theme: G6Theme; part: G6Part; intensity: number } {
  const part = dayPart(i.timeOfDay);
  const florida = i.mapId === 'florida';
  const theme: G6Theme = i.nearCamp ? 'home' : i.nearWater ? (florida ? 'florida-coast' : 'lakeside') : florida ? 'florida' : 'moontrail';
  const intensity = i.weather === 'storm' ? 0.8 : i.weather === 'rain' ? 0.4 : part === 'night' ? 0.35 : 0.15;
  return { theme, part, intensity };
}

/** Quest scene id -> G6 cutscene. The prologue is NOT auto-mapped (it would start on every new game); use ?cutscene=prologue. */
export const CUTSCENE_FOR_SCENE: Readonly<Record<string, string>> = {
  pro_lantern_lit: 'crossroads_lantern',
  // L2: the scene notes in data/story name these two (`Cutscene: lake_lantern`, `Cutscene soot_gives_cargo`) and the cutscene lines are
  // the lines of exactly these scenes; they had been tied to ch2_lantern_bottom (glimmer foreshadow) and ch14_soot (boss intro) by mistake
  ch3_lantern_lit: 'lake_lantern',
  epi_soot: 'soot_gives_cargo',
  ch16_healed: 'moon_deer_heal',
  epi_festival: 'lantern_festival',
};

// L2 review assets are explicit previews only; the story mapping above is unchanged.
export const CUTSCENE_IDS = ['prologue', 'crossroads_lantern', 'lake_lantern', 'soot_gives_cargo', 'moon_deer_heal', 'lantern_festival', 'pro_arrive', 'pro_mist', 'lake_lantern_framed', 'crossroads_lantern_framed', 'ch1_marta_meet', 'ch1_night', 'ch2_lantern_bottom'] as const;

export function cutsceneForScene(sceneId: string | undefined, seen: ReadonlySet<string>): string | null {
  const id = sceneId ? CUTSCENE_FOR_SCENE[sceneId] : undefined;
  return id && !seen.has(id) ? id : null;
}

/** `?cutscene=<id>` plays one scene a few seconds after start (QA / prologue). */
export function parseCutsceneParam(search: string): string | null {
  const v = new URLSearchParams(search).get('cutscene');
  return v && (CUTSCENE_IDS as readonly string[]).includes(v) ? v : null;
}

export interface MobBeat {
  type: string;
  name?: string;
  x?: number;
  z?: number;
  how?: string;
  pid?: string;
}
export interface ToastOut {
  key: string;
  args?: Record<string, string | number>;
}

/** Ranges (m) inside which a bystander hears about a thief/digger that has no owner. */
export const MOB_TOAST_RANGE = { steal: 40, drop: 90, dig: 40 } as const;

/**
 * B1 2b C2 beats worth a toast: a thief takes one item (owner `pid` gets it; a crate raid has no owner, so everyone near),
 * drops it again, a mole digs under a wooden foundation. `itemName` turns an item id into text. Pure.
 */
export function mobToast(ev: MobBeat, me: string, px: number, pz: number, itemName: (id: string) => string): ToastOut | null {
  if (ev.type !== 'mob' || typeof ev.x !== 'number' || typeof ev.z !== 'number') return null;
  const d = Math.hypot(ev.x - px, ev.z - pz);
  if (ev.name === 'steal') {
    if (ev.pid) return ev.pid === me && ev.how ? { key: 'toast.b1_steal', args: { item: itemName(ev.how) } } : null;
    return d <= MOB_TOAST_RANGE.steal && ev.how ? { key: 'toast.b1_steal_crate', args: { item: itemName(ev.how) } } : null;
  }
  if (ev.name === 'drop') return d <= MOB_TOAST_RANGE.drop && ev.how ? { key: 'toast.b1_drop', args: { item: itemName(ev.how) } } : null;
  if (ev.name === 'dig') return d <= MOB_TOAST_RANGE.dig ? { key: 'toast.b1_dig' } : null;
  return null;
}

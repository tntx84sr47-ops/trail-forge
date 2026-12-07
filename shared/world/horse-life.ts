/**
 * WQ3 H1a — horse life-cycle, stage 1: every horse in the world is a unique, persistent animal.
 *
 * An identity is rolled once per horse from the world seed and the horse id (FNV-1a + mulberry32, no Math.random), so a
 * reload or a second client gets the same horse, and it is saved (`state.horseLife`), so later stages (taming H2,
 * breeding H3) can change it without a reroll. Three original archetypes come from data/horses.json (trail pony, marsh
 * horse, ridge runner); each has its own height, build and coat range. Numbers here are balancing proposals, not locked.
 *
 * Care: food is the existing `HorseState.hunger` (horse-aa.ts; one canonical value), water / grooming / rest are new
 * here. Wild horses look after themselves; an owned horse needs care, and a stable (H1b) gives it. Family rule: a
 * neglected horse only gets slow and sulky, it never sickens, runs away or dies.
 *
 * Ownership: the member nearest to a horse when it becomes tamed (lasso, pen, the free starter horse) owns it.
 */
import { sanitizeHitch } from './horse-hitch-save.ts';
import horsesJson from '../../data/horses.json';
import type { GameState, HorseState } from '../types.ts';
import { DAY_SEC } from '../building.ts';
import { idHash } from './village-day.ts';

export type HorseArchetype = 'trail' | 'marsh' | 'ridge';
export type HorseSex = 'mare' | 'stallion';
export type HorseTemper = 'calm' | 'curious' | 'shy' | 'bold';
export type HorseCoat = 'bay' | 'chestnut' | 'black' | 'grey' | 'dun' | 'palomino' | 'roan' | 'piebald';
export type HorseMarking = 'none' | 'star' | 'blaze' | 'socks';

export interface HorseCare {
  water: number;
  groom: number;
  rest: number;
}

export interface HorseIdentity {
  /** Same as HorseState.id: one identity per horse for the life of the world. */
  id: string;
  arch: HorseArchetype;
  sex: HorseSex;
  temper: HorseTemper;
  /** Game day of birth (negative = born before the world began). */
  born: number;
  /** Withers height, metres. */
  height: number;
  /** 0 = lean … 1 = stocky. */
  build: number;
  coat: HorseCoat;
  marking: HorseMarking;
  /** Index into HORSE_NAMES. */
  name: number;
  /** Member id, or null while wild. */
  owner: string | null;
  /** Wild herd id (null once owned). */
  herd: string | null;
  care: HorseCare;
  /** Stable id while registered (H1b); null otherwise. */
  stable: string | null;
  /** H3 parents (absent for horses of the wild / the first generation). */
  sire?: string | null;
  dam?: string | null;
}

export interface HorseLifeState {
  v: 1;
  ids: Record<string, HorseIdentity>;
  /** H1b village stables (shared/world/stables.ts), placed once. */
  stables?: StableRec[];
  /** H2a trust of wild horses (shared/world/horse-trust.ts); won horses leave the map. */
  trust?: Record<string, TrustRec>;
  /** H2b skills of owned horses (shared/world/horse-train.ts). */
  train?: Record<string, TrainRec>;
  /** H3 foals on the way (shared/world/horse-breed.ts), rolled once at breeding. */
  preg?: Pregnancy[];
  /** H3 game day of each mare's last foal. */
  bred?: Record<string, number>;
  /** H4a horses for sale at stables (shared/world/horse-market.ts). */
  market?: HorseListing[];
  /** H4b stallions offered at stud (fee paid by the mare's owner to the stallion's owner). */
  studs?: StudRec[];
  /** H5a horses each member leads on a rope, in order (shared/world/horse-lead.ts). */
  lead?: Record<string, string[]>;
  /** H6a hoof condition 0..100 per horse (missing = 100; shared/world/horse-care.ts). */
  hoof?: Record<string, number>;
  /** H6b retired horses: horse id → the stable whose pasture it lives on (shared/world/horse-retire.ts). */
  retired?: Record<string, { stable: string; day: number }>;
  /** H7 hitching rails (shared/world/horse-hitch.ts), placed once. */
  rails?: import('./horse-hitch.ts').RailRec[];
  /** H7 horse id → the rail it is tied at. */
  hitched?: Record<string, string>;
  /** H6c km of shoe life left per horse (shared/world/horse-care.ts). */
  shod?: Record<string, number>;
}

export interface StudRec {
  horse: string;
  owner: string;
  fee: number;
}

/** Stud fee of a stallion offered by its current owner (null = not at stud). */
export function studFee(state: GameState, horseId: string): number | null {
  const r = state.horseLife?.studs?.find((q) => q.horse === horseId);
  return r && state.horseLife?.ids[horseId]?.owner === r.owner ? r.fee : null;
}

export interface HorseListing {
  horse: string;
  seller: string;
  price: number;
  /** Stable it was listed at (the listing ends when the horse leaves it). */
  stable: string;
  /** simTime when listed. */
  at: number;
}

export interface Pregnancy {
  mare: string;
  sire: string;
  /** Game day the foal is born. */
  due: number;
  /** The foal, rolled once (born set at birth). */
  foal: HorseIdentity;
}

export interface TrainRec {
  /** 0..1 each, diminishing gains. */
  speed: number;
  stamina: number;
  calm: number;
  /** Distance ridden, km. */
  km: number;
}

export interface TrustRec {
  /** 0..100; at 100 the horse is yours. */
  v: number;
  /** Game day of the last hand-offered treat (−1 = never). */
  fed: number;
}

export interface StableRec {
  id: string;
  villageId: string;
  x: number;
  z: number;
  /** Facing of the open side (the gate), radians; forward = (sin yaw, cos yaw). */
  yaw: number;
  cap: number;
  /** Hay in hand: food units bought from the village and not eaten yet (0..1+). */
  owed: number;
  /** Food units bought from the village so far. */
  fed?: number;
}

export const STABLE_CAP_DEFAULT = 3;

/** Archetype ranges. Speed / stamina multipliers come from data/horses.json. */
export const ARCHETYPES: Record<
  HorseArchetype,
  { ru: string; en: string; speed: number; stamina: number; height: [number, number]; build: [number, number]; coats: HorseCoat[] }
> = (() => {
  const shape: Record<HorseArchetype, { height: [number, number]; build: [number, number]; coats: HorseCoat[] }> = {
    trail: { height: [1.32, 1.48], build: [0.45, 0.8], coats: ['bay', 'chestnut', 'dun', 'piebald'] },
    marsh: { height: [1.5, 1.66], build: [0.65, 1], coats: ['black', 'bay', 'grey', 'roan'] },
    ridge: { height: [1.52, 1.7], build: [0, 0.4], coats: ['chestnut', 'grey', 'palomino', 'bay'] },
  };
  const out = {} as Record<HorseArchetype, (typeof ARCHETYPES)[HorseArchetype]>;
  for (const b of horsesJson.breeds) {
    const id = b.id as HorseArchetype;
    out[id] = { ru: b.ru, en: b.en, speed: b.speed, stamina: b.stamina, ...shape[id] };
  }
  return out;
})();

/** Original horse names (RU / EN), picked once per horse. */
export const HORSE_NAMES: readonly { ru: string; en: string }[] = [
  { ru: 'Ветерок', en: 'Breeze' }, { ru: 'Уголёк', en: 'Ember' }, { ru: 'Ромашка', en: 'Daisy' },
  { ru: 'Гром', en: 'Thunder' }, { ru: 'Звёздочка', en: 'Starlet' }, { ru: 'Пряник', en: 'Gingerbread' },
  { ru: 'Буран', en: 'Blizzard' }, { ru: 'Ласточка', en: 'Swallow' }, { ru: 'Орешек', en: 'Hazel' },
  { ru: 'Туман', en: 'Mist' }, { ru: 'Рябинка', en: 'Rowan' }, { ru: 'Сокол', en: 'Falcon' },
  { ru: 'Вьюга', en: 'Flurry' }, { ru: 'Медок', en: 'Honey' }, { ru: 'Каштан', en: 'Chestnut' },
  { ru: 'Зорька', en: 'Dawn' }, { ru: 'Пепел', en: 'Ash' }, { ru: 'Ягодка', en: 'Berry' },
  { ru: 'Дымок', en: 'Smoky' }, { ru: 'Луна', en: 'Luna' }, { ru: 'Бублик', en: 'Pretzel' },
  { ru: 'Ручей', en: 'Brook' }, { ru: 'Тучка', en: 'Cloud' }, { ru: 'Кедр', en: 'Cedar' },
];

export const HORSE_LIFE = {
  /** Game days per horse year (DAY_SEC 120 s → one year ≈ 20 min of play). Proposal. */
  daysPerYear: 10,
  /** Age range of a horse met in the world, years. */
  wildAge: [2, 14] as [number, number],
  /** Care points lost per game day by an owned horse outside a stable (0..100 scale). */
  decayPerDay: { water: 60, groom: 18, rest: 30 },
  /** Below this a need counts as unmet (slower horse, sulky card). */
  low: 30,
  /** Untamed horses within this distance of each other form one herd. */
  herdLinkM: 26,
  /** The nearest member within this distance of a horse when it becomes tamed owns it. */
  ownerPickM: 40,
} as const;

/** mulberry32 over a 32-bit seed. */
export function stream(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ARCH_ORDER: HorseArchetype[] = ['trail', 'marsh', 'ridge'];
export const TEMPERS: HorseTemper[] = ['calm', 'curious', 'shy', 'bold'];
export const COATS: HorseCoat[] = ['bay', 'chestnut', 'black', 'grey', 'dun', 'palomino', 'roan', 'piebald'];
export const MARKS: HorseMarking[] = ['none', 'none', 'star', 'blaze', 'socks'];

const pick = <T>(r: () => number, xs: readonly T[]): T => xs[Math.min(xs.length - 1, Math.floor(r() * xs.length))]!;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const round2 = (x: number) => Math.round(x * 100) / 100;

/** The identity a horse is born with: a pure function of the world seed and the horse id. */
export function rollIdentity(seed: number, id: string, today = 0): HorseIdentity {
  const r = stream(Math.floor(idHash(id, seed >>> 0) * 4294967296));
  const arch = pick(r, ARCH_ORDER);
  const a = ARCHETYPES[arch];
  const ageYears = lerp(HORSE_LIFE.wildAge[0], HORSE_LIFE.wildAge[1], r());
  return {
    id,
    arch,
    sex: r() < 0.55 ? 'mare' : 'stallion',
    temper: pick(r, TEMPERS),
    born: Math.round(today - ageYears * HORSE_LIFE.daysPerYear),
    height: round2(lerp(a.height[0], a.height[1], r())),
    build: round2(lerp(a.build[0], a.build[1], r())),
    coat: pick(r, a.coats),
    marking: pick(r, MARKS),
    name: Math.floor(r() * HORSE_NAMES.length),
    owner: null,
    herd: null,
    care: { water: 100, groom: 100, rest: 100 },
    stable: null,
  };
}

export const gameDay = (state: Pick<GameState, 'simTime'>): number => (state.simTime ?? 0) / DAY_SEC;

/** Age in whole years. */
export function horseAgeYears(state: Pick<GameState, 'simTime'>, id: HorseIdentity): number {
  return Math.max(0, Math.floor((gameDay(state) - id.born) / HORSE_LIFE.daysPerYear));
}

export type HorseStage = 'foal' | 'young' | 'adult' | 'senior';
export function horseStage(years: number): HorseStage {
  return years < 1 ? 'foal' : years < 4 ? 'young' : years < 16 ? 'adult' : 'senior';
}

/** Body mass, kg (proposal: grows with height and build). */
export function horseMassKg(id: HorseIdentity): number {
  return Math.round(240 + (id.height - 1.3) * 900 + id.build * 160);
}

export function horseName(id: HorseIdentity, lang: 'ru' | 'en'): string {
  return HORSE_NAMES[id.name % HORSE_NAMES.length]![lang];
}

/** Members' players (active + online slices) with their ids. */
function members(state: GameState): { id: string; x: number; z: number }[] {
  const out = [{ id: state.activeId, x: state.player.position.x, z: state.player.position.z }];
  for (const [id, sl] of Object.entries(state.slices ?? {})) {
    if (sl?.player && state.players?.[id]?.online) out.push({ id, x: sl.player.position.x, z: sl.player.position.z });
  }
  return out;
}

/** The state block, created on first use. */
export function horseLife(state: GameState): HorseLifeState {
  return (state.horseLife ??= { v: 1, ids: {} });
}

/** Identity of a horse (rolled and stored on first use). */
export function horseIdentity(state: GameState, h: HorseState): HorseIdentity {
  const life = horseLife(state);
  return (life.ids[h.id] ??= rollIdentity(state.seed, h.id, Math.floor(gameDay(state))));
}

/** Untamed horses linked by distance (single-link) share a herd id: the id of the herd's oldest mare (or oldest horse). */
export function assignHerds(state: GameState): void {
  const wild = state.horses.filter((h) => !h.tamed);
  const ids = horseLife(state).ids;
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r)!;
    parent.set(x, r);
    return r;
  };
  for (const h of wild) parent.set(h.id, h.id);
  for (let i = 0; i < wild.length; i++) {
    for (let j = i + 1; j < wild.length; j++) {
      const a = wild[i]!, b = wild[j]!;
      if (Math.hypot(a.x - b.x, a.z - b.z) <= HORSE_LIFE.herdLinkM) parent.set(find(a.id), find(b.id));
    }
  }
  const groups = new Map<string, HorseIdentity[]>();
  for (const h of wild) {
    const k = find(h.id);
    groups.set(k, [...(groups.get(k) ?? []), ids[h.id]!]);
  }
  for (const g of groups.values()) {
    const lead = [...g].sort((a, b) => (a.sex === b.sex ? a.born - b.born || (a.id < b.id ? -1 : 1) : a.sex === 'mare' ? -1 : 1))[0]!;
    for (const x of g) x.herd = g.length > 1 ? `herd:${lead.id}` : null;
  }
}

/**
 * Per tick: identities for new horses, an owner for newly tamed ones, herds, and care decay for owned horses outside a
 * stable. Cheap (a handful of horses); herds are re-linked about once a second.
 */
export function tickHorseLife(state: GameState, dt: number): void {
  if (!state.horses?.length) return;
  for (const h of state.horses) {
    const id = horseIdentity(state, h);
    if (h.tamed && !id.owner) {
      const m = members(state)
        .map((p) => ({ p, d: Math.hypot(p.x - h.x, p.z - h.z) }))
        .sort((a, b) => a.d - b.d)[0];
      id.owner = m && m.d <= HORSE_LIFE.ownerPickM ? m.p.id : state.activeId;
      id.herd = null;
    }
    if (!h.tamed || id.stable) continue;
    const k = (dt / DAY_SEC) * (1 - 0.3 * (state.horseLife?.train?.[h.id]?.calm ?? 0)); // H2b: calm horses keep their care longer (TRAIN.calmCare)
    const c = id.care;
    c.water = Math.max(0, c.water - HORSE_LIFE.decayPerDay.water * k);
    c.groom = Math.max(0, c.groom - HORSE_LIFE.decayPerDay.groom * k);
    // Resting: standing still unridden recovers; ridden or following tires.
    c.rest = h.mounted
      ? Math.max(0, c.rest - HORSE_LIFE.decayPerDay.rest * 3 * k)
      : Math.min(100, c.rest + HORSE_LIFE.decayPerDay.rest * 0.5 * k);
  }
  if (Math.floor(state.simTime - dt) !== Math.floor(state.simTime) || dt <= 0) assignHerds(state);
}

/** Unmet needs, worst first (for the horse card and the speed factor). */
export function horseNeeds(h: HorseState, id: HorseIdentity): ('food' | 'water' | 'groom' | 'rest')[] {
  const food = Math.max(0, Math.min(100, ((h.hunger ?? 100) / Math.max(1, h.maxHunger ?? 100)) * 100));
  const xs: [('food' | 'water' | 'groom' | 'rest'), number][] = [
    ['food', food], ['water', id.care.water], ['groom', id.care.groom], ['rest', id.care.rest],
  ];
  return xs.filter(([, v]) => v < HORSE_LIFE.low).sort((a, b) => a[1] - b[1]).map(([k]) => k);
}

/** Restore saved identities (bad fields dropped; a dropped identity is simply re-rolled from the seed). */
export function sanitizeHorseLife(raw: unknown): HorseLifeState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const ids = (raw as { ids?: unknown }).ids;
  if (!ids || typeof ids !== 'object') return undefined;
  const out: HorseLifeState = { v: 1, ids: {} };
  const st = sanitizeStables((raw as { stables?: unknown }).stables);
  if (st.length) out.stables = st;
  const tr = sanitizeTrust((raw as { trust?: unknown }).trust);
  if (tr) out.trust = tr;
  const tn = sanitizeTrain((raw as { train?: unknown }).train);
  if (tn) out.train = tn;
  if (Array.isArray((raw as { preg?: unknown }).preg)) {
    const preg: Pregnancy[] = [];
    for (const q of (raw as { preg: unknown[] }).preg) {
      const x = q as Partial<Pregnancy>;
      if (!x || typeof x.mare !== 'string' || typeof x.sire !== 'string' || typeof x.due !== 'number' || !Number.isFinite(x.due)) continue;
      const f = sanitizeHorseLife({ ids: { [String(x.foal?.id ?? '')]: x.foal } })?.ids[String(x.foal?.id ?? '')];
      if (f) preg.push({ mare: x.mare, sire: x.sire, due: x.due, foal: f });
    }
    if (preg.length) out.preg = preg;
  }
  if (Array.isArray((raw as { market?: unknown }).market)) {
    const mk: HorseListing[] = [];
    for (const q of (raw as { market: unknown[] }).market) {
      const x = q as Partial<HorseListing>;
      if (!x || typeof x.horse !== 'string' || typeof x.seller !== 'string' || typeof x.stable !== 'string') continue;
      if (typeof x.price !== 'number' || !Number.isFinite(x.price) || x.price < 1) continue;
      if (x.horse.length > 80 || x.seller.length > 80 || x.stable.length > 80 || mk.some((m) => m.horse === x.horse)) continue;
      mk.push({ horse: x.horse, seller: x.seller, price: Math.round(x.price), stable: x.stable, at: typeof x.at === 'number' && Number.isFinite(x.at) ? x.at : 0 });
    }
    if (mk.length) out.market = mk;
  }
  const rt = (raw as { retired?: unknown }).retired;
  if (rt && typeof rt === 'object') {
    const retired: Record<string, { stable: string; day: number }> = {};
    for (const [k, v] of Object.entries(rt as Record<string, unknown>)) {
      const x = v as { stable?: unknown; day?: unknown };
      if (k.length <= 80 && x && typeof x.stable === 'string' && x.stable.length <= 80) retired[k] = { stable: x.stable, day: typeof x.day === 'number' && Number.isFinite(x.day) ? x.day : 0 };
    }
    if (Object.keys(retired).length) out.retired = retired;
  }
  const hf = (raw as { hoof?: unknown }).hoof;
  if (hf && typeof hf === 'object') {
    const hoof: Record<string, number> = {};
    for (const [k, v] of Object.entries(hf as Record<string, unknown>)) {
      if (k.length <= 80 && typeof v === 'number' && Number.isFinite(v)) hoof[k] = Math.max(0, Math.min(100, v));
    }
    if (Object.keys(hoof).length) out.hoof = hoof;
  }
  const sd = (raw as { shod?: unknown }).shod;
  if (sd && typeof sd === 'object') {
    const shod: Record<string, number> = {};
    for (const [k, v] of Object.entries(sd as Record<string, unknown>)) if (k.length <= 80 && typeof v === 'number' && Number.isFinite(v) && v > 0) shod[k] = Math.min(v, 1000);
    if (Object.keys(shod).length) out.shod = shod;
  }
  Object.assign(out, sanitizeHitch(raw)); // H7 rails + ties
  const ld = (raw as { lead?: unknown }).lead;
  if (ld && typeof ld === 'object') {
    const seen = new Set<string>();
    const lead: Record<string, string[]> = {};
    for (const [pid, arr] of Object.entries(ld as Record<string, unknown>)) {
      if (pid.length > 80 || !Array.isArray(arr)) continue;
      const r = arr.filter((x): x is string => typeof x === 'string' && x.length <= 80 && !seen.has(x) && !!seen.add(x)).slice(0, 3);
      if (r.length) lead[pid] = r;
    }
    if (Object.keys(lead).length) out.lead = lead;
  }
  if (Array.isArray((raw as { studs?: unknown }).studs)) {
    const sd: StudRec[] = [];
    for (const q of (raw as { studs: unknown[] }).studs) {
      const x = q as Partial<StudRec>;
      if (!x || typeof x.horse !== 'string' || typeof x.owner !== 'string' || x.horse.length > 80 || x.owner.length > 80) continue;
      if (typeof x.fee !== 'number' || !Number.isFinite(x.fee) || x.fee < 1 || sd.some((m) => m.horse === x.horse)) continue;
      sd.push({ horse: x.horse, owner: x.owner, fee: Math.round(x.fee) });
    }
    if (sd.length) out.studs = sd;
  }
  const bred = (raw as { bred?: unknown }).bred;
  if (bred && typeof bred === 'object' && !Array.isArray(bred)) {
    const b: Record<string, number> = {};
    for (const [k, v] of Object.entries(bred as Record<string, unknown>)) if (k.length <= 80 && typeof v === 'number' && Number.isFinite(v)) b[k] = v;
    if (Object.keys(b).length) out.bred = b;
  }
  const num = (x: unknown, lo: number, hi: number, d: number) =>
    typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d;
  const str = (x: unknown) => (typeof x === 'string' && x.length < 80 ? x : null);
  for (const [k, v] of Object.entries(ids as Record<string, Partial<HorseIdentity>>)) {
    if (!v || typeof v !== 'object' || typeof k !== 'string' || k.length > 80) continue;
    if (!(v.arch && v.arch in ARCHETYPES)) continue;
    if (v.sex !== 'mare' && v.sex !== 'stallion') continue;
    const a = ARCHETYPES[v.arch];
    out.ids[k] = {
      id: k,
      arch: v.arch,
      sex: v.sex,
      temper: TEMPERS.includes(v.temper as HorseTemper) ? (v.temper as HorseTemper) : 'calm',
      born: num(v.born, -1e6, 1e9, 0),
      height: num(v.height, 1.1, 1.9, a.height[0]),
      build: num(v.build, 0, 1, 0.5),
      coat: COATS.includes(v.coat as HorseCoat) ? (v.coat as HorseCoat) : a.coats[0]!,
      marking: MARKS.includes(v.marking as HorseMarking) ? (v.marking as HorseMarking) : 'none',
      name: Math.floor(num(v.name, 0, HORSE_NAMES.length - 1, 0)),
      owner: str(v.owner),
      herd: str(v.herd),
      care: {
        water: num(v.care?.water, 0, 100, 100),
        groom: num(v.care?.groom, 0, 100, 100),
        rest: num(v.care?.rest, 0, 100, 100),
      },
      stable: str(v.stable),
      ...(str(v.sire) ? { sire: str(v.sire) } : {}),
      ...(str(v.dam) ? { dam: str(v.dam) } : {}),
    };
  }
  return out;
}

/** Saved stables (bad entries dropped; missing ones are placed again on the next tick). */
export function sanitizeStables(raw: unknown): StableRec[] {
  if (!Array.isArray(raw)) return [];
  const out: StableRec[] = [];
  const fin = (x: unknown) => typeof x === 'number' && Number.isFinite(x);
  for (const s of raw as Partial<StableRec>[]) {
    if (!s || typeof s.id !== 'string' || typeof s.villageId !== 'string' || !fin(s.x) || !fin(s.z) || !fin(s.yaw)) continue;
    if (out.some((q) => q.id === s.id) || out.length >= 8) continue;
    out.push({
      id: s.id.slice(0, 60),
      villageId: s.villageId.slice(0, 60),
      x: s.x!,
      z: s.z!,
      yaw: s.yaw!,
      cap: fin(s.cap) ? Math.max(1, Math.min(8, Math.floor(s.cap!))) : STABLE_CAP_DEFAULT,
      owed: fin(s.owed) ? Math.max(0, Math.min(5, s.owed!)) : 0,
      ...(fin(s.fed) ? { fed: Math.max(0, Math.floor(s.fed!)) } : {}),
    });
  }
  return out;
}

/** Saved trust (bad entries dropped; never restored as full: winning a horse happens in play). */
export function sanitizeTrust(raw: unknown): Record<string, TrustRec> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, TrustRec> = {};
  for (const [k, v] of Object.entries(raw as Record<string, Partial<TrustRec>>)) {
    if (k.length > 80 || !v || typeof v.v !== 'number' || !Number.isFinite(v.v)) continue;
    out[k] = { v: Math.max(0, Math.min(99.9, v.v)), fed: typeof v.fed === 'number' && Number.isFinite(v.fed) ? Math.floor(v.fed) : -1 };
  }
  return Object.keys(out).length ? out : undefined;
}

/** Saved skills (bad entries dropped, each clamped to 0..1). */
export function sanitizeTrain(raw: unknown): Record<string, TrainRec> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const n = (x: unknown, hi: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(0, x)) : 0);
  const out: Record<string, TrainRec> = {};
  for (const [k, v] of Object.entries(raw as Record<string, Partial<TrainRec>>)) {
    if (k.length > 80 || !v || typeof v !== 'object') continue;
    out[k] = { speed: n(v.speed, 1), stamina: n(v.stamina, 1), calm: n(v.calm, 1), km: n(v.km, 1e6) };
  }
  return Object.keys(out).length ? out : undefined;
}

/** A 32-bit seed from a string and a salt (for rolls that must never change on reload). */
export function hashSeed(s: string, salt: number): number {
  return Math.floor(idHash(s, salt) * 4294967296);
}

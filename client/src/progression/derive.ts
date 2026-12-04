/** G06 pure derivations over the real shared model (levelPower, requiredXp, xpAtLevel, skillEffects). No DOM, no storage. */
import { levelPower, requiredXp, xpAtLevel } from '../../../shared/progression.ts';
import { SKILL_BRANCHES, SKILL_MAX_RANK, emptyRanks, skillEffects, skillPointsFree, spentPoints, type SkillEffects } from '../../../shared/skills.ts';
import type { GameState } from '../../../shared/types.ts';
import type { Lang, PrLogEntry, PrName, PrState, SkillBranch, SkillRanks } from './dto.ts';

export const STAGES: readonly PrName[] = [
  { ru: 'Ученик', en: 'Apprentice' },
  { ru: 'Подмастерье', en: 'Journeyman' },
  { ru: 'Знаток', en: 'Expert' },
  { ru: 'Мастер', en: 'Master' },
  { ru: 'Грандмастер', en: 'Grandmaster' },
];

export type PathId = SkillBranch | 'artisan' | 'guardian';
export interface PathDef {
  id: PathId;
  name: PrName;
  glyph: string;
  /** false: a design proposal with no server hook yet; shown as planned, never learnable */
  real: boolean;
  blurb: PrName;
}
export const PATHS: readonly PathDef[] = [
  { id: 'builder', name: { ru: 'Строитель', en: 'Builder' }, glyph: '🔨', real: true, blurb: { ru: 'стройка и общие проекты', en: 'building and joint projects' } },
  { id: 'tracker', name: { ru: 'Следопыт', en: 'Tracker' }, glyph: '🧭', real: true, blurb: { ru: 'выносливость в пути', en: 'stamina on the move' } },
  { id: 'trader', name: { ru: 'Торговец', en: 'Trader' }, glyph: '⚖️', real: true, blurb: { ru: 'бонус к торговле семьи', en: 'family trade bonus' } },
  { id: 'farmer', name: { ru: 'Фермер', en: 'Farmer' }, glyph: '🌾', real: true, blurb: { ru: 'скорость роста урожая', en: 'crop growth speed' } },
  { id: 'artisan', name: { ru: 'Мастеровой', en: 'Artisan' }, glyph: '⚒️', real: false, blurb: { ru: 'качество и ремесло', en: 'quality and crafting' } },
  { id: 'guardian', name: { ru: 'Страж', en: 'Guardian' }, glyph: '🛡️', real: false, blurb: { ru: 'защита и спасение', en: 'protection and rescue' } },
];
export const pathOf = (id: PathId): PathDef => PATHS.find((p) => p.id === id)!;

export type Scope = 'own' | 'family';
interface EffectRow {
  key: keyof SkillEffects;
  scope: Scope;
  label: PrName;
  sign: 1 | -1;
}
/** Only effects that skillEffects() really applies today. */
export const EFFECT_ROWS: Record<SkillBranch, EffectRow[]> = {
  builder: [
    { key: 'gather', scope: 'own', label: { ru: 'Скорость сбора', en: 'Gathering speed' }, sign: 1 },
    { key: 'project', scope: 'family', label: { ru: 'Общая стройка: больше засчитанных материалов (сумма строителей семьи)', en: 'Joint build: more materials counted (summed over family builders)' }, sign: 1 },
  ],
  tracker: [{ key: 'staminaCut', scope: 'own', label: { ru: 'Расход выносливости на бег и плавание', en: 'Sprint and swim stamina drain' }, sign: -1 }],
  trader: [{ key: 'price', scope: 'family', label: { ru: 'Бонус к торговле: доставка грузов и рынок (лучший торговец семьи)', en: 'Trade bonus: pack deliveries and market (best trader in the family)' }, sign: 1 }],
  farmer: [{ key: 'farmCut', scope: 'family', label: { ru: 'Время роста урожая (лучший фермер семьи)', en: 'Crop growth time (best farmer in the family)' }, sign: -1 }],
};

export const fmtN = (n: number, lang: Lang): string => Math.round(n).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US').replace(/\u00a0/g, ' ');
const trim = (s: string): string => s.replace(/\.?0+$/, '');
/** Small increments keep three decimals (+0.014 at level 1000) so the panel never says "+0". */
export function fmtStat(x: number, lang: Lang): string {
  const a = Math.abs(x);
  const s = a === 0 ? '0' : a < 0.1 ? trim(a.toFixed(3)) : a < 10 ? trim(a.toFixed(2)) : trim(a.toFixed(1));
  return lang === 'ru' ? s.replace('.', ',') : s;
}
export const fmtPct = (x: number): string => `${Math.round(x * 100)}%`;

export function fakeState(st: PrState, ranks: Record<string, SkillRanks> = st.ranks): GameState {
  return { player: { id: st.viewerId }, vitals: { level: st.level }, skills: ranks } as unknown as GameState;
}
const ranksOf = (st: PrState, id: string): SkillRanks => st.ranks[id] ?? emptyRanks();

export function effectsOf(st: PrState, ranks: Record<string, SkillRanks> = st.ranks): SkillEffects {
  return skillEffects(fakeState(st, ranks));
}
function withRank(st: PrState, branch: SkillBranch, rank: number): Record<string, SkillRanks> {
  return { ...st.ranks, [st.viewerId]: { ...ranksOf(st, st.viewerId), [branch]: rank } };
}

export interface PointsInfo {
  free: number;
  spent: number;
  open: number;
  /** level at which the next training point arrives, null when a point is free or nothing is left to learn */
  nextAtLevel: number | null;
  allLearned: boolean;
}
export function pointsInfo(st: PrState): PointsInfo {
  const r = ranksOf(st, st.viewerId);
  const spent = spentPoints(r);
  const open = SKILL_BRANCHES.length * SKILL_MAX_RANK - spent;
  const free = skillPointsFree(fakeState(st), st.viewerId);
  return { free, spent, open, allLearned: open === 0, nextAtLevel: open > 0 && free === 0 ? spent + 2 : null };
}

export type NodeStatus = 'learned' | 'next' | 'locked' | 'planned';
export interface NodeRow {
  label: PrName;
  scope: Scope;
  now: number;
  at: number;
  /** family effect that learning this rank would not change because another member already covers it */
  coveredBy: string | null;
}
export interface NodeInfo {
  path: PathDef;
  stage: number;
  status: NodeStatus;
  rows: NodeRow[];
  needsRank: number | null;
  rankMet: boolean;
  pointMet: boolean;
  canLearn: boolean;
}
export function nodeInfo(st: PrState, path: PathId, stage: number): NodeInfo {
  const def = pathOf(path);
  if (!def.real) return { path: def, stage, status: 'planned', rows: [], needsRank: null, rankMet: false, pointMet: false, canLearn: false };
  const br = path as SkillBranch;
  const cur = ranksOf(st, st.viewerId)[br];
  const pts = pointsInfo(st);
  const status: NodeStatus = stage <= cur ? 'learned' : stage === cur + 1 ? 'next' : 'locked';
  const now = effectsOf(st);
  const at = effectsOf(st, withRank(st, br, Math.max(stage, cur)));
  const rows = EFFECT_ROWS[br].map((r) => {
    let coveredBy: string | null = null;
    if (r.scope === 'family' && status !== 'learned' && at[r.key] === now[r.key]) {
      const other = st.partnerId;
      if (ranksOf(st, other)[br] >= stage) coveredBy = other;
    }
    return { label: r.label, scope: r.scope, now: now[r.key] as number, at: at[r.key] as number, coveredBy };
  });
  const rankMet = status === 'next';
  const pointMet = pts.free > 0;
  return { path: def, stage, status, rows, needsRank: stage > 1 ? stage - 1 : null, rankMet: status === 'learned' || rankMet, pointMet, canLearn: status === 'next' && pointMet };
}

export interface XpView {
  level: number;
  xp: number;
  need: number;
  remaining: number;
  pct: number;
  lifetime: number;
  next: { maxHp: number; maxStamina: number; maxLp: number; bagSlots: number };
}
export function xpView(level: number, xp: number): XpView {
  const need = requiredXp(level);
  const a = levelPower(level);
  const b = levelPower(level + 1);
  return {
    level,
    xp,
    need,
    remaining: Math.max(0, need - xp),
    pct: need > 0 ? Math.max(0, Math.min(1, xp / need)) : 0,
    lifetime: xpAtLevel(level) + xp,
    next: { maxHp: b.maxHp - a.maxHp, maxStamina: b.maxStamina - a.maxStamina, maxLp: b.maxLp - a.maxLp, bagSlots: b.bagSlots - a.bagSlots },
  };
}

export interface CurveRow {
  level: number;
  maxHp: number;
  maxStamina: number;
  maxLp: number;
  bagSlots: number;
  gatherSpeed: number;
  gatherYield: number;
  /** proposal only; not wired into combat */
  pvpHp: number;
  pvpDamage: number;
}
export function curveRows(levels: number[]): CurveRow[] {
  return levels.map((level) => {
    const p = levelPower(level);
    return { level, maxHp: p.maxHp, maxStamina: p.maxStamina, maxLp: p.maxLp, bagSlots: p.bagSlots, gatherSpeed: p.gatherSpeed, gatherYield: p.gatherYield, pvpHp: p.pvpHp, pvpDamage: p.pvpDamage };
  });
}

export interface LogLine {
  key: string;
  xp: number;
  n: number;
  src: PrName;
  t: number;
}
/** "+12 XP · repaired bridge" lines; consecutive entries of one source within the window collapse so a gather spree is one line. */
export function aggregateLog(entries: PrLogEntry[], windowMs = 60_000, max = 8): LogLine[] {
  const sorted = [...entries].sort((a, b) => b.t - a.t);
  const out: LogLine[] = [];
  for (const e of sorted) {
    const last = out[out.length - 1];
    if (last && last.key === e.srcKey && last.t - e.t <= windowMs) {
      last.xp += e.xp;
      last.n += 1;
      continue;
    }
    out.push({ key: e.srcKey, xp: e.xp, n: 1, src: e.src, t: e.t });
  }
  return out.slice(0, max);
}

export function summaryOf(st: PrState, lang: Lang): string {
  const T = (ru: string, en: string): string => (lang === 'ru' ? ru : en);
  const r = ranksOf(st, st.viewerId);
  const learned = PATHS.filter((p) => p.real && r[p.id as SkillBranch] > 0);
  const pts = pointsInfo(st);
  if (!learned.length) {
    return pts.free > 0
      ? T(`Пока без специализации. Свободных очков: ${pts.free} — выберите путь справа.`, `No specialisation yet. Free points: ${pts.free} — pick a path.`)
      : T(`Пока без специализации. Первое очко придёт на уровне ${pts.nextAtLevel}.`, `No specialisation yet. The first point arrives at level ${pts.nextAtLevel}.`);
  }
  const e = effectsOf(st);
  const parts: string[] = [];
  if (e.gather) parts.push(T(`сбор быстрее на ${fmtPct(e.gather)}`, `gathering ${fmtPct(e.gather)} faster`));
  if (e.staminaCut) parts.push(T(`расход выносливости −${fmtPct(e.staminaCut)}`, `stamina drain −${fmtPct(e.staminaCut)}`));
  if (e.price) parts.push(T(`бонус к торговле семьи +${fmtPct(e.price)}`, `family trade bonus +${fmtPct(e.price)}`));
  if (e.project) parts.push(T(`общая стройка +${fmtPct(e.project)}`, `joint build +${fmtPct(e.project)}`));
  if (e.farmCut) parts.push(T(`урожай растёт на ${fmtPct(e.farmCut)} быстрее`, `crops grow ${fmtPct(e.farmCut)} faster`));
  if (e.bagSlots) parts.push(T(`+${e.bagSlots} места в общем рюкзаке`, `+${e.bagSlots} family bag slots`));
  const names = learned.map((p) => `${p.name[lang]} ${r[p.id as SkillBranch]}`).join(', ');
  return `${names}. ${T('Сейчас действует', 'Active now')}: ${parts.join(', ')}.`;
}

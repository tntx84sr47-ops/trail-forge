/**
 * LEAD QUEST-UX-1 Q-B — the data behind the Quest log (pure, no DOM): what to do NOW, the checklist of each open quest,
 * what it pays, where it leads. Spoiler-free: locked chapters are only counted, never named.
 * Texts come from q1-data (stepText / titleOf); an optional `why` on a quest def (`{ru,en}`) is shown if ITEMS/ChatGPT add it.
 */
import { QUESTS, currentStep, ensureQuests, type QuestDef } from '../../../../shared/quests.ts';
import type { GameState } from '@shared/types.ts';
import { mainTarget, stepText, titleOf, type Loc, type ObjectiveCtx, type QuestTarget } from './q1-data.ts';

export type LogKind = 'main' | 'side';
export interface LogStep { id: string; text: string; state: 'done' | 'now' | 'later' }
export interface LogReward { coins: number; items: [string, number][] }
export interface LogEntry {
  id: string;
  kind: LogKind;
  chapter: number;
  title: string;
  /** done/total steps. */
  no: number;
  of: number;
  steps: LogStep[];
  now: string;
  reward: LogReward;
  why: string;
  /** Only the active main quest has a map target. */
  target: QuestTarget | null;
  state: 'active' | 'done';
}
export interface QuestLog { active: LogEntry[]; done: LogEntry[]; ahead: number }

const rewardOf = (d: QuestDef): LogReward => ({ coins: d.reward?.coins ?? 0, items: Object.entries(d.reward?.items ?? {}) });
const whyOf = (d: QuestDef, loc: Loc): string => ((d as unknown as { why?: Partial<Record<Loc, string>> }).why?.[loc]) ?? '';

export function entryOf(state: GameState, d: QuestDef, ctx: ObjectiveCtx, withTarget: boolean): LogEntry {
  const q = ensureQuests(state);
  const done = q.done[d.id] !== undefined;
  const act = q.active[d.id];
  const idx = done ? d.steps.length : act ? Math.max(0, d.steps.findIndex((s) => s.id === act.step)) : 0;
  const steps: LogStep[] = d.steps.map((s, i) => ({ id: s.id, text: stepText(s, ctx), state: i < idx ? 'done' : i === idx && !done ? 'now' : 'later' }));
  const cur = !done && act ? currentStep(state, d.id) : null;
  const mt = withTarget && !d.side && cur ? mainTarget(state) : null;
  return {
    id: d.id,
    kind: d.side ? 'side' : 'main',
    chapter: d.chapter,
    title: titleOf(d.id, ctx.loc),
    no: idx,
    of: d.steps.length,
    steps,
    now: cur ? stepText(cur.step, ctx) : '',
    reward: rewardOf(d),
    why: whyOf(d, ctx.loc),
    target: mt && mt.def.id === d.id ? mt.target : null,
    state: done ? 'done' : 'active',
  };
}

/** Open quests (main first), finished ones (latest chapter first), and how many are still locked. */
export function questLog(state: GameState, ctx: ObjectiveCtx): QuestLog {
  const q = ensureQuests(state);
  const active: LogEntry[] = [];
  const done: LogEntry[] = [];
  let ahead = 0;
  for (const d of QUESTS) {
    if (q.done[d.id] !== undefined) done.push(entryOf(state, d, ctx, false));
    else if (q.active[d.id]) active.push(entryOf(state, d, ctx, true));
    else ahead++;
  }
  active.sort((a, b) => Number(a.kind === 'side') - Number(b.kind === 'side') || a.chapter - b.chapter);
  done.sort((a, b) => b.chapter - a.chapter);
  return { active, done, ahead };
}

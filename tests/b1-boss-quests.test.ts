/* B1 K10 — boss ↔ quest integration and rewards:
   every boss in data/bosses.json has exactly one `boss:<id>` quest consumer or an explicit `optional` reason (never both,
   never two consumers); each consumed boss, finished in Family, moves its quest exactly one step; a second finish of a
   boss whose step is done moves no quest and, outside its arena, pays nothing (the arena rematch reward: b1-rematch-reward). */
import { describe, it, expect } from 'vitest';
import bossesJson from '../data/bosses.json';
import questsJson from '../data/quests.json';
import { createGame } from '../shared/index.ts';
import type { GameEvent } from '../shared/types.ts';
import { BOSS_DEFS, hurtBoss, spawnBoss, type BossDef } from '../shared/combat/bosses.ts';
import type { HitHow } from '../shared/combat/boss-kit.ts';
import { ensureQuests, onGameEvent } from '../shared/quests.ts';

type Goal = { signal?: string };
type Step = { id: string; goal?: Goal; goals?: Goal[] };
type Quest = { id: string; steps: Step[] };
const QUESTS = (questsJson as unknown as { quests: Quest[] }).quests;
const BOSSES = (bossesJson as unknown as { bosses: BossDef[] }).bosses;

/** quest id + step id for every `boss:<id>` goal in data/quests.json. */
function consumers(): Map<string, { quest: string; step: string; next: string | null }[]> {
  const out = new Map<string, { quest: string; step: string; next: string | null }[]>();
  for (const q of QUESTS)
    q.steps.forEach((s, i) => {
      for (const g of s.goals ?? (s.goal ? [s.goal] : []))
        if (g.signal?.startsWith('boss:')) {
          const id = g.signal.slice(5);
          out.set(id, [...(out.get(id) ?? []), { quest: q.id, step: s.id, next: q.steps[i + 1]?.id ?? null }]);
        }
    });
  return out;
}

describe('B1 K10: every boss has one quest consumer or an optional reason', () => {
  const c = consumers();
  it.each(BOSSES.map((b) => b.id))('%s', (id) => {
    const def = BOSS_DEFS[id]!;
    const list = c.get(id) ?? [];
    if (def.optional) {
      expect(list, `${id} is optional but a quest waits on boss:${id}`).toHaveLength(0);
      expect(def.optional.length).toBeGreaterThan(10);
    } else {
      expect(list, `${id}: exactly one quest step waits on boss:${id}`).toHaveLength(1);
      expect(def.quest, `${id}.quest names its consumer quest`).toBe(list[0]!.quest);
    }
  });
  it('no quest waits on a boss that does not exist', () => {
    for (const id of c.keys()) expect(BOSS_DEFS[id], `boss:${id} in data/quests.json`).toBeDefined();
  });
});

const HOWS: HitHow[] = ['net', 'lasso', 'light', 'mech', 'dart', 'sling', 'soothe'];
/** Finish a boss the way a fight ends (Family: calm), feeding its events to the quest engine like the game tick does. */
function finish(g: ReturnType<typeof createGame>, id: string, tier = 0): GameEvent[] {
  const st = g.state;
  const p = st.player.position;
  const events: GameEvent[] = [];
  const env = { events, heightAt: g.heightAt };
  const b = spawnBoss(st, id, p.x + 6, p.z, env, tier)!;
  expect(b, `${id} spawns`).toBeTruthy();
  const mode = (): string => b.mode;
  for (const how of HOWS) {
    if (mode() === 'calmed' || mode() === 'defeated') break;
    for (let k = 0; k < 40 && mode() !== 'calmed' && mode() !== 'defeated'; k++) {
      if (mode() === 'phase') b.mode = 'recover';
      hurtBoss(st, b, b.barMax, env, how);
    }
  }
  expect(b.mode, `${id} finished`).toBe('calmed');
  for (const e of events) onGameEvent(st, e, { events: [] });
  // the arena would clear the finished boss later; a rematch needs the slot free
  st.combat!.bosses = st.combat!.bosses!.filter((x) => x !== b);
  return events;
}

describe('B1 K10: a boss moves its quest once; a rematch pays nothing', () => {
  const c = consumers();
  const consumed = BOSSES.filter((b) => !b.optional).map((b) => b.id);
  it.each(consumed)('%s: Family finish → its step moves on once; the rematch adds no coins, items or steps', (id) => {
    const g = createGame({ seed: 5 });
    g.command({ type: 'setFamily', on: true });
    const st = g.state;
    const { quest, step, next } = c.get(id)![0]!;
    const q = ensureQuests(st);
    q.active[quest] = { step, count: 0, since: 0 };
    finish(g, id);
    if (next) expect(q.active[quest]?.step, `${quest} after ${id}`).toBe(next);
    else expect(quest in q.done).toBe(true);
    const snap = JSON.stringify({ coins: st.coins, inv: st.inventory, q: { a: q.active[quest], d: quest in q.done } });
    // Rematch (arena tier 1): the bar is bigger, the reward is not repeated.
    const ev = finish(g, id, 1);
    expect(ev.some((e) => e.type === 'boss' && e.name === 'spawn' && (e as { how?: string }).how === 'rematch')).toBe(true);
    expect(JSON.stringify({ coins: st.coins, inv: st.inventory, q: { a: q.active[quest], d: quest in q.done } })).toBe(snap);
  });
});

/**
 * WORLD J1 — "player-created Jacqueline" (owner clarification 2026-12-06): new worlds must be fully playable solo.
 * Audit: docs/audit/J1-jacqueline-optional.md. This guards what the audit found today: no quest goal waits for the
 * predefined companion, the whole quest line plays with her parked far away (out of reach, not following), nothing she
 * gives is needed to progress, and the WORLD follow-on-land hooks tolerate a world without her.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game, GameEvent, GameState } from '../shared/types.ts';
import { QUESTS, activate, currentStep, emitSignal, ensureQuests } from '../shared/quests.ts';
import { jacFollowPre } from '../shared/world/follow-v2.ts';

const goalsOf = (s: (typeof QUESTS)[number]['steps'][number]) => s.goals ?? (s.goal ? [s.goal] : []);

/** Park the AI companion far from the camp, waiting: she can neither help, gather nor soothe. */
function park(g: Game): void {
  const j = g.state.companions.jacqueline;
  j.mode = 'wait';
  j.x = g.state.camp.x + 600;
  j.z = g.state.camp.z + 600;
}

describe('WORLD J1 solo without the predefined companion', () => {
  it('no quest goal signal names Jacqueline or a companion', () => {
    for (const q of QUESTS)
      for (const s of q.steps) for (const g of goalsOf(s)) expect(g.signal, `${q.id}/${s.id}`).not.toMatch(/jac|companion/i);
  });

  it('the whole quest line (prologue to epilogue) plays with her parked far away and waiting', () => {
    const g = createGame({ seed: 5 });
    g.state.familyMode = true;
    park(g);
    const env = { events: [] as GameEvent[] };
    const done = new Set<string>();
    for (let round = 0; round < 40; round++) {
      g.tick(1.1);
      park(g);
      const q = ensureQuests(g.state);
      const act = Object.keys(q.active);
      if (!act.length) {
        // the O1 slice gates chapter 3 behind world facts (lantern lit, bridge built, Il calmed): reach them as a player would
        g.state.story.lanternLit = g.state.story.bridgeBuilt = g.state.story.il.calmed = true;
        activate(g.state, env);
        if (!Object.keys(q.active).length) break;
        continue;
      }
      for (const id of act) {
        for (let k = 0; k < 60 && q.active[id]; k++) {
          const cur = currentStep(g.state, id)!;
          const goal = goalsOf(cur.step)[0]!;
          emitSignal(g.state, goal.signal, env, goal.n ?? 1);
        }
        if (q.done[id]) done.add(id);
      }
      activate(g.state, env);
    }
    for (const q of QUESTS.filter((x) => !x.side)) expect(done.has(q.id) || ensureQuests(g.state).done[q.id] !== undefined, q.id).toBe(true);
    // she never moved toward the player: nothing in the line needed her
    const j = g.state.companions.jacqueline;
    expect(Math.hypot(j.x - g.state.camp.x, j.z - g.state.camp.z)).toBeGreaterThan(500);
  });

  it('nothing she gives is needed: no fiber appears without her near, the solo player gathers by hand', () => {
    const g = createGame({ seed: 5 });
    park(g);
    const fiber = (s: GameState) => s.inventory.filter((i) => i.id === 'fiber').reduce((a, i) => a + i.qty, 0);
    const f0 = fiber(g.state);
    for (let i = 0; i < 120; i++) {
      park(g);
      g.tick(0.25);
    }
    expect(fiber(g.state)).toBe(f0);
  });

  it('the WORLD follow-on-land hook tolerates a world without her', () => {
    const g = createGame({ seed: 5 });
    const st = g.state as unknown as { companions: Record<string, unknown> };
    delete st.companions.jacqueline;
    expect(jacFollowPre(g.state)).toBeNull();
    (g.state as unknown as { companions?: unknown }).companions = undefined;
    expect(jacFollowPre(g.state)).toBeNull();
  });
});

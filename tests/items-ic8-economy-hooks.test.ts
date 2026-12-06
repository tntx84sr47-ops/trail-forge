/**
 * ITEMS I-C8 — injectable economy hooks (shared/economy-hooks.ts). Online nothing changes: a game with hooks injected
 * that only pass through ends a 24 h run with exactly the same state as a plain game (same hash), the hooks really run
 * (counted), and a hook that does act (an NPC-only trader of an offline world) changes the world through the same code.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { createGame } from '../shared/create-game.ts';
import { DEFAULT_ECONOMY_HOOKS, economyHooks, type EconomyHooks } from '../shared/economy-hooks.ts';
import { serializeState } from '../shared/save.ts';

const DAY = 24 * 3600;
const DT = 6; // coarse step: both runs take the same steps, so equality is exact
function run(economy?: Partial<EconomyHooks>, seconds = DAY) {
  const g = createGame({ seed: 7, ...(economy ? { economy } : {}) });
  for (let t = 0; t < seconds; t += DT) g.tick(DT);
  return g;
}
const hash = (g: ReturnType<typeof createGame>) => createHash('sha256').update(serializeState(g.state)).digest('hex');

describe('I-C8 economy hooks', () => {
  // the only run-to-run difference of a plain game is wall-clock stamps (labor.lastWallMs, parental.playStartedAt): pin them
  beforeEach(() => void vi.spyOn(Date, 'now').mockReturnValue(1_796_000_000_000));
  afterEach(() => void vi.restoreAllMocks());

  it('defaults are exactly the online behaviour; partial hooks fill in from the defaults', () => {
    const h = economyHooks();
    expect(h.marketEnv).toBe(DEFAULT_ECONOMY_HOOKS.marketEnv);
    expect(h.tickMarket).toBe(DEFAULT_ECONOMY_HOOKS.tickMarket);
    const after = () => {};
    expect(economyHooks({ afterVillages: after }).afterVillages).toBe(after);
    expect(economyHooks({ afterVillages: after }).tickMarket).toBe(DEFAULT_ECONOMY_HOOKS.tickMarket);
  });

  it('24 h: pass-through hooks give the same state hash as a plain game, and every hook ran', () => {
    const calls = { env: 0, market: 0, after: 0 };
    const plain = run();
    const hooked = run({
      marketEnv: (base) => (calls.env++, DEFAULT_ECONOMY_HOOKS.marketEnv(base)),
      tickMarket: (s, env, dt) => (calls.market++, DEFAULT_ECONOMY_HOOKS.tickMarket(s, env, dt)),
      afterVillages: () => void calls.after++,
    });
    expect(plain.state.simTime).toBeGreaterThanOrEqual(DAY - DT);
    expect(hash(hooked)).toBe(hash(plain));
    expect(calls.market).toBeGreaterThan(1000);
    expect(calls.after).toBeGreaterThan(1000);
    expect(calls.env).toBeGreaterThanOrEqual(calls.market);
  }, 240_000);

  it('a hook that acts (an offline NPC-only trader) runs inside the same tick and changes the world', () => {
    const plain = run(undefined, 3600);
    const npcTrader = run(
      {
        afterVillages: (s) => {
          const v = s.villages[0];
          if (v) v.stock.wood = Math.min(999, v.stock.wood + 1); // an NPC caravan unloading wood
        },
      },
      3600,
    );
    expect(npcTrader.state.villages[0]!.stock.wood).not.toBe(plain.state.villages[0]!.stock.wood);
  }, 120_000);
});

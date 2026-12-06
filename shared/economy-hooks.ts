/**
 * ITEMS I-C8 — OFFLINE groundwork that needs no owner decision: createGame's economy hooks are injectable, so an offline
 * world (docs/economy/OFFLINE.md) can run the same game code with NPC-only traders. Online nothing changes: the defaults
 * below are exactly what createGame did before (tests/items-ic8-economy-hooks.test.ts proves identical state over 24 h).
 *
 *  - `marketEnv(base)`: the env every market / exchange / parcel / pack command and the market tick receive (events sink,
 *    bag caps). An offline host can wrap it (e.g. log, or cap bags differently for NPC traders).
 *  - `tickMarket(state, env, dt)`: the market tick (orders, production, work orders, freight). Offline it can be replaced
 *    or followed by NPC-only trading.
 *  - `afterVillages(state, dt)`: runs right after the village sim each tick (caravans have moved, stock settled) — the
 *    place for NPC-only traders / caravans of an offline world. Default: nothing.
 */
import type { GameState } from './types.ts';
import { tickMarket, type MarketEnv } from './market.ts';

export interface EconomyHooks {
  marketEnv: (base: MarketEnv) => MarketEnv;
  tickMarket: (state: GameState, env: MarketEnv, dt: number) => void;
  afterVillages: (state: GameState, dt: number) => void;
}

export const DEFAULT_ECONOMY_HOOKS: Readonly<EconomyHooks> = Object.freeze({
  marketEnv: (base: MarketEnv) => base,
  tickMarket: (state: GameState, env: MarketEnv) => tickMarket(state, env),
  afterVillages: () => {},
});

/** The hooks a game runs with: the defaults, with whatever the host injected on top. */
export function economyHooks(custom?: Partial<EconomyHooks>): EconomyHooks {
  return { ...DEFAULT_ECONOMY_HOOKS, ...(custom ?? {}) };
}

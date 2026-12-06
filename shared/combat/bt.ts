/**
 * C-B1 — thin adapter over mistreevous (MIT, behaviour trees; docs/oss/REGISTRY.md).
 *
 * Rules code must stay deterministic (room replay, host = guest), so every tree built here:
 * - gets `random` and `getDeltaTime` from the caller (the room rng and the tick dt), never Math.random / Date;
 * - is meant to be *stateless between ticks*: leaves resolve at once (SUCCEEDED / FAILED, never RUNNING), so the
 *   whole decision lives in the game state (mob mode, timers) and one tree instance can serve every creature of a
 *   kind — the caller points the shared agent at the creature before each step. A RUNNING leaf is a bug: step()
 *   resets the tree and reports it, so saves and replays never depend on hidden tree memory.
 * mistreevous's only other Math.random is its node uid generator (ids, not state).
 */
import { BehaviourTree, State } from "mistreevous";

export { State };

type Leaf<C, R> = (ctx: C, ...args: (string | number | boolean)[]) => R;
/** Leaf functions: `actions` return true / nothing (SUCCEEDED) or false (FAILED); `conditions` return a boolean. */
export interface Leaves<C> {
  conditions?: Record<string, Leaf<C, boolean>>;
  actions?: Record<string, Leaf<C, boolean | void>>;
}

export interface Brain<C> {
  /** Run one decision for `ctx` (one creature, one tick). Returns false if the tree failed (no branch took the tick). */
  step(ctx: C): boolean;
  /** Ticks where a leaf tried to stay RUNNING (must stay 0). */
  readonly leaks: number;
  /** Decisions run so far. */
  readonly steps: number;
}

/**
 * Build a stateless brain from an MDSL tree and its leaves. `random` (0..1) and `dt` are read from the context of the
 * creature being stepped, so lotto / wait nodes stay deterministic.
 */
export function makeBrain<C>(
  mdsl: string,
  leaves: Leaves<C>,
  rnd: (ctx: C) => number,
  dt: (ctx: C) => number,
): Brain<C> {
  let cur: C | null = null;
  let leaks = 0;
  let steps = 0;
  const agent: Record<string, unknown> = {};
  for (const [name, fn] of Object.entries(leaves.conditions ?? {}))
    agent[name] = (...args: (string | number | boolean)[]) =>
      fn(cur as C, ...args);
  for (const [name, fn] of Object.entries(leaves.actions ?? {})) {
    agent[name] = (...args: (string | number | boolean)[]) =>
      fn(cur as C, ...args) === false ? State.FAILED : State.SUCCEEDED;
  }
  const tree = new BehaviourTree(mdsl, agent, {
    random: () => rnd(cur as C),
    getDeltaTime: () => dt(cur as C),
  });
  return {
    step(ctx: C): boolean {
      cur = ctx;
      steps++;
      tree.step();
      const st = tree.getState();
      cur = null;
      if (st === State.RUNNING) {
        leaks++;
        tree.reset();
        return true;
      }
      return st === State.SUCCEEDED;
    },
    get leaks() {
      return leaks;
    },
    get steps() {
      return steps;
    },
  };
}

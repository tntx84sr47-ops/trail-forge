/**
 * WORLD W-C2b — the villagers' job decisions as a behaviour tree (mistreevous, MIT, through COMBAT's stateless adapter
 * shared/combat/bt.ts; docs/oss/REGISTRY.md). At each village council every member is stepped through VILLAGER_TREE:
 * the first branch whose leaf decides an errand wins. The leaves (JOB_LEAVES in sim.ts) are the hand-written chain
 * this replaced, in the same order with the same rng draws, so the port is bit-identical (tests/world-villager-brain.test.ts).
 *
 * Deterministic: leaves resolve at once (never RUNNING), `random` is the village rng (no lotto node yet), and one tree
 * instance serves every villager. New behaviour = a new branch here plus its leaf, not another `if … continue`.
 */
import { makeBrain, type Brain } from '../combat/bt.ts';
import { JOB_LEAVES, type JobCtx, type JobLeaf } from './sim.ts';

export const VILLAGER_TREE = `root {
  selector {
    action [Busy]
    action [DayErrand]
    action [Child]
    action [Elder]
    action [Carry]
    action [Build]
    action [Guard]
    action [Fisher]
    action [Food]
    action [Gather]
    action [Trade]
    action [Rest]
    action [Idle]
  }
}`;

let brain: Brain<JobCtx> | null = null;

/** The shared villager brain (built on first use: sim.ts and this file import each other). */
export function jobBrain(): Brain<JobCtx> {
  if (brain) return brain;
  const actions: Record<string, (J: JobCtx) => boolean> = {};
  for (const k of Object.keys(JOB_LEAVES) as JobLeaf[]) actions[k] = (J) => JOB_LEAVES[k](J);
  brain = makeBrain<JobCtx>(VILLAGER_TREE, { actions }, (J) => J.ctx.rng.next(), () => 0);
  return brain;
}

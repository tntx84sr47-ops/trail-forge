# ECON-PLAY P0 — repeated cancellation of completed pending batch

Base inspected: b903efc6881042032a19db774103d8d63c796348
shared/craft-queue.ts blob a2150aaeaae7d7517494c963bc8ddecca39d064a
shared/inventory.ts blob 197a6b11b721da4e3f4cf12d183c8f3f550edd24
Owner: ITEMS, LEAD approval required. Review only; no runtime edit.

## Reproduction
After craftCancel trims a partially completed batch, it sets progress=duration
and leaves the finished units pending until the core next tick. jobDone caps
at qty-1 and returns zero for qty=1. A second cancel before that tick changes
the already completed portion back into raw materials/labor. This violates
the stated finished-units-kept contract; not evidence of net resource duplication.
For 10 units costing 10 wood, 2 seconds each and 20 labor reserved:
| completed before cancel | baseline after two cancels (wood / completed / LP) | proposed guard |
| 1 | 10 / 0 / 70 | 9 / 1 / 68 |
| 2 | 9 / 1 / 68 | 8 / 2 / 66 |
| 3 | 8 / 2 / 66 | 7 / 3 / 64 |
| 5 | 6 / 4 / 62 | 5 / 5 / 60 |

Actual execution: exact jobDone and craftCancel body plus exact addItem helper
from those blobs, mechanical TS annotation removal in isolated V8. Recipe
lookup supplied a minimal stub, batchCost unreachable (explicit paid fixture),
state and event arrays synthetic. Four baseline failures and four guarded
passes against unchanged-state expectation on second cancellation.
No project Vitest, full game, save or browser executed.

## Proposed minimal hook (ITEMS only)
In shared/craft-queue.ts craftCancel, replace the unique two-line context:
```diff
   const job = state.craftQueue[i] as CraftJob | undefined;
-  if (!job) return false;
+  if (!job || job.progress >= job.duration) return false;
```
Completed pending jobs must be delivered by existing tick, never refunded again.
Do not adjust economy values, reservation arithmetic or completion path.
This is not a solution for a stale cancel index after a queue shift; that
requires separately agreed command identity/version policy.

## Focused regression to copy into tests/agent07-craft-cancel.test.ts
```ts
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { plainTotal } from '../shared/inventory.ts';
import { craftCancel, type CraftJob } from '../shared/craft-queue.ts';
import { applySaveBlob, deserializeSave, serializeState } from '../shared/save.ts';

const fresh = () => createGame({ seed: 9, mapId: 'moontrail' } as never);
const run = (g: ReturnType<typeof createGame>) => {
  for (let i = 0; i < 1200 && g.state.craftQueue.length; i++) g.tick(0.05);
  expect(g.state.craftQueue).toHaveLength(0);
};

describe('AGENT07: cancellation preserves completed pending outputs', () => {
  for (const n of [1, 2, 3, 5]) {
    for (const reload of [false, true]) {
      it(`keeps ${n} finished units when cancel is repeated; reload=${reload}`, () => {
        let g = fresh();
        g.state.inventory = [{ id: 'wood', qty: 10 }];
        expect(g.command({ type: 'craftQueue', recipeId: 'craft_plank', qty: 10 })).toBe(true);
        const job = g.state.craftQueue[0] as CraftJob;
        expect(job.paid).toEqual({ wood: 10 });
        // exact progress fixture; avoids changing tick-dependent buffs
        job.progress = job.duration * (n + 0.05) / job.qty;
        expect(craftCancel(g.state, 0, [])).toBe(true);
        expect(plainTotal(g.state.inventory, 'wood')).toBe(10 - n);
        expect(g.state.craftQueue[0]?.qty).toBe(n);
        if (reload) {
          const saved = deserializeSave(serializeState(g.state));
          expect(saved).toBeTruthy();
          const next = fresh();
          applySaveBlob(next.state, saved!);
          g = next;
        }
        const before = JSON.stringify({ inv: g.state.inventory, queue: g.state.craftQueue, labor: g.state.labor.points });
        expect(craftCancel(g.state, 0, [])).toBe(false);
        expect(JSON.stringify({ inv: g.state.inventory, queue: g.state.craftQueue, labor: g.state.labor.points })).toBe(before);
        run(g);
        expect(plainTotal(g.state.inventory, 'wood')).toBe(10 - n);
        expect(plainTotal(g.state.inventory, 'plank')).toBe(2 * n);
      });
    }
  }
});
```
Unrun candidate: verify exact project imports/tsc and run existing IQ1 tests
and this suite before merge. Test progress is deliberately synthetic.
Before/after must use same seed and source pin, no live owner saves.

## Suggestions (#363)
- ITEMS: apply only this narrow guard if focused tests reproduce; retain
  completion on existing tick so quality/maker/XP path stays canonical.
- GROK: disable cancellation of a fully completed pending job until UI refresh;
  UI guard is not a substitute for shared authority.
- Agent05: include completed-pending queue save case in existing acceptance,
  not a second save system. Agent04: confirm normal craft delivery on route.
- Bag slots: current craft completion and cancellation append outputs/refunds
  without bagCap gate; gather does gate new rows. Need owner-approved no-loss
  overflow semantics (do not silently discard reserved materials).
Rollback: remove one review document, or revert only the guard after approval.

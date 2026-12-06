/**
 * ITEMS IQ1: craft queue and batches — scalable slots and batch caps, exact reservation and refund (materials + labor),
 * finished units kept on cancel, reorder, persistence through the save code, and per-member queues.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { RECIPES } from '../shared/data.ts';
import { plainTotal } from '../shared/inventory.ts';
import { CRAFT_BATCH_MAX, CRAFT_BATCH_STACK, craftBatchCap, craftMaxQty } from '../shared/craft.ts';
import { CRAFT_QUEUE_BASE, CRAFT_QUEUE_PER_TIER, cleanCraftQueue, craftQueueCap, type CraftJob } from '../shared/craft-queue.ts';
import { SLICE_KEYS } from '../shared/types.ts';
import { applySaveBlob, deserializeSave, serializeState } from '../shared/save.ts';

type G = ReturnType<typeof createGame>;
const fresh = () => createGame({ seed: 9, mapId: 'moontrail' } as never) as G;
const run = (g: G, sec: number) => {
  for (let i = 0; i < sec * 20; i++) g.tick(0.05);
};
const R = (id: string) => RECIPES.find((r) => r.id === id)!;
const total = (g: G, id: string) => plainTotal(g.state.inventory, id);

describe('IQ1 craft queue', () => {
  it('batch cap: stackable goods 100, durable tools 20, placed objects 1', () => {
    expect(craftBatchCap(R('craft_plank'))).toBe(CRAFT_BATCH_STACK);
    expect(CRAFT_BATCH_STACK).toBe(100);
    expect(craftBatchCap(R('craft_axe'))).toBe(CRAFT_BATCH_MAX);
    expect(craftBatchCap(R('craft_workbench'))).toBe(1);
    const g = fresh();
    g.state.inventory = [{ id: 'wood', qty: 250 }];
    expect(craftMaxQty(g.state, R('craft_plank'))).toBe(100);
    g.command({ type: 'craftQueue', recipeId: 'craft_plank', qty: 100 });
    expect(g.state.craftQueue[0]!.qty).toBe(100);
    expect(total(g, 'wood')).toBe(150);
  });

  it('materials split over several plain bag rows count (before: only the first row was seen)', () => {
    const g = fresh();
    g.state.inventory = [{ id: 'wood', qty: 2 }, { id: 'stone', qty: 1 }, { id: 'wood', qty: 3 }];
    expect(craftMaxQty(g.state, R('craft_plank'))).toBe(5);
    g.command({ type: 'craftQueue', recipeId: 'craft_plank', qty: 5 });
    expect(g.state.craftQueue.length).toBe(1);
    expect(total(g, 'wood')).toBe(0);
  });

  it('slots grow with the bench tier in reach', () => {
    const g = fresh();
    const s = g.state;
    s.builds = s.builds.filter((b) => !String(b.id).startsWith('workbench'));
    expect(craftQueueCap(s)).toBe(CRAFT_QUEUE_BASE);
    const p = s.player.position;
    s.builds.push({ id: 'workbench_3', x: p.x + 1, z: p.z, y: p.y } as never);
    expect(craftQueueCap(s)).toBe(CRAFT_QUEUE_BASE + 3 * CRAFT_QUEUE_PER_TIER);
    (s.builds.at(-1) as { sdur?: number }).sdur = 0; // broken bench: no bonus
    expect(craftQueueCap(s)).toBe(CRAFT_QUEUE_BASE);
  });

  it('cancel of a waiting job gives back exactly what was reserved, labor included', () => {
    const g = fresh();
    const s = g.state;
    s.inventory = [{ id: 'wood', qty: 1 }, { id: 'plank', qty: 8 }, { id: 'rope', qty: 4 }, { id: 'leather', qty: 2 }];
    s.labor.points = 100;
    const p = s.player.position;
    s.builds.push({ id: 'workbench', x: p.x + 1, z: p.z, y: p.y } as never); // the trade pack is made at a workbench
    g.command({ type: 'craftQueue', recipeId: 'craft_plank', qty: 1 }); // the running head
    g.command({ type: 'craftQueue', recipeId: 'craft_trade_pack', qty: 2 });
    const job = s.craftQueue[1] as CraftJob;
    expect(job.paid).toEqual({ plank: 8, rope: 4, leather: 2 });
    expect(job.labor).toBe(40);
    expect(s.labor.points).toBe(60);
    g.command({ type: 'craftCancel', index: 1 });
    expect(s.craftQueue.length).toBe(1);
    expect([total(g, 'plank'), total(g, 'rope'), total(g, 'leather')]).toEqual([8, 4, 2]);
    expect(s.labor.points).toBe(100);
  });

  it('cancel mid-batch delivers the finished units and refunds only the rest', () => {
    const g = fresh();
    g.state.inventory = [{ id: 'wood', qty: 10 }];
    g.command({ type: 'craftQueue', recipeId: 'craft_plank', qty: 10 }); // 2 s per unit
    run(g, 7.1); // 3 units done
    g.command({ type: 'craftCancel', index: 0 });
    expect(total(g, 'wood')).toBe(7);
    run(g, 0.2);
    expect(g.state.craftQueue.length).toBe(0);
    expect(total(g, 'plank')).toBe(6); // 3 crafts × 2 planks
    // nothing created or lost: wood in hand + wood spent on the made planks = 10
    expect(total(g, 'wood') + total(g, 'plank') / 2).toBe(10);
  });

  it('craftMove reorders the queue; the job keeps its progress', () => {
    const g = fresh();
    g.state.inventory = [{ id: 'wood', qty: 5 }, { id: 'fiber', qty: 8 }];
    g.command({ type: 'craftQueue', recipeId: 'craft_plank', qty: 3 });
    g.command({ type: 'craftQueue', recipeId: 'craft_cloth', qty: 2 });
    run(g, 1);
    const head = g.state.craftQueue[0]!.progress;
    expect(head).toBeGreaterThan(0.5);
    g.command({ type: 'craftMove', index: 1, to: 0 });
    expect(g.state.craftQueue.map((j) => j.recipeId)).toEqual(['craft_cloth', 'craft_plank']);
    expect(g.state.craftQueue[1]!.progress).toBeCloseTo(head, 5);
    expect(g.command({ type: 'craftMove', index: 7, to: 0 })).toBe(false);
  });

  it('the queue survives save and load with its reservations; an empty queue adds nothing to the save', () => {
    const g = fresh();
    g.state.inventory = [{ id: 'wood', qty: 4 }];
    const blobOf = (code: string) => JSON.parse(Buffer.from(code, 'base64').toString('utf8'));
    const load = (into: G, code: string) => applySaveBlob(into.state, deserializeSave(code)!);
    const emptyCode = serializeState(g.state);
    expect('craftQueue' in blobOf(emptyCode).state).toBe(false);
    g.command({ type: 'craftQueue', recipeId: 'craft_plank', qty: 4 });
    run(g, 1);
    const code = serializeState(g.state);
    const g2 = fresh();
    load(g2, code);
    const j = g2.state.craftQueue[0] as CraftJob;
    expect(j.recipeId).toBe('craft_plank');
    expect(j.qty).toBe(4);
    expect(j.paid).toEqual({ wood: 4 });
    expect(j.progress).toBeGreaterThan(0.5);
    g2.command({ type: 'craftCancel', index: 0 });
    expect(total(g2, 'wood')).toBe(4);
    // loading a save without a queue clears the running game's queue (its goods were never in that save)
    load(g, emptyCode);
    expect(g.state.craftQueue.length).toBe(0);
  });

  it('malformed saved jobs are dropped, numbers clamped', () => {
    const q = cleanCraftQueue([
      null,
      { recipeId: 'nope', qty: 1 },
      { recipeId: 'craft_plank', qty: 0 },
      { recipeId: 'craft_plank', qty: 3, progress: 99, duration: 6, paid: { wood: '3', x: -1 }, labor: 'a' },
    ]);
    expect(q).toEqual([{ recipeId: 'craft_plank', qty: 3, progress: 6, duration: 6, paid: { wood: 3 } }]);
    expect(cleanCraftQueue('x')).toEqual([]);
  });

  it('each room member has their own queue', () => {
    expect((SLICE_KEYS as readonly string[]).includes('craftQueue')).toBe(true);
  });
});

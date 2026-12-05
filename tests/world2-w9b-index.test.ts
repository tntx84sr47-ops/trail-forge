import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { nearResources } from '../shared/world/resource-index.ts';
import { TOOL_FOR } from '../shared/data.ts';
import { BALANCE } from '../shared/balance.ts';
import type { ResourceNode } from '../shared/types.ts';
type ResourceKind = ResourceNode['kind'];

type Node = { id: string; kind: ResourceKind; x: number; z: number; hp: number };
const kindPriority = (k: ResourceKind) => (k === 'stone' ? 0 : k === 'scrap' ? 2 : 1);

/** The prompt loop of create-game (nearest node for the equipped tool within 7.5 m), over any candidate list. */
function nearRes(list: readonly Node[], tool: string, px: number, pz: number): string | null {
  let nearScore = Infinity;
  let near: string | null = null;
  for (const n of list) {
    if (n.hp <= 0) continue;
    if (TOOL_FOR[n.kind] !== tool) continue;
    const d = Math.hypot(n.x - px, n.z - pz);
    if (d > 7.5) continue;
    const score = kindPriority(n.kind) * 100 + d;
    if (score < nearScore) {
      nearScore = score;
      near = n.id;
    }
  }
  return near;
}
/** The hired-worker loop (nearest live node within 30 m). */
function worker(list: readonly Node[], x: number, z: number): string | null {
  let bd = 30;
  let node: Node | null = null;
  for (const r of list) {
    if (r.hp <= 0) continue;
    const d = Math.hypot(r.x - x, r.z - z);
    if (d < bd) {
      bd = d;
      node = r;
    }
  }
  return node?.id ?? null;
}
/** Jacqueline's help loop (first fiber bush within 3.5 m, array order). */
function jac(list: readonly Node[], x: number, z: number): string | null {
  for (const n of list) if (n.hp > 0 && n.kind === 'fiber' && Math.hypot(n.x - x, n.z - z) <= 3.5) return n.id;
  return null;
}

/** The gather loop when a tool swings (best kind priority, then distance, within 6.5 m; carcass first). */
const gatherPriority = (k: ResourceKind) => (k === 'carcass' ? -1 : k === 'stone' ? 0 : k === 'scrap' ? 2 : 1);
function gather(list: readonly Node[], tool: string, px: number, pz: number): string | null {
  let best: Node | null = null;
  let bestScore = Infinity;
  for (const n of list) {
    if (n.hp <= 0) continue;
    if (TOOL_FOR[n.kind] !== tool) continue;
    const d = Math.hypot(n.x - px, n.z - pz);
    if (d > 6.5) continue;
    const score = gatherPriority(n.kind) * 100 + d;
    if (score < bestScore) {
      bestScore = score;
      best = n;
    }
  }
  return best?.id ?? null;
}
/** The 'is a node closer than the animal' test before a melee swing: only min(meleeRange, nearest node) is used. */
const MELEE = BALANCE.fauna.meleeRange;
function nodeD(list: readonly Node[], tool: string, px: number, pz: number): number {
  let d = Infinity;
  for (const n of list) if (n.hp > 0 && TOOL_FOR[n.kind] === tool) d = Math.min(d, Math.hypot(n.x - px, n.z - pz));
  return Math.min(MELEE, d);
}

describe('W9b nearResources: exactly the full scan', () => {
  const g = createGame({ seed: 7, worldV: 2 } as never);
  const st = g.state as unknown as { resources: Node[] };

  it('prompt, hired-worker and companion lookups give the same node as scanning all nodes, also after push / filter', () => {
    let a = 7;
    const rnd = () => (a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296;
    const tools = [...new Set(Object.values(TOOL_FOR))];
    let found = 0;
    for (let round = 0; round < 3; round++) {
      const arr = st.resources;
      for (let q = 0; q < 600; q++) {
        // half the probes right next to a node (where the answer is not null), half anywhere
        const base = arr[Math.floor(rnd() * arr.length)]!;
        const x = q % 2 ? base.x + (rnd() - 0.5) * 12 : (rnd() - 0.5) * 1900;
        const z = q % 2 ? base.z + (rnd() - 0.5) * 12 : (rnd() - 0.5) * 1900;
        const tool = tools[q % tools.length]!;
        const want = nearRes(arr, tool, x, z);
        expect(nearRes(nearResources(arr, x, z, 7.5), tool, x, z), `prompt ${q}`).toBe(want);
        expect(worker(nearResources(arr, x, z, 30), x, z), `worker ${q}`).toBe(worker(arr, x, z));
        expect(jac(nearResources(arr, x, z, 3.5), x, z), `jac ${q}`).toBe(jac(arr, x, z));
        expect(gather(nearResources(arr, x, z, 6.5), tool, x, z), `gather ${q}`).toBe(gather(arr, tool, x, z));
        expect(nodeD(nearResources(arr, x, z, MELEE), tool, x, z), `melee ${q}`).toBe(nodeD(arr, tool, x, z));
        if (want) found++;
      }
      // change the array the ways the game does: push a carcass next to a node, then remove a node with filter
      const n0 = st.resources[5]!;
      st.resources.push({ id: `carcass_t${round}`, kind: 'carcass' as ResourceKind, x: n0.x + 1, z: n0.z, hp: 3 } as never);
      expect(nearResources(st.resources, n0.x + 1, n0.z, 2).some((n) => n.id === `carcass_t${round}`)).toBe(true);
      const gone = st.resources[9]!.id;
      st.resources = st.resources.filter((r) => r.id !== gone);
      expect(nearResources(st.resources, 0, 0, 2000).some((n) => n.id === gone)).toBe(false);
    }
    expect(found).toBeGreaterThan(300);
  });

  it('is faster than the full scan on a v2 world', () => {
    const arr = st.resources;
    const pts = Array.from({ length: 4000 }, (_, i) => arr[(i * 37) % arr.length]!);
    let s = 0;
    let t = performance.now();
    for (const p of pts) s += nearRes(arr, 'axe', p.x + 2, p.z) ? 1 : 0;
    const full = performance.now() - t;
    t = performance.now();
    for (const p of pts) s += nearRes(nearResources(arr, p.x + 2, p.z, 7.5), 'axe', p.x + 2, p.z) ? 1 : 0;
    const grid = performance.now() - t;
    console.log(`W9b: ${arr.length} nodes; prompt lookup ${((full / pts.length) * 1000).toFixed(1)} µs full scan → ${((grid / pts.length) * 1000).toFixed(1)} µs with the grid`);
    expect(s).toBeGreaterThan(0);
    expect(grid).toBeLessThan(full);
  });
});

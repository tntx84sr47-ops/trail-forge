import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';

const DT = 1 / 20;
const ADULT = (p: string) => p !== 'child' && p !== 'elder';

function run(seed: number, seconds: number) {
  const g = createGame({ seed });
  const v = g.state.villages[0]!;
  const p = g.state.player;
  p.position.x = v.center.x + 6;
  p.position.z = v.center.z + 6;
  p.position.y = g.heightAt(p.position.x, p.position.z) + 1;
  g.fastForward(2);
  p.position.x = v.center.x + 6;
  p.position.z = v.center.z + 6;
  const counts: Record<string, number> = {};
  let visibleWork = 0;
  let total = 0;
  const runs: number[] = [];
  const cur = new Map<string, { len: number; ok: boolean }>();
  let maxTrip = 0;
  const lastTask = new Map<string, string>();
  for (let i = 0; i < seconds / DT; i++) {
    g.tick(DT);
    for (const n of g.state.npcs) {
      if (!ADULT(n.profession)) continue;
      if (Math.hypot(n.x - p.position.x, n.z - p.position.z) > 60) continue;
      total++;
      counts[n.anim] = (counts[n.anim] ?? 0) + 1;
      const working = n.anim === 'work' || n.anim === 'build';
      if (working || n.cargo || n.taskKind === 'trade') visibleWork++;
      if (working) {
        const c = cur.get(n.id) ?? { len: 0, ok: i * DT > 12 };
        c.len += DT;
        cur.set(n.id, c);
      } else if (cur.has(n.id)) {
        const c = cur.get(n.id)!;
        if (c.ok) runs.push(c.len);
        cur.delete(n.id);
      }
      if (n.taskKind === 'goto_resource' && lastTask.get(n.id) !== 'goto_resource') {
        maxTrip = Math.max(maxTrip, Math.hypot(n.tx - n.x, n.tz - n.z));
      }
      lastTask.set(n.id, n.taskKind);
    }
  }
  return { counts, share: visibleWork / Math.max(1, total), runs, maxTrip, total };
}

describe('H14 villagers visibly work', () => {
  for (const seed of [1, 7, 42]) {
    it(`seed ${seed}: ≥35% of adult time near the player is visible work; trips ≤45 m; cycles 4–8 s`, () => {
      const r = run(seed, 60);
      expect(r.total).toBeGreaterThan(200);
      expect(r.share, JSON.stringify(r.counts)).toBeGreaterThanOrEqual(0.35);
      expect(r.maxTrip).toBeLessThanOrEqual(45.5);
      expect(r.runs.length).toBeGreaterThan(5);
      for (const x of r.runs) {
        expect(x).toBeGreaterThanOrEqual(3.8);
        expect(x).toBeLessThanOrEqual(8.6);
      }
    });
  }
});

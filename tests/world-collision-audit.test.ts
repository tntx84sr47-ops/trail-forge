/**
 * WORLD W-A4 collision audit: on real generated worlds (v1 and v2, several seeds), count the places that can trap the
 * hero with the hand collision — finished buildings whose footprints (+ body) overlap or leave a gap narrower than the
 * body, and trees / rocks inside a footprint — then let a wandering hero (random stick, changes every 1.5 s) walk the
 * villages and check it is never held embedded without progress for more than ~2 s.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { PLAYER_BODY_R } from '../shared/world/player-solids.ts';
import { villageSolids } from '../shared/world/village-solids.ts';
import { embedded, nudgeSerial, type UnstickCtx } from '../shared/world/unstick.ts';

const SEEDS: Record<1 | 2, number[]> = { 1: [1, 7, 42, 99], 2: [1, 42] }; // v2 worlds are big: two seeds keep CI fast

describe('W-A4 collision audit', () => {
  it.each([1, 2] as const)('world v%i: trap census + wandering hero never stuck > 2.2 s', (V) => {
    const rows: string[] = [];
    let worst = 0;
    let nudges = 0;
    for (const seed of SEEDS[V]) {
      const g = createGame({ seed, worldV: V });
      const st = g.state;
      let overlap = 0;
      let narrow = 0;
      let inside = 0;
      for (const v of st.villages) {
        const L = villageSolids(v).list;
        for (let i = 0; i < L.length; i++)
          for (let j = i + 1; j < L.length; j++) {
            const gap = Math.hypot(L[i]!.x - L[j]!.x, L[i]!.z - L[j]!.z) - L[i]!.r - L[j]!.r;
            if (gap < 0) overlap++;
            else if (gap < 2 * PLAYER_BODY_R) narrow++;
          }
        for (const r of st.resources) if (r.hp > 0 && (r.kind === 'tree' || r.kind === 'stone') && L.some((c) => Math.hypot(r.x - c.x, r.z - c.z) < c.r)) inside++;
      }
      // wander: the hero walks around each village for 30 s with a random stick
      const ctx: UnstickCtx = { villages: st.villages, resources: [], heightAt: g.heightAt, wet: () => false, half: 990 };
      const p = st.player;
      let rnd = seed * 9301 + 49297;
      const rand = () => ((rnd = (rnd * 9301 + 49297) % 233280) / 233280);
      for (const v of st.villages) {
        p.position.x = v.center.x + 3;
        p.position.z = v.center.z + 3;
        p.position.y = g.heightAt(p.position.x, p.position.z) + 1;
        let held = 0;
        const hist: { x: number; z: number }[] = [];
        for (let i = 0; i < 30 * 20; i++) {
          if (i % 30 === 0) {
            const a = rand() * Math.PI * 2;
            g.command({ type: 'move', x: Math.sin(a), z: Math.cos(a) });
          }
          // keep the hero near the village (turn back towards the centre when it strays)
          if (Math.hypot(p.position.x - v.center.x, p.position.z - v.center.z) > v.radius + 6) {
            g.command({ type: 'look', yaw: Math.atan2(v.center.x - p.position.x, v.center.z - p.position.z), pitch: 0 });
            g.command({ type: 'move', x: 0, z: 1 });
          }
          g.tick(1 / 20);
          hist.push({ x: p.position.x, z: p.position.z });
          if (hist.length > 40) hist.shift();
          const o = hist[0]!;
          const still = hist.length === 40 && Math.hypot(p.position.x - o.x, p.position.z - o.z) < 0.5;
          held = still && !p.swimming && embedded(ctx, p.position.x, p.position.z) ? held + 1 / 20 : 0;
          worst = Math.max(worst, held);
        }
      }
      nudges += nudgeSerial(p);
      rows.push(`seed ${seed}: ${st.villages.length} villages, footprint overlaps ${overlap}, gaps < body ${narrow}, trees/rocks inside a footprint ${inside}`);
    }
    console.log(`[W-A4 audit] v${V}\n  ${rows.join('\n  ')}\n  wandering: worst embedded-and-still ${worst.toFixed(2)} s, nudges ${nudges}`);
    expect(worst).toBeLessThan(2.2);
  }, 120_000);
});

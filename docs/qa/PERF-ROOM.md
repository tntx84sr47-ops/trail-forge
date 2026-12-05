# Room server CPU (COMBAT, claude5, 2026-12-05)

What an online room costs on the server (Cloudflare Durable Object), and where the time goes. Measured in vitest on the
dev container (Node, one core), v2 world seed 11, 4 adult members moving, 200 × `advance(0.25)` after a 5 s warm-up.

## Per room, per second of play

| Part | Before #131 | Now |
|---|---|---|
| Frames to 4 phones (4 Hz) | 30 ms × 4 = 120 ms | 8.6 ms × 4 = 34 ms |
| Game steps (20 Hz, `advance` ×4) | 11.8 ms × 4 = 47 ms | 47 ms |
| **Total** | ~167 ms | **~81 ms** |

v1 world: frames 12.9 → 4.0 ms per emission; steps ~2.6 ms per `advance(0.25)`.

#131 shares one wire form of the world between all viewers' frames. Game steps are now the biggest part.

## Where the game steps go (v2, CPU profile, inclusive)

- `tickScoped` (create-game.ts): 87 %.
- **`heightAt` (terrain-live → model → lake-profile → terrain): 64 %, almost all called directly from `tickScoped`.** Its self time is mostly `fbm` (19 %), `hash` (17 %), `levelled` / `scanRoad` (15 %) and `regionElevation` (7 %).
- Villages 3 %, mobs 1.4 %, Jacqueline 0.8 %, water 1 %, market 0.5 %, dungeons and arenas 0.5 % each.

One v2 `heightAt` call costs about 2.15 µs, against a fraction of that on v1. The v2 world has 372 animals: 113 birds, 74 rabbits, 48 deer, 45 foxes, 36 boars, 28 elk, 16 wolves, 7 fish and 5 crocodiles. It also has 35 NPCs. Every animal is re-grounded on every 20 Hz step, wherever it is.

The call sites are in `shared/create-game.ts` (Lead / WORLD code, hot file):

| Line (today) | What it does |
|---|---|
| ~1573, ~1583 | aggro chase / retreat |
| ~1611 | fish: `heightAt(lake.x + 40, lake.z)`. This is the same constant for every fish on every tick. |
| ~1623 | crocodiles |
| ~1626 | birds |
| ~1631 | everyone else |
| ~1731, ~1811, ~1873 | NPCs |
| ~2089, ~2101 | caravans |

## Proposal for WORLD / Lead (not applied: not COMBAT's code)

Both options keep gameplay and determinism unchanged.

1. **Exact, free:** compute the fish height once per tick (it does not depend on the fish). This saves 7 calls a tick: small, but it costs nothing.
2. **Far-animal ground rate (the big one):**
   - An animal farther than ~120 m from every online member is drawn by nobody.
   - Phones get far animals only every `FAR_EVERY` frame anyway (W9 interest policy).
   - Re-ground such an animal every 10th step, staggered by its index, so the work spreads across steps. Near animals stay every step.
   - The rule depends only on `tickNo` and positions, so it stays deterministic and replay-safe.
   - **Expected saving:** with players at camp, most of the 372 animals are far, so `heightAt` calls drop by roughly 80 %. That cuts game steps from ~47 ms/s to ~20 ms/s per room.
   - **Check:** WORLD's `actors/grounding.ts` / renderer must not rely on the server `y` of a far animal between refreshes (a 10-step-old `y` on a slope differs by a few centimetres).
3. **Alternative inside WORLD's own files:** a coarse cache of the slow `fbm` / region part in terrain-live, keyed by a 1 m grid cell. Roads and the levelled overlay stay exact. This only works if the cached part may be bilinear; WORLD knows whether the golden heights allow it.

## How to re-measure

Run this in a throwaway `tests/zz-prof.test.ts`, then delete the file:

```ts
import { it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
it('room cost', () => {
  const r = new RoomSim({ seed: 11, worldV: 2 });
  const ids = ['a', 'b', 'c', 'd'];
  ids.forEach((id) => { r.join(id, { profile: 'adult', char: 'hero' }); r.addViewer(id); });
  for (let k = 0; k < 20; k++) { r.advance(0.25); r.takeEvents(); ids.forEach((id) => r.frame(id)); }
  let tA = 0, tF = 0;
  for (let k = 0; k < 200; k++) {
    ids.forEach((id, i) => r.command(id, { type: 'move', x: Math.sin(k + i), z: 1 } as never));
    let t = performance.now(); r.advance(0.25); r.takeEvents(); tA += performance.now() - t;
    t = performance.now(); ids.forEach((id) => r.frame(id)); tF += performance.now() - t;
  }
  console.log('advance', (tA / 200).toFixed(2), 'ms | 4 frames', (tF / 200).toFixed(2), 'ms');
});
```

For a CPU profile, wrap the loop in `node:inspector/promises` `Profiler.start` / `Profiler.stop` and write the `.cpuprofile`. Chrome DevTools opens it.

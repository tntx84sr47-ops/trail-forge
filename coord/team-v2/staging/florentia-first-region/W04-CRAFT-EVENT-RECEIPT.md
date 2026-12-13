> **Superseded for implementation. Do not apply the drain-side patch below.** Authoritative host/guest regression and replacement: [W04 craft authority](W04-CRAFT-AUTHORITY-RECEIPT.md). The earlier baseline remains useful history.

# W04 P0 — craft exists but quest remains stuck after draining events
Verified on isolated base 4e50f5c5c3c9c2c899c0ad064bd45782abcf2cad; no production/main changes. Exact four-case full createGame baseline: both Family+Hardcore drain cases produced one cloth and one craft GameEvent but stayed at craft_cloth, while both no-drain controls passed. Full createGame constructor loaded serialized save/queue. The patch below handles previously unscanned internal craft events before discarding the buffer; it does not tick clocks, register a client signal, or change save data.
After candidate: 8/8 expanded cases (Family/Hardcore × drain/no-drain × combined/split tick) plus 13 existing workshop/village cases, **21/21 in 3 Vitest suites**. Repeated empty drains did not change quest state. Not verified as a real browser or network host/guest flow; check authority and snapshot order on current main/work ref before a hot-file update, then run ordinary map→workshop→report. Needs Cursor/path owner to integrate, not an acceptance claim for the region.
```diff
diff --git a/shared/create-game.ts b/shared/create-game.ts
index e0b1ae17..b900f5d9 100644
--- a/shared/create-game.ts
+++ b/shared/create-game.ts
@@ -4258,6 +4258,13 @@ export function createGame(opts: CreateGameOpts = {}): Game {
       return hashJson(jsonState());
     },
     drainEvents() {
+      // Craft can complete after Q1's world-phase scan (or in a player-only tick).
+      // Consume only unpublished craft signals before dropping the event buffer.
+      const end = pending.length;
+      for (; questScan < end; questScan++) {
+        const event = pending[questScan]!;
+        if (event.type === 'craft') questOnEvent(state, event, { events: pending });
+      }
       questScan = 0;
       return pending.splice(0, pending.length);
     },
```
Isolated regression reproduction: save the following in tests/w04-journey-craft-resume.test.ts and run `npm run test:vitest -- tests/w04-journey-craft-resume.test.ts tests/items-ip3-workshops.test.ts tests/world-village-day.test.ts` on the pinned scratch candidate; strip split parameter to reproduce original four if desired.
```ts
import { describe, expect, it, vi } from 'vitest';
vi.mock('../data/quests.json', () => ({
  default: { policy: {}, quests: [{ id: 'w04.florentia.supply', chapter: 0,
    side: true, requires: [], when: 'flag:w04.florentia.local_fixture',
    steps: [{ id: 'craft_cloth', goal: { signal: 'craft:cloth', n: 1 } },
      { id: 'report', goal: { signal: 'talk:w04.florentia.manager', n: 1 } }] }] },
}));
import { createGame } from '../shared/create-game.ts';
import { serializeState } from '../shared/save.ts';
import { activate, ensureQuests } from '../shared/quests.ts';
const id = 'w04.florentia.supply';
const qty = (g: ReturnType<typeof createGame>, k: string) =>
  g.state.inventory.filter(x => x.id === k).reduce((n, x) => n + x.qty, 0);
describe('W04 restore queued craft and deliver Q1 event', () => {
  for (const familyMode of [true, false]) for (const drain of [true, false]) for (const split of [true, false]) {
    it(`family=${familyMode} drain=${drain} split=${split}`, () => {
      const opts = { seed: 42, mapId: 'moontrail', worldV: 1 } as const;
      const g = createGame(opts);
      g.state.familyMode = familyMode;
      g.state.inventory = [{ id: 'fiber', qty: 4 }];
      ensureQuests(g.state).flags['w04.florentia.local_fixture'] = true;
      activate(g.state, { events: [] });
      g.command({ type: 'craftQueue', recipeId: 'craft_cloth', qty: 1 });
      expect(g.state.craftQueue).toHaveLength(1);
      expect(qty(g, 'fiber')).toBe(0);
      const h = createGame({ ...opts, save: serializeState(g.state) });
      expect(h.state.familyMode).toBe(familyMode);
      expect(h.state.craftQueue).toHaveLength(1);
      expect(qty(h, 'fiber')).toBe(0);
      expect(h.state.quests?.active[id]?.step).toBe('craft_cloth');
      let crafts = 0;
      for (let n = 0; n < 240; n++) {
        if (split) { h.worldTick(1 / 30); h.playerTick(1 / 30); } else h.tick(1 / 30);
        if (drain) crafts += h.drainEvents().filter(e => e.type === 'craft' && e.item === 'cloth').length;
      }
      if (!drain) crafts += h.drainEvents().filter(e => e.type === 'craft' && e.item === 'cloth').length;
      expect(crafts).toBe(1);
      expect(qty(h, 'cloth')).toBe(1);
      expect(h.state.quests?.active[id]?.step).toBe('report');
      const stateAfter = JSON.stringify(h.state.quests);
      h.drainEvents();
      h.drainEvents();
      expect(JSON.stringify(h.state.quests)).toBe(stateAfter);
    });
  }
});
```

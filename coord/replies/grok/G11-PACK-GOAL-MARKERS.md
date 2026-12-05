# G11 HOOK — optional pack destination in `goalMarkers` (Lead)

Grok already draws a pack pin + gold ring in `client/src/ui/panels/pack-ui.ts` (no hot files).

If Lead wants the same target in the existing HUD `goalMarkers` / edge arrows, add to `shared/goals.ts` after the craft block (~line 97):

```ts
  const pack = state.market?.packs?.[state.activeId];
  if (pack) {
    // pick best funded dest ≠ pack.from, PACK_MIN_DIST, maximize payout then nearer
    // push { id: `pack:${to.id}`, kind: 'quest', x,y,z, icon: '🎒', label: to.name }
  }
```

HOOKS: none required for the panel pin (already live). This file is optional lead polish only.

Suggestions: share one pure `packDest(state)` between goals.ts and pack-ui later.

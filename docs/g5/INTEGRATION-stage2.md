# Stage 2 visual hooks
Apply after Stage 1. No main.ts changes beyond the Stage 1 hook. Updated mob-lab.ts adds Bosses and ?moblab=1&bosses=1.
B1 owns combat state/timers; below are proposed API calls, not existing game identifiers.
```ts
const { createBossView } = await import('./mobs/boss-view');
const bossView = createBossView(bossId);
if (bossView) scene.add(bossView.group);
bossView?.group.position.set(x, y, z);
bossView?.setMode(family ? 'family' : 'hardcore');
bossView?.setPhase(visualPhase); // B1 supplies phase 1/2/3 from state
bossView?.setState(visualClip, attackId, durationSeconds);
bossView?.setWeak(socketId, weakVisualState); // closed/open/removed
bossView?.setMeter(family ? calm01 : hp01);
bossView?.update(dt, camera);
bossView?.dispose(); // only at removal
```
Use Stage 1 Telegraphs.spawn for authoritative attack shape/position/radius/timer; do not use provisional manifest radius as game logic. G4 event emission must be connected by B1 with actual attack events; no fabricated hooks. `createBossProp` from boss-props.ts exposes visual-only setState(0..1). No gameplay changes. Append CREDITS-stage2.md to docs/CREDITS.md.

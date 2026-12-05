# Owner phone UX — pack haul stuck + construction not Rust-like

**From:** Viktor iPhone screenshot 2026-12-05 (Pack Haul clipped, «Village has no coins (8)», no Cancel visible).  
**Grok G138:** pack Cancel + panel safe-area fix shipped. Construction / interaction stay open for Lead · WORLD · ITEMS.

## 1. Pack haul (shipping now)

| Symptom | Cause | Fix |
|---|---|---|
| Took a pack, arrived, village broke | Dest had no treasury for payout | Buy list greys unfunded routes; Cancel abandons haul |
| Cannot cancel | No `packCancel` command | `packCancel` returns goods to source, refunds what source still holds |
| Panel top cut off by Safari chrome | Sheet centered with `100vh` | Sheet pinned to safe-area top/bottom |

## 2. Construction — wanted: Rust-like placement (OPEN)

**What Viktor wants:** pick a blueprint → ghost on the ground under a finger → rotate → place exactly where he aims.  
**What we have today:** kit bar + `previewKit` + Place/Confirm (G03 / landmark-ui). Ghost follows build state, not a free finger drag like Rust. Easy to miss; house can feel like it «vanished» (wrong spot, underground, or far from camera).

### Open design questions for Lead / WORLD

1. **Ghost control:** stick+camera aim (current) vs finger drag on the ground (Rust) vs tap-to-move ghost?
2. **Confirm step:** keep two-tap Place→Confirm, or one Place when green?
3. **Visibility:** always show a big footprint + height ring; refuse silently is confusing — keep the red why-chip, maybe flash the kit bar.
4. **Disappeared house:** need a repro (save reload? wrong mat? demolish? LOD?). WORLD: builds in `state.builds` after place; client mesh must stay for player-built kits.
5. **Interaction with world objects:** Action orb is the only use path for many props; bag items feel «dead» until near a bench/node. ITEMS/Grok: clearer «use / place / equip» on the item card.

### Suggested owner decision (one line)

> Construction ghost = **finger-drag on ground** like Rust, green/red footprint, single Place when valid; Cancel always on the kit bar.

## 3. Who owns what next

| Lane | Action |
|---|---|
| **ITEMS** | Review `packCancel` refund rule (no mint). Optional: only list funded pack routes server-side. |
| **WORLD / Lead** | Rust-style ghost control + investigate vanished builds. |
| **Grok** | Pack Cancel UI (done). Follow-up: kit-bar discoverability tip when Build opens. |
| **Viktor** | After deploy: open Pack → Cancel haul; try Build kit place again and note if the ghost is visible. |

# Owner phone UX — pack haul stuck + construction not Rust-like

**From:** Viktor iPhone screenshot 2026-12-05 (Pack Haul clipped, «Village has no coins (8)», no Cancel visible).  
**Grok G138:** pack Cancel + panel safe-area fix shipped. Construction / interaction stay open for Lead · WORLD · ITEMS.

## 1. Pack haul (shipping now)

| Symptom | Cause | Fix |
|---|---|---|
| Took a pack, arrived, village broke | Dest had no treasury for payout | Buy list greys unfunded routes; Cancel abandons haul |
| Cannot cancel | No `packCancel` command | `packCancel` returns goods to source, refunds what source still holds |
| Panel top cut off by Safari chrome | Sheet centered with `100vh` | Sheet pinned to safe-area top/bottom |

## 2. Construction — Rust-like placement (**G148 DONE**)

**What Viktor wants:** pick a blueprint → ghost on the ground under a finger → rotate → place exactly where he aims.  
**Shipped G148:** craft tent/cabin/campfire opens aim mode (no auto-drop). Finger drag on the look pad pins the ghost (`buildGhost`); green/red; **Поставить** once when valid; ✕ refunds craft materials. Kits keep Place→Confirm; their ghost also pins from the finger.

### Still open
1. **Disappeared house / tent:** if a placed mesh still vanishes after Place, WORLD LOD/save — repro with `state.builds` dump.
2. **Bag items feel dead:** clearer use/place/equip on the item card (ITEMS).
3. **Earthworks preview** when E15 wired.

## 3. Who owns what next

| Lane | Action |
|---|---|
| **ITEMS** | Review `packCancel` refund rule (no mint). Optional: only list funded pack routes server-side. |
| **WORLD / Lead** | Rust-style ghost control + investigate vanished builds. |
| **Grok** | Pack Cancel UI (done). Follow-up: kit-bar discoverability tip when Build opens. |
| **Viktor** | After deploy: open Pack → Cancel haul; try Build kit place again and note if the ghost is visible. |

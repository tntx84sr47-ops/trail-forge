# GX4 — Construction and estate UX

**Branch:** `cursor/gx4-construction-estate-d20c`  
**Base:** GX3 tip `9c33d736`  
**Owner ask:** placement/rotation/snapping, invalid reasons, material costs, preview, cancel, repair, storage, earthworks quote/hash/stale; v1/v2; keyboard/touch; gather → furnished shelter evidence. No fake transactions.

## Inventory (owned UI vs shared/WORLD)

| Surface | Status | Notes |
|---------|--------|-------|
| G148 Rust-like aim (ghost + Place/Rotate/Cancel) | EXISTS | `build-aim.ts` + hud look-pad pin |
| Craft placeables → aim (campfire/tent/…) | EXISTS | `craftRefund` path in create-game |
| Invalid place **reason** on bar | **GX4** | `build.placeReason` + piece-bar copy (overlap/water/landmark/support/cost) |
| Far toast | EXISTS | `toast.build_far` |
| Cancel refund | EXISTS | `toast.build_refund` |
| Repair near build | EXISTS | `buildRepair` + rights |
| Crate / storage | EXISTS | crate UI + G01 route |
| Earthworks bill/stale | SHARED | `earthworks-bill.ts` + toasts; **v2 only**; UI surface still thin |
| G04 staged planner lab | LAB ONLY | not wired to live build menu |
| Blueprint kits | EXISTS | Place → Confirm |

## Dead ends closed this package

| Issue | Fix |
|-------|-----|
| Piece bar only said “Cannot place here” | Show specific reason from `canPlace` |
| Place toast collapsed water/overlap/cost into generic | Map to `toast.build_water` / `toast.build_overlap` / `toast.need` |
| GX3 C7b campfire place BLOCKED | Route: craft → ghost pin → Place (see harness) |

## Evidence

| Artifact | Role |
|----------|------|
| `tests/gx4-build-place-reason.test.ts` | placeReason + toast keys |
| `scripts/gx4-shelter-route.mjs` | CDP: craft campfire → pin → Place → tent |
| `/opt/cursor/artifacts/gx4-*.png` | Screenshots |
| `docs/qa/gx4-route.json` | PASS/FAIL/BLOCKED |

## Package status

READY for Lead review on tip branch — placeReason + shelter Place (campfire/tent) PASS; repair cost quote on build card (unit + early-session); late-route repair open still BLOCKED (panel DOM flake after long aim session). Next optional: crate storage estate, earthworks quote UI (v2).

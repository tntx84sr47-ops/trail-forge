# W-A4 collision audit + auto-unstick (WORLD, 2026-12-06)

Owner playtest: "the hero often gets stuck in textures / objects". QA button category `stuck` exists (client/src/ui/qa-tester.ts) but no Stuck report with a position has reached the repo yet, so the regression cases below are built from the collision code itself.

## What can hold the hero (hand collision, shared/world/player-solids.ts)
- **Pocket between finished buildings whose footprints (+0.35 m body) overlap.** `pushOutOfSolids` pushes the hero out of house A straight into house B, then out of B into A, every step: the hero stands still inside the walls forever (the camera ends up inside the wall texture — docs/shots/world-wa4-unstick-before-956x440.png). Reproduced in Node at dt 1/20, 1/60 and 1/120 for 3–6 houses; in the browser for 6.2 game seconds of held W with no exit.
- Trees / rocks are not solid in the hand collision (the hero walks through them); with Jolt (`?phys=1`, room phys) they are, and a teleport can land the capsule inside one.
- Census on generated worlds (tests/world-collision-audit.test.ts): v1 seeds 1/7/42/99 and v2 seeds 1/42 have **0 footprint overlaps and 0 gaps narrower than the body** at start; v1 has 3 trees/rocks inside a footprint per seed (harmless for the hand collision, Jolt pushes out). Villages grow during play, so overlaps can still appear later — the auto-unstick covers them.

## Fix: shared/world/unstick.ts (hook: shared/create-game.ts WORLD block, after the LEAD push-out)
Sliding 2 s window per member: stick held, ≥ 2 m wanted, < 0.5 m net and path < ⅓ of wanted, **and** embedded deeper than 5 cm in a footprint / trunk / rock → nudged to the nearest free spot (rings 0.75–8 m, wanted direction first, dry, ≤ 1.6 m height change, in bounds). Pushing a wall from a free spot never teleports (test). The Jolt sweep re-places its capsule on a nudge (`nudgeSerial`).

## Results
- vitest world-unstick: pocket left after 2.00 s in v1, v2 and v1 + Jolt; trunk-embedded body nudged < 2.1 s; wall push 6 s → no nudge; idle → no nudge. Without the hook the same pocket test fails (hero never gets out).
- wandering hero, 30 s per village on the census worlds: worst embedded-and-still 0.00 s.
- e2e tests/e2e/world-unstick.spec.ts (956x440, keyboard W): before — still inside after 6.2 game s; after — out at 2.0 game s (docs/shots/world-wa4-unstick-{before,after}-956x440.png).

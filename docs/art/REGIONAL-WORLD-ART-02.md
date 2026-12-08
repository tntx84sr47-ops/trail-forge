# Regional world art 02 — crossings, village architecture, NPC identity

Base: 3dd7e48e9dcae73a882501d11353bb9664a00424, main 2026-12-08.
Files: client/src/render/gfx/regional-art-builder.ts, regional-crossings.ts, regional-village-buildings.ts, npc-face-art.ts; client/src/labs/regional-art.ts.
HOOKS: two-line opt-in route in entry.ts; append-only coord/HANDOFF.md (three Suggestions lines; preserve all concurrent entries). No live WORLD or NPC files altered.

## What is delivered
- Five palettes: meadow, forest, lake, ridge, lighthouse. Opaque parts flattened to vertex colours, one mesh per static kit object. Distinct slope-following timber/stone decks, piles, pier cutwaters, visible fasteners, fence gaps, trough and ferry bell.
- Six building types x five palettes = 30 art combinations, with near/far detail levels: house, barn, smithy, mill, dock, watchtower. Regional colour changes are not yet fully distinct architectural styles; coast has raised foundations. Stationary decorative mill sails; forge workbench; no change to collision or simulation.
- Nineteen canonical NPC profile IDs with independent skull width/length, jaw, nose, eye spacing, brow, age, hair, beard and occupational shoulder markers. These are close-up bust candidates, not replacement full-body animated NPC rigs or painted portraits.

## QA contract
Open ?regionalartlab=1 from a build of this branch. Crossings / village / people, Region, Near/far, Next faces, Orbit, Day/dusk and Copy report. Read window.__tfRegionalArtLab.
verifyRegionalArt() checks 128 combinations (5 x [2 x (bridge + fence + 6 buildings) + hitch + bell] + 19 x 2 faces), reporting exact triangle counts and finite position/normal, matching colour attributes and proposed per-object ceilings. Verify counts and zero failures; none of these checks have actually been run in this session. Geometry budgets are proposals, not certified performance. Compare 956x440 and 844x390, actual phone and M2. Day/dusk visual preview is not a new weather or lighting engine. No production path changes.

## Integration gates
WORLD already owns bridgeGeometry, pasture mesh and hitch geometry. Do not create duplicate props or replace physics. Use the existing deck endpoints, footprint, yaw, gate opening and groundAt contracts; transform local candidate geometry into actual anchor coordinates before combining. Respect per-region IDs, collision, accessibility, horse/cart width, path clearances and support length. Preserve original meshes as fallback while validating.
NPC: attach replacement head at actual animated neck anchor after measuring hero rig, not at assumed coordinates. Keep existing story profile IDs and spirit rules (Iva), and never change quest location. Use the batchRig path and check identity at 48 px as well as close-up. Compare against current art; do not ship a candidate solely because it is new.
Lead to run client TypeScript and targeted browser/geometry checks, photograph both art labs and measure frame-time plus total world calls. Merge append-only HANDOFF entries; run npm run suggestions to ingest nine ideas. Do not claim done before acceptance.

## Suggestions
Recorded three per completed candidate block in coord/HANDOFF.md, source for the generated board. Next visual pass: shared material atlas and genuine regional roof/foundation variants; painted NPC close-up and animation fit; actual waterline and dirt response.

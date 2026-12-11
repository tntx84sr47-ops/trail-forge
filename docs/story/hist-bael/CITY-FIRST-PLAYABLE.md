# HIST-CITY — first quarter and continuity handoff
Design/research only, parent #1056 and #181. Source main 51d173745130c42940a974d854f64e86194be6f5; original review branch base 645b1fc51886aafcce7d1d76aa44d45ae0c61a7d. Existing WORLD/ART/LEAD and #375 remain owners; no separate placement or navigation engine, no main edits, rebase/review before promotion.

## Actual code and isolated diagnostics
shared/villages/sim.ts a38ec95e0a4cc34269b83cce7a45ad1287820e4d: findSite samples24 candidates, checks terrain height >=0.6 and minimum centre distance3.2m independent of building type. NPC local steering samples lookahead and dry ground, not global pathfinding proof. shared/world/village-solids.ts 011a0c87f66c4aa6c49810bacedcf0a03140c026: finished house r2.3m, hall r3.3m; circular footprints. shared/world/player-solids.ts 3f5fcb9288e97cb7f67e7cd0965e282fb9d99155: player body radius0.35; one shared solid list. shared/world/village-day.ts 4977bb029b04d18dc140b83cd88668ce20debe56: homeOf deterministically hashes ID modulo house count via scaled index, fallback hall; eaves, sleep and errands already exist. shared/villages/seed.ts 1825ebef4548c7a7a67a849dba0a8f6699c1b3bc legacy seed radial spots, no survey claim.
city-navigation-review.mjs commit 53814c715ebd7880c6cde9180bb2981e5535d72f: five normalized source/data checks, ten isolated expected cases, four diagnostic cases. Adding third completed house to two remaps 512 of 1000 synthetic IDs; reversing two houses remaps all 1000; site centre distance3.5m accepted despite house/hall radii sum5.6m; type-independent proposed site. Synthetic deterministic RNG and ID sample, not live incidence, actual NPC move or engine defect reachability. Preserve legacy semantics until owner approval. Named historical households need stable binding and explicit relocation; no forced eviction or owner mutation. Existing WORLD should verify actual current paths before adjusting siting and home logic.

## Concrete first-quarter design
BAELO-QUARTER-PILOT.json 87aa4937447a1ab4064beca55f060addea66ec80: fictional 80x64m local footprint, 12 candidate buildings (six household slots + workshop, storage, market, well, forge, fish-processing candidate), separate walkable public square, 28 graph nodes and27 edges. Existing catalog six households, 13 assigned residents, seven intentionally unassigned, 20 stable IDs. Do not infer title or current dwelling from assigned slot. Outdoor static rectangles, not actual colliders; no surveyed geography, slope, water, historical road alignments, architectural dates, cargo capacities or prices. Prior 8x6m pilot used as gross footprint only; rotate entrance toward street when approved. Ten structural checks, 48 graph connections, 4967 sampled points with minimum 1m centreline clearance against obstacles (0.35m body radius reference); no actual pathfinding, traffic, NPC contact, door swing, carts, accessibility or 3D models. Tree graph, no claim redundant emergency routes. First ordinary player path before any crowd or vehicle load. All coordinates authored design, not Baelo site coordinates. No new historical claims.
Art direction: modest irregular weathered houses, readable materials and ordinary public/work spaces, no palace-like starter quarter; existing regional architecture and ecology reviewed data remains gated. Street-level silhouette and occlusion, individual doors, workshop contact and natural movement, shared lighting, no decorative facades blocking actual access. Existing historical geography review/rights must precede any real placement.

## Actual first playable sequence
1. Existing private settlement: WORLD/QA test site overlap and new-building completion, home continuity/ordering, current navigation and tasks. Confirm behavior and approved fixes with current owner, no source rewrite by review lane.
2. One existing enterable home from prior architecture pilot, real door/bed/storage/workbench, ordinary input and save/rejoin.
3. After historical profile and site approval, use selected household bindings, actual homes and actual well/market/workshop. Capture stable IDs, path, actual arrival/task/receipt, before/after inventory and time, same state in normal and nadir views.
4. Extend approved routes and actual crowd/vehicle/terrain tests only after one block works. No unapproved bulk asset production, remote commands or citywide simulation.

## 24 proposed live acceptance cases — ALL NOT RUN
| ID | Priority | Case | Pass |
|---|---|---|---|
| C01 | P0 | Legacy village seed/save | No changes to existing world placement, IDs or saves |
| C02 | P0 | Footprint-aware siting | Actual permitted footprint clearance, slope, water and landmark checks |
| C03 | P0 | Project completion | New solid does not trap player or NPC; actual egress path |
| C04 | P0 | Named home identity | Existing household and home binding stays unchanged on new construction |
| C05 | P0 | Home reorder/rejoin | No accidental move from array reorder or reload |
| C06 | P0 | Home unavailable | Explicit authorized relocation or unknown home; no fabricated residence |
| C07 | P0 | Entry and locked door | Actual door collision/rights per architecture pilot |
| C08 | P0 | Work arrival | Existing NPC task target and contact; no work through walls |
| C09 | P0 | Travel obstruction | Actual nav detour/blocked task, no teleport or duplicate entity |
| C10 | P0 | Goods and storage | Actual cargo and receipt; no work animation creates goods |
| C11 | P0 | View parity | Same IDs/state and permissions in RPG and BIRD-EYE |
| C12 | P1 | House-to-well | Normal input and NPC task, existing reach and interaction |
| C13 | P1 | House-to-market | Actual authorized market and existing transaction |
| C14 | P1 | Workshop/warehouse | Real route and contact, actual production/storage |
| C15 | P1 | Rain shelter | Actual safe dry spot without building intersection |
| C16 | P1 | Day/night | Same named home and existing guard/job behavior; approved clock only |
| C17 | P1 | Population growth | Capacity and distinct arrivals, no duplicate family members |
| C18 | P1 | Multiple NPCs | Actual movement and queue observation; no guessed crowd performance |
| C19 | P1 | Road/cart | Actual vehicle width, turning, passing and slope; pedestrian graph not proof |
| C20 | P1 | Mobile | Matched real iPhone/M2 capture, frame and memory evidence |
| C21 | P2 | Expansion | New block only after current block proved, stable streets and titles |
| C22 | P2 | Historical geography | Measured local terrain, date, rights, coastline and archaeological protection |
| C23 | P2 | Civic infrastructure | Actual approved public project and funded delivery, no new treasury |
| C24 | P2 | International link | Existing route and cargo authority, no unapproved teleport |
Next: WORLD/LEAD verify private site and home continuity cases C01–C06, then ART/WORLD one actual house/street/market path with #873/#881/#874. Reuse existing QA, no separate backlog. Suggestions #363: stable named homes, footprint-aware site acceptance, proof first walkable quarter before scale. No actual game, Node replay, native/device, map or 3D tests; no PR, merge/deploy or peer approval.
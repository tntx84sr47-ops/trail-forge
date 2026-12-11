# HIST integration A3 — actual compiled caravan catch-up regression
Review only, #1056/#181. Main inspected 5957fea2f3abced38f1e2c89c3da9cfe4044ddf2; existing official artifact 16476307272 build 01b4a3edae5226a379a4b374b44d2b82a8779835. ZIP SHA256 c9f04404d00457b29ae89c509fca274c2491905867158f38eda0f70e3498c474; original chunk create-game-DiBP3iiC.js SHA256 169374fe430875b383160dc64c48856420129b33781e7b6908ddded136459de3; disposable candidate 88efb7a0bc2b552640f0dc60c4b785ab2be7dd768612612629e53fb00d371f5f. Source map sim.ts Git blob a38ec95e0a4cc34269b83cce7a45ad1287820e4d exactly matches current main. create-game.ts full file differs, catchUp API block exact equal between build commit and inspected main. No current source compilation.
Executed Node v22.16.0 script f83f121508d301a240670eedb836481ac847ebda commit e5c382b46dfdab2e80952fda2c581e44adffbae1, fetched blob matches local git hash-object. Reversible unique replacement in compiled chunk clamps travel to remaining distance; original sine/cosine direction retained. Source patch f53f80dcbc308ad9fd3663d8aa7b92b953c27f4d commit dfdbea936af1e5cdacffb76d995bacc48aa3f1b0, unique preimage/reverse source check only; not applied.
## Actual A/B
4 seeds (7,42,77,123) × v1/v2 × 6 scenario profiles = 48 paired scenarios, 96 fresh actual engine instances; call real g.catchUp(away) on deliberately controlled two-village fixtures with a funded 10-wood caravan. NPCs/projects removed, timers extended, relation -100 prevents new dispatch; no uncontrolled new caravans in passing run. First harness attempted relation0 and higher wood; other caravans and storage limits interfered, 48 assertion failures, fixed fixture only, not candidate. Final exit0, 48/48 expected checks.
| Horse | Starting distance m | Catch-up seconds | Baseline delivered /8 | Candidate delivered /8 |
|---|---:|---:|---:|---:|
| yes | 3.2 | 4 | 0 | 8 |
| yes | 3.2 | 360 | 0 | 8 |
| yes | 9.6 | 8 | 0 | 8 |
| yes | 6.4 | 4 | 8 | 8 |
| no | 3.2 | 4 | 8 | 8 |
| no | 9.6 | 8 | 8 | 8 |
All successful deliveries remove original caravan, report exactly one delivery, credit 10 wood and +8 relation both ways. All 24 baseline stuck cases retain original caravan and have zero delivery/credit; candidate zero stuck. Not a natural dispatch frequency estimate; actual manual importSave/offline wall-time path, repeated save/load, stock capacity overflow, route obstacles, full economy, browser/network/device tests remain unrun. Cargo policy unchanged.
Reproduce on disposable extraction: `node --experimental-default-type=module hist-caravan-regression.mjs /absolute/path/to/game/assets/create-game-DiBP3iiC.js`. Runner writes a sibling candidate file. WORLD/LEAD approval required before applying source patch, current-source regression and full suite. No production edits, merge or deploy. Next A1 actual export/import ID allocation. Suggestions #363: movement clamp, separate cargo capacity policy.

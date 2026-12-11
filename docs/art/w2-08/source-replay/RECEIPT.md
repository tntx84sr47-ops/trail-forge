# W2-08 — combined SOURCE execution receipt

Current checked main: 271c809ad04a64f2213891d4159ee8c93fcb99ec. Official Pages archive #1248 artifact 16471323561 at 44cfb4ac549f6c2f91cb54d97e9a792dbe2f9d71, SHA256 b30d7ef74d053a856cbc70a2b177d4fad9f5bac36714a4b54d77ea71064a1639.

## What actually ran

Recovered 834 source files without conflicts from the official bundled sourcemaps. Restored four files missing from maps from exact historical Git blobs: client/src/actors/tool-shaped-ids.ts 1195ee46b4c2ed4d5fa14d626f037d3042a07ac4, gear-worn-ids.ts 1e0e533a656212ea0862b09221a6a3825f8455b4, data/appearance.json 52f1e99266452020ff6ad5dd6058b550ac8a96e3, data/graphics-direction.json 574df4277c30cd274685232c5b2d329dc9810112. All four local Git hashes matched. Actual original createHeroAdult/attachHeroArt smoke passed. Actual source candidate built in a disposable source tree: six production source files exact matches to remote patch application (independent Git blob SHA1 calculation), not a compiled-string replacement.

| Path | Original and current Git blob | Executed candidate blob |
|---|---|---|
| client/src/actors/hero-art-live.ts | be7aa22ba88916ecb06b521275c5ac0fab1f31a1 | 22592062c6836da4a8b806e1c8fb2b052281a35a |
| client/src/actors/hero-adult.ts | 025fcee6f46c5ffd302d7682c0ab9de404514b6d | 911c2c606cddd20d142d992254db00beb3fa3294 |
| client/src/render/gfx/hero-fullbody-binding.ts | c9014b01b4b832f5d565584b125bfb4f2092f312 | 004e5ccf225ae9d2448676a3bcfca09adbf2dcfe |
| client/src/render/gfx/hero-articulated-hand.ts | 6a698370789b083ff2d7e60d9d7746bd5f702783 | 1773537fda36f01ad6499ff0e615fdc67c1184a0 |
| client/src/render/gfx/actor-morph-art.ts | 4894f8a2a2b59edc8cf477de19ce981742db4462 | 8f686a8b3a5257435752f6e7cb2b1360469a5f9c |
| client/src/render/gfx/actor-motion-study.ts | 959ea86d3abde475251244dfe8c8cf06105b94bd | 810ae79c52bc4fa93eba9e578aeac226e664b6e2 |

Original source dependencies from artifact 44cfb4ac, not all current main dependencies. Node22.16 TypeScript transpileModule with syntax diagnostics and source-resolution/JSON harness, original Three r187. Actual 36 TS modules loaded, real adult rig factories, real attach/sync/release. Initial missing modules and static-import-before-hook issue corrected in harness. Final exit 0.

9/9 URL modes and cleanup: missing location off; empty query and world=2 legacy with bag; explicit heroart=1 preview with head/body/bag; explicit0, empty, malformed10, duplicate1, conflicting1/0 all off. 60 updates each, original visible-object state and count restored after release. Bag max .19999999217595688 rad for enabled modes, zero for off.

72/72 paired motion sequences (three looks × three simulated update rates × eight motion/equipment sequences). 3456 actual rig updates and 288 detail flips (motion only); max error [0,0,0] for finger Euler components, cloth morph coefficients, bag angles versus same-source constant-near control. JSON SHA256 1a1eaf3145d98a1caea73c648c899a201c913692b7302360b2f5ce24421f2069. Not measured FPS, exact tool contact, actual gameplay reachability, render/visual acceptance, semantic project typecheck or complete current-main build.

## Reproduction

Recover source content from all game/assets/*.map in extracted artifact: ../../src/ -> client/src/, ../../../shared/ -> shared/, ../../node_modules/three/ -> node_modules/three/. Restore the four missing files at pinned historical SHA. Apply production-file hunks from existing hero-combined-owner-intake-review.patch (a049c95a) and then hero-cloth-lod-continuity-followup.patch (4db28fdf); do not create another candidate. Verify six postimage hashes above. Copy source-hooks.mjs and source-regression.mjs to source tree root; adjust the TypeScript installation path in the harness if necessary; node source-regression.mjs > source-regression.json. Exact executed local/remote harness blobs 9bc977f8ce650bd3969520e325b48e12e5433319 and 79e1e317f57da24a8db628ed76e082b4a7a30c8f. Source scripts at d67b391383a567824dbe56c284c3505e9c03ab6d. No runtime changes in repo.

## Remaining gate

Git remote DNS exit128; no authorized full project checkout, real browser or hardware test performed in this turn. LEAD has actual private host: apply existing patches once, run semantic tsc and existing four hero specs, start preview and G3 budget; capture real family and held-tool motion. W2-01 owns camera and comparison; NG05/ART-11 owns actual new family design. Do not equate source continuity with visual quality. No main/merge/deploy. Suggestions: source-derived execution before intake; one candidate only; preserve actual family visual approval.

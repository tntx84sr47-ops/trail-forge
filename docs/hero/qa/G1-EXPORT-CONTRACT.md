# H16 G1 executable rest export regression

Actual GLB f5d89343ada5e41ead6ad22a7ed133f6286cfc21; rig contract 6c07c8740326c849f27180d4a6eaa209d55b01ad. Same exact core executed directly in V8 (actual binary JSON ASCII fixture decoder, no Playwright runner): 22 origins, maximum 0.0005134220514072031 mm, 7/7 positive/negative controls passed. Checks names, scene hierarchy, origins, finite transforms and required joint membership. Proposed 1 mm tolerance; every active skin must carry all 12 required bones for this strict starter export gate (H10 must explicitly approve any partial-skin exception). Not full glTF validation, inverse bind or skin weights, orientation, motion, contacts or artistic approval. H15/Khronos complementary.

Run: npx playwright test tests/e2e/hero-v2-h16-export-contract.spec.ts (no browser or game required). Optional TF_HERO_V2_QA_GLB selects actual candidate for positive gate; negative controls use original dummy. Runner not executed here, core actually executed. Keep full clothed 360 and in-game captures mandatory. No runtime/source art/main/default/deploy changes.

Suggestions: run before live QA, do not loosen tolerance without H10 decision, preserve existing browser tests; no new QA expansion before executor results.
